/** Starts a game that was exported from Godot for the web, without threads. Knows nothing about accounts or which game it is. */

/** The part of Godot's own web loader (index.js) that is used here. */
type GodotEngine = {
  new (config: Record<string, unknown>): {
    init(path: string): Promise<void>;
    preloadFile(file: string, path: string): Promise<void>;
    copyToFS(path: string, data: ArrayBuffer): void;
    start(config: Record<string, unknown>): Promise<void>;
  };
  getMissingFeatures(options: { threads: boolean }): string[];
};

const loader = () => (window as unknown as { Engine: GodotEngine }).Engine;

/** Where a Godot project keeps user://worlds in the browser's storage. The name is config/name in project.godot. */
export function worldFolder(projectName: string) {
  return `/userfs/godot/app_userdata/${projectName}/worlds`;
}

export function canRunGodot() {
  return loader().getMissingFeatures({ threads: false }).length === 0;
}

/** True when the browser draws with the processor, which is many times slower. Usually a setting has been turned off. */
export function drawsWithoutGraphicsCard() {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return false;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

const SLOW = 45; // frames a second
const LOOK = 2500; // ms between looks at the speed
const SMALLEST = 540; // pixels high

/**
 * Keeps the canvas as large as the window. When the game runs slowly it is drawn with fewer pixels and stretched,
 * as long as that really helps.
 */
function fitCanvas(canvas: HTMLCanvasElement) {
  let limit = Infinity;
  let before: { limit: number; speed: number } | null = null;
  let slow = 0;
  let frames = 0;
  let since = performance.now();

  const fit = () => {
    const ratio = window.devicePixelRatio || 1;
    const scale = Math.min(1, limit / (window.innerHeight * ratio)) * ratio;
    const width = Math.max(1, Math.floor(window.innerWidth * scale));
    const height = Math.max(1, Math.floor(window.innerHeight * scale));
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  };
  const restart = () => {
    frames = 0;
    slow = 0;
    since = performance.now();
  };
  const look = (now: number) => {
    requestAnimationFrame(look);
    frames++;
    if (now - since < LOOK) return;
    const speed = (frames * 1000) / (now - since);
    frames = 0;
    since = now;
    if (before) {
      // Fewer pixels did not help, so something else is slow. Then it may as well be sharp.
      if (speed < before.speed * 1.15) {
        limit = before.limit;
        before = null;
        slow = -Infinity;
        fit();
        return;
      }
      before = null;
    }
    slow = speed < SLOW ? slow + 1 : Math.min(slow, 0);
    if (slow < 2 || canvas.height <= SMALLEST) return;
    before = { limit, speed };
    limit = Math.max(SMALLEST, Math.round(canvas.height * 0.75));
    slow = 0;
    fit();
  };
  fit();
  window.addEventListener("resize", fit);
  document.addEventListener("visibilitychange", restart); // a hidden tab draws nothing
  return () => {
    restart();
    requestAnimationFrame(look);
  };
}

/** The canvas needs an id, because Godot looks it up by that. */
export async function startGodot({ canvas, files, sizes, saved, onProgress }: {
  canvas: HTMLCanvasElement;
  files: string;
  sizes: { wasm: number; pack: number };
  saved: { path: string; data: ArrayBuffer }[];
  onProgress(percent: number): void;
}) {
  const pack = `${files}.pck`;
  const watchSpeed = fitCanvas(canvas);
  const engine = new (loader())({
    canvas,
    executable: files,
    fileSizes: { [`${files}.wasm`]: sizes.wasm, [pack]: sizes.pack },
    canvasResizePolicy: 0, // see fitCanvas
    focusCanvas: true,
    onProgress: (current: number, total: number) => total > 0 && onProgress(Math.min(100, Math.round((current / total) * 100))),
  });
  await Promise.all([engine.init(files), engine.preloadFile(pack, pack)]);
  for (const file of saved) engine.copyToFS(file.path, file.data);
  await engine.start({ args: ["--main-pack", pack] });
  watchSpeed();
}

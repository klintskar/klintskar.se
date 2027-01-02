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

/** The canvas needs an id, because Godot looks it up by that. */
export async function startGodot({ canvas, files, sizes, saved, onProgress }: {
  canvas: HTMLCanvasElement;
  files: string;
  sizes: { wasm: number; pack: number };
  saved: { path: string; data: ArrayBuffer }[];
  onProgress(percent: number): void;
}) {
  const pack = `${files}.pck`;
  const engine = new (loader())({
    canvas,
    executable: files,
    fileSizes: { [`${files}.wasm`]: sizes.wasm, [pack]: sizes.pack },
    canvasResizePolicy: 2, // the canvas follows the size of the window
    focusCanvas: true,
    onProgress: (current: number, total: number) => total > 0 && onProgress(Math.min(100, Math.round((current / total) * 100))),
  });
  await Promise.all([engine.init(files), engine.preloadFile(pack, pack)]);
  for (const file of saved) engine.copyToFS(file.path, file.data);
  await engine.start({ args: ["--main-pack", pack] });
}

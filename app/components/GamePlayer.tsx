"use client";

import Image from "next/image";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { canRunGodot, drawsWithoutGraphicsCard, startGodot, worldFolder } from "@/lib/games/godot";
import { startGameHost } from "@/lib/games/host";
import { GameSync, NotSavedError } from "@/lib/games/sync";
import { useLanguage } from "./LanguageRuntime";

const FAILED = "The game could not start. Reload the page to try again.";

/** Two tabs would overwrite each other's worlds. The lock is held until the page is closed. */
function isOnlyTab(game: string) {
  return new Promise<boolean>((resolve) => {
    void navigator.locks.request(`game:${game}`, { ifAvailable: true }, (lock) => {
      resolve(Boolean(lock));
      return lock ? new Promise(() => {}) : undefined;
    });
  });
}

/** Fills the window with a game, and keeps its worlds in the player's account. Works for every game in the catalogue. */
export default function GamePlayer({ id, name, logo, projectName, userId, sizes }: {
  id: string;
  name: string;
  logo: string;
  projectName: string;
  userId: string;
  sizes: { wasm: number; pack: number };
}) {
  const { t } = useLanguage();
  const canvas = useRef<HTMLCanvasElement>(null);
  const started = useRef(false);
  const [progress, setProgress] = useState(0);
  const [sync, setSync] = useState<GameSync | null>(null);
  const [error, setError] = useState("");
  const [notSaved, setNotSaved] = useState("");
  const [slow, setSlow] = useState(false);
  const files = `/api/games/${id}/build/index`;

  async function start() {
    if (started.current || !canvas.current) return;
    started.current = true;
    if (!canRunGodot()) {
      setError("This browser cannot run the game. Try a newer version of Firefox, Chrome, Edge or Safari, with hardware acceleration turned on.");
      return;
    }
    if (!(await isOnlyTab(id))) {
      setError("The game is already open in another tab.");
      return;
    }
    try {
      const worlds = new GameSync(id, worldFolder(projectName), userId);
      const saved = await worlds.prepare();
      startGameHost(id, () => {
        // What is not sent now is sent the next time, so nothing is lost if this fails.
        void worlds.update().catch(() => {}).then(() => window.location.assign("/games"));
      });
      await startGodot({ canvas: canvas.current, files, sizes, saved, onProgress: setProgress });
      setSync(worlds);
      setSlow(drawsWithoutGraphicsCard());
    } catch (reason) {
      console.error(reason);
      setError(FAILED);
    }
  }

  useEffect(() => {
    if (!sync) return;
    async function update() {
      try {
        await sync?.update();
        setNotSaved("");
      } catch (reason) {
        setNotSaved(reason instanceof NotSavedError ? reason.message : "No contact with the website.");
      }
    }
    const timer = setInterval(update, 3000);
    return () => clearInterval(timer);
  }, [sync]);

  return (
    <main className="fixed inset-0 z-[60] overflow-hidden bg-[#050b14] text-white">
      <canvas id="game" ref={canvas} tabIndex={0} aria-label={name} className="block outline-none" onContextMenu={(event) => event.preventDefault()} />
      {notSaved && (
        <p role="alert" className="absolute inset-x-0 bottom-0 bg-rose-950 px-5 py-3 text-center text-rose-100">
          {t("Your world is not saved to your account right now, only in this browser.")} {t(notSaved)}
        </p>
      )}
      {slow && (
        <p role="status" className="absolute inset-x-0 top-0 flex items-center justify-center gap-4 bg-amber-950 px-5 py-3 text-center text-amber-100">
          {t("The browser draws without your graphics card, so the game may be slow. Turn on graphics acceleration in the browser's settings, and restart it.")}
          <button type="button" onClick={() => setSlow(false)} className="font-semibold underline underline-offset-4">{t("Close")}</button>
        </p>
      )}
      {!sync && (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-6 bg-[#16302f] p-6 text-center">
          <h1><Image src={logo} alt={name} width={800} height={244} unoptimized priority className="h-auto w-[30rem] max-w-full [image-rendering:pixelated]" /></h1>
          {error ? (
            <p role="alert" className="max-w-md text-lg leading-8 text-rose-200">{t(error)}</p>
          ) : (
            <>
              <progress value={progress} max={100} aria-label={t("Loading the game")} className="h-3 w-72 max-w-full accent-emerald-500" />
              <p className="text-slate-200">{t("Loading the game")} {progress} %</p>
            </>
          )}
          {/* An ordinary link, so that the game is really closed. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/games" className="font-semibold text-emerald-300 underline underline-offset-4 hover:text-white">{t("Back to the games")}</a>
        </div>
      )}
      <Script src={`${files}.js`} onReady={() => void start()} onError={() => setError(FAILED)} />
    </main>
  );
}

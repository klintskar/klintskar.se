import "server-only";
import path from "node:path";
import { constants } from "node:fs";
import { access, realpath, stat } from "node:fs/promises";
import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { getTerminalStartScripts } from "./terminals";

export async function runTerminalStartScript(
  terminalId: string,
  scriptId: string,
) {
  const configuredScript = getTerminalStartScripts(terminalId).find(
    (script) => script.id === scriptId,
  );

  if (!configuredScript) {
    return false;
  }

  const resolvedPath = await realpath(configuredScript.path);
  const fileInfo = await stat(resolvedPath);

  if (!fileInfo.isFile()) {
    throw new Error("Configured start script is not a regular file.");
  }

  await access(resolvedPath, constants.X_OK);

  await new Promise<void>((resolve, reject) => {
    const child = spawn(resolvedPath, [], {
      cwd: path.dirname(resolvedPath),
      detached: true,
      env: {
        HOME: homedir(),
        LANG: process.env.LANG ?? "C.UTF-8",
        NODE_ENV: process.env.NODE_ENV ?? "production",
        PATH:
          process.env.PATH ??
          "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
      },
      shell: false,
      stdio: "ignore",
      windowsHide: true,
    });

    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });

  return true;
}

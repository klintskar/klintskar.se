"use client";

import { useEffect, useState } from "react";

type DeletedFile = {
  id: string;
  original_name: string;
  size_bytes: number;
  deleted_at: number;
};

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KiB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

export default function RecycleBin() {
  const [files, setFiles] = useState<DeletedFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function loadFiles() {
    setLoading(true);

    const response = await fetch("/api/my-space/recycle-bin", {
      cache: "no-store",
    });

    if (response.ok) {
      const data = (await response.json()) as { files: DeletedFile[] };
      setFiles(data.files);
    }

    setLoading(false);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void loadFiles(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function restoreFile(file: DeletedFile) {
    setWorkingId(file.id);
    setMessage("");

    const response = await fetch(`/api/my-space/recycle-bin/${file.id}`, {
      method: "POST",
      headers: {
            "x-my-space-request": "1",
        },
    });

    const data = (await response.json()) as { error?: string };

    setMessage(
      response.ok
        ? `"${file.original_name}" was restored to your main file area.`
        : data.error ?? "Unable to restore the file.",
    );

    setWorkingId(null);
    await loadFiles();
  }

  async function permanentlyDelete(file: DeletedFile) {
    const confirmed = window.confirm(
      `Permanently delete "${file.original_name}"? This cannot be undone.`,
    );

    if (!confirmed) {
      return;
    }

    setWorkingId(file.id);
    setMessage("");

    const response = await fetch(`/api/my-space/recycle-bin/${file.id}`, {
      method: "DELETE",
      headers: {
            "x-my-space-request": "1",
        },
    });

    const data = (await response.json()) as { error?: string };

    setMessage(
      response.ok
        ? `"${file.original_name}" was permanently deleted.`
        : data.error ?? "Unable to permanently delete the file.",
    );

    setWorkingId(null);
    await loadFiles();
  }

  return (
    <section className="mt-6 rounded-3xl border border-sky-200 bg-white/90 p-7 shadow-xl shadow-sky-200/50 sm:p-12">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-700">
        Recycle bin
      </p>
      <h2 className="mt-3 text-2xl font-bold">Deleted files</h2>
      <p className="mt-3 text-sm text-slate-600">
        Files here still use storage and are permanently deleted after 30 days.
        Deleting one sooner frees its space immediately.
      </p>

      {message && <p className="mt-3 text-sm text-slate-600">{message}</p>}

      {loading ? (
        <p className="mt-6 text-slate-600">Loading deleted files…</p>
      ) : files.length === 0 ? (
        <p className="mt-6 text-slate-600">The recycle bin is empty.</p>
      ) : (
        <ul className="mt-6 divide-y divide-sky-100 rounded-2xl border border-sky-100">
          {files.map((file) => (
            <li
              key={file.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-900">
                  {file.original_name}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {formatSize(file.size_bytes)} · deleted{" "}
                  {new Date(file.deleted_at).toLocaleDateString()}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void restoreFile(file)}
                  disabled={workingId === file.id}
                  className="rounded-xl border border-sky-200 px-4 py-2 text-sm font-semibold text-sky-700 transition hover:bg-sky-50 disabled:opacity-60"
                >
                  Restore
                </button>

                <button
                  type="button"
                  onClick={() => void permanentlyDelete(file)}
                  disabled={workingId === file.id}
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                >
                  {workingId === file.id ? "Working…" : "Delete forever"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

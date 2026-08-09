"use client";

import { DragEvent, FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "./LanguageRuntime";

type Folder = {
  id: string;
  name: string;
  parent_id?: string | null;
};

type StoredFile = {
  id: string;
  original_name: string;
  size_bytes: number;
  created_at: number;
};

type DraggedItem = {
  type: "file" | "folder";
  id: string;
};

const DRAG_TYPE = "application/x-my-space-item";

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KiB`;
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GiB`;
}

export default function FolderExplorer({
  currentFolderId,
}: {
  currentFolderId: string | null;
}) {
  const { t, formatDate } = useLanguage();
  const router = useRouter();
  const [folders, setFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [breadcrumbs, setBreadcrumbs] = useState<Folder[]>([]);
  const [currentFolder, setCurrentFolder] = useState<Folder | null>(null);
  const [folderName, setFolderName] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const loadContents = useCallback(async () => {
    setLoading(true);
    const query = currentFolderId
      ? `?${new URLSearchParams({ folderId: currentFolderId })}`
      : "";
    const folderQuery = currentFolderId
      ? `?${new URLSearchParams({ parentId: currentFolderId })}`
      : "";

    const requests: Promise<Response>[] = [
      fetch(`/api/my-space/folders${folderQuery}`, { cache: "no-store" }),
      fetch(`/api/my-space/files${query}`, { cache: "no-store" }),
    ];

    if (currentFolderId) {
      requests.push(
        fetch(`/api/my-space/folders/${currentFolderId}`, {
          cache: "no-store",
        }),
      );
    }

    const [foldersResponse, filesResponse, folderResponse] =
      await Promise.all(requests);

    if (!foldersResponse.ok || !filesResponse.ok) {
      setMessage("Unable to load this folder.");
      setLoading(false);
      return;
    }

    const folderData = (await foldersResponse.json()) as { folders: Folder[] };
    const fileData = (await filesResponse.json()) as { files: StoredFile[] };
    setFolders(folderData.folders);
    setFiles(fileData.files);

    if (folderResponse?.ok) {
      const data = (await folderResponse.json()) as {
        folder: Folder;
        breadcrumbs: Folder[];
      };
      setCurrentFolder(data.folder);
      setBreadcrumbs(data.breadcrumbs);
    } else {
      setCurrentFolder(null);
      setBreadcrumbs([]);
    }

    setLoading(false);
  }, [currentFolderId]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void loadContents().catch(() => {
        if (active) {
          setMessage("Unable to load this folder.");
          setLoading(false);
        }
      });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadContents]);

  function openFolder(folderId: string | null) {
    router.push(
      folderId
        ? `/my-space/storage/folders/${folderId}`
        : "/my-space/storage",
    );
  }

  async function createFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorking(true);
    setMessage("");
    const response = await fetch("/api/my-space/folders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-my-space-request": "1",
      },
      body: JSON.stringify({ name: folderName, parentId: currentFolderId }),
    });
    const data = (await response.json()) as { error?: string };
    setWorking(false);

    if (!response.ok) {
      setMessage(data.error ?? "Unable to create the folder.");
      return;
    }

    setFolderName("");
    setMessage("Folder created.");
    await loadContents();
  }

  async function uploadFile(
    file: File,
    destinationFolderId = currentFolderId,
  ) {
    setWorking(true);
    setMessage("");
    const formData = new FormData();
    formData.append("file", file);
    if (destinationFolderId) {
      formData.append("folderId", destinationFolderId);
    }

    const response = await fetch("/api/my-space/upload", {
      method: "POST",
      headers: { "x-my-space-request": "1" },
      body: formData,
    });
    const data = (await response.json()) as { error?: string };
    setWorking(false);

    if (!response.ok) {
      setMessage(data.error ?? "Unable to upload the file.");
      return;
    }

    setSelectedFile(null);
    setMessage(`Uploaded ${file.name}.`);
    await loadContents();
  }

  async function submitUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFile) {
      setMessage("Choose a file first.");
      return;
    }
    await uploadFile(selectedFile);
  }

  function beginDrag(event: DragEvent, item: DraggedItem) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(DRAG_TYPE, JSON.stringify(item));
  }

  async function moveDraggedItem(
    event: DragEvent,
    destinationFolderId: string | null,
  ) {
    event.preventDefault();
    event.stopPropagation();
    const rawItem = event.dataTransfer.getData(DRAG_TYPE);

    if (!rawItem) {
      if (event.dataTransfer.files.length > 0) {
        await uploadFile(event.dataTransfer.files[0], destinationFolderId);
      }
      return;
    }

    let item: DraggedItem;
    try {
      item = JSON.parse(rawItem) as DraggedItem;
    } catch {
      return;
    }

    setWorking(true);
    setMessage("");
    const endpoint =
      item.type === "folder"
        ? `/api/my-space/folders/${item.id}`
        : `/api/my-space/files/${item.id}`;
    const body =
      item.type === "folder"
        ? { parentId: destinationFolderId }
        : { folderId: destinationFolderId };
    const response = await fetch(endpoint, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-my-space-request": "1",
      },
      body: JSON.stringify(body),
    });
    const data = (await response.json()) as { error?: string };
    setWorking(false);

    if (!response.ok) {
      setMessage(data.error ?? "Unable to move the item.");
      return;
    }

    setMessage("Item moved.");
    await loadContents();
  }

  async function recycleFile(file: StoredFile) {
    if (!window.confirm(t(`Move "${file.original_name}" to the recycle bin?`))) {
      return;
    }

    setWorking(true);
    const response = await fetch(`/api/my-space/files/${file.id}`, {
      method: "DELETE",
      headers: { "x-my-space-request": "1" },
    });
    const data = (await response.json()) as { error?: string };
    setWorking(false);
    setMessage(
      response.ok
        ? `"${file.original_name}" moved to the recycle bin.`
        : data.error ?? "Unable to delete the file.",
    );
    if (response.ok) {
      await loadContents();
    }
  }

  async function removeFolder(folder: Folder, returnToParent = false) {
    setOpenMenuId(null);
    const detailsResponse = await fetch(
      `/api/my-space/folders/${folder.id}`,
      { cache: "no-store" },
    );

    if (!detailsResponse.ok) {
      setMessage("Unable to inspect the folder.");
      return;
    }

    const details = (await detailsResponse.json()) as {
      counts: { folder_count: number; file_count: number };
    };
    const folderCount = details.counts.folder_count;
    const fileCount = details.counts.file_count;
    const hasContents = folderCount > 0 || fileCount > 0;
    const confirmation = hasContents
      ? `"${folder.name}" contains ${folderCount} nested ${
          folderCount === 1 ? "folder" : "folders"
        } and ${fileCount} ${fileCount === 1 ? "file" : "files"}.\n\nDelete the entire folder tree? All contained files will move to the recycle bin and remain recoverable for 30 days.`
      : `Delete the empty folder "${folder.name}"?`;

    if (!window.confirm(t(confirmation))) {
      return;
    }

    setWorking(true);
    const response = await fetch(
      `/api/my-space/folders/${folder.id}${
        hasContents ? "?recursive=true" : ""
      }`,
      {
        method: "DELETE",
        headers: { "x-my-space-request": "1" },
      },
    );
    const data = (await response.json()) as { error?: string };
    setWorking(false);

    if (!response.ok) {
      setMessage(data.error ?? "Unable to remove the folder.");
      return;
    }

    setMessage(
      hasContents
        ? `"${folder.name}" and its contents were deleted. Files are in the recycle bin.`
        : `"${folder.name}" was deleted.`,
    );

    if (returnToParent) {
      openFolder(folder.parent_id ?? null);
    } else {
      await loadContents();
    }
  }

  return (
    <section
      className="mt-10 rounded-3xl border border-emerald-200 bg-white/90 p-7 shadow-xl shadow-emerald-200/50 sm:p-12"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => void moveDraggedItem(event, currentFolderId)}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">
            {t("File explorer")}
          </p>
          <h2 className="mt-3 text-2xl font-bold">
            {currentFolder?.name ?? t("My files")}
          </h2>
          <nav className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <button
              type="button"
              onClick={() => openFolder(null)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => void moveDraggedItem(event, null)}
              className="font-semibold text-emerald-700 hover:underline"
            >
              {t("My files")}
            </button>
            {breadcrumbs.map((folder) => (
              <span key={folder.id} className="flex items-center gap-2">
                <span className="text-slate-400">/</span>
                <button
                  type="button"
                  onClick={() => openFolder(folder.id)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => void moveDraggedItem(event, folder.id)}
                  className="font-semibold text-emerald-700 hover:underline"
                >
                  {folder.name}
                </button>
              </span>
            ))}
          </nav>
        </div>
        {currentFolder && (
          <button
            type="button"
            disabled={working}
            onClick={() => void removeFolder(currentFolder, true)}
            className="w-fit rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
          >
            {t("Delete folder")}
          </button>
        )}
      </div>

      <p className="mt-4 text-sm text-slate-600">
        {t("Drag files or folders onto another folder or breadcrumb to move them. You can also drop a file from your computer here to upload it. All file types up to 1 GiB are allowed.")}
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <form onSubmit={createFolder} className="flex gap-2">
          <label htmlFor="new-folder-name" className="sr-only">{t("New folder name")}</label>
          <input
            id="new-folder-name"
            required
            maxLength={100}
            value={folderName}
            onChange={(event) => setFolderName(event.target.value)}
            placeholder={t("New folder name")}
            className="min-w-0 flex-1 rounded-xl border border-emerald-200 px-4 py-3"
          />
          <button
            type="submit"
            disabled={working}
            className="rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white disabled:opacity-60"
          >
            {t("Create")}
          </button>
        </form>
        <form onSubmit={submitUpload} className="flex gap-2">
          <label htmlFor="storage-file-upload" className="sr-only">{t("Choose file to upload")}</label>
          <input
            id="storage-file-upload"
            type="file"
            onChange={(event) =>
              setSelectedFile(event.target.files?.[0] ?? null)
            }
            className="min-w-0 flex-1 rounded-xl border border-emerald-200 px-3 py-2"
          />
          <button
            type="submit"
            disabled={working}
            className="rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white disabled:opacity-60"
          >
            {t("Upload")}
          </button>
        </form>
      </div>

      {message && <p className="mt-4 text-sm text-slate-600">{t(message)}</p>}

      {loading ? (
        <p className="mt-8 text-slate-600">{t("Loading folder…")}</p>
      ) : (
        <>
          <div className="mt-8">
            <h3 className="font-semibold">{t("Folders")}</h3>
            {folders.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">{t("No folders here.")}</p>
            ) : (
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {folders.map((folder) => (
                  <li
                    key={folder.id}
                    draggable
                    onDragStart={(event) =>
                      beginDrag(event, { type: "folder", id: folder.id })
                    }
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => void moveDraggedItem(event, folder.id)}
                    className="relative cursor-grab rounded-xl border border-emerald-100 bg-emerald-50 p-4 active:cursor-grabbing"
                  >
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openFolder(folder.id)}
                        className="min-w-0 flex-1 truncate text-left font-semibold"
                      >
                        📁 {folder.name}
                      </button>
                      <button
                        type="button"
                        aria-label={t(`Actions for ${folder.name}`)}
                        aria-expanded={openMenuId === folder.id}
                        onClick={() =>
                          setOpenMenuId((current) =>
                            current === folder.id ? null : folder.id,
                          )
                        }
                        className="rounded-lg px-2 py-1 text-xl leading-none text-slate-600 hover:bg-white"
                      >
                        ⋯
                      </button>
                    </div>
                    {openMenuId === folder.id && (
                      <div className="absolute right-3 top-12 z-10 min-w-36 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                        <button
                          type="button"
                          onClick={() => void removeFolder(folder)}
                          className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-red-700 hover:bg-red-50"
                        >
                          {t("Delete folder")}
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-8">
            <h3 className="font-semibold">{t("Files")}</h3>
            {files.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">{t("No files here.")}</p>
            ) : (
              <ul className="mt-3 divide-y divide-emerald-100 rounded-2xl border border-emerald-100">
                {files.map((file) => (
                  <li
                    key={file.id}
                    draggable
                    onDragStart={(event) =>
                      beginDrag(event, { type: "file", id: file.id })
                    }
                    className="flex cursor-grab flex-col gap-3 p-4 active:cursor-grabbing sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {file.original_name}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {formatSize(file.size_bytes)} ·{" "}
                        {formatDate(file.created_at)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <a
                        href={`/api/my-space/files/${file.id}/download`}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
                      >
                        {t("Download")}
                      </a>
                      <button
                        type="button"
                        disabled={working}
                        onClick={() => void recycleFile(file)}
                        className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-60"
                      >
                        {t("Delete")}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}

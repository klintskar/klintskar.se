import { rename } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { writeAuditEvent } from "@/lib/audit-log";
import { requireMySpaceUser } from "@/lib/current-user";
import { database } from "@/lib/database";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import {
  userRecycleBinDirectory,
  userUploadsDirectory,
} from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ folderId: string }>;
};

function destinationExists(userId: string, folderId: string | null) {
  if (!folderId) {
    return true;
  }

  return Boolean(
    database
      .prepare(
        `
          SELECT id
          FROM folders
          WHERE id = ? AND user_id = ? AND deleted_at IS NULL
        `,
      )
      .get(folderId, userId),
  );
}

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const user = await requireMySpaceUser();
    const { folderId } = await params;
    const folder = database
      .prepare(
        `
          SELECT id, name, parent_id
          FROM folders
          WHERE id = ? AND user_id = ? AND deleted_at IS NULL
        `,
      )
      .get(folderId, user.id);

    if (!folder) {
      return NextResponse.json({ error: "Folder not found." }, { status: 404 });
    }

    const breadcrumbs = database
      .prepare(
        `
          WITH RECURSIVE ancestors(id, name, parent_id, depth) AS (
            SELECT id, name, parent_id, 0
            FROM folders
            WHERE id = ? AND user_id = ? AND deleted_at IS NULL
            UNION ALL
            SELECT parent.id, parent.name, parent.parent_id, ancestors.depth + 1
            FROM folders AS parent
            JOIN ancestors ON ancestors.parent_id = parent.id
            WHERE parent.user_id = ? AND parent.deleted_at IS NULL
          )
          SELECT id, name
          FROM ancestors
          ORDER BY depth DESC
        `,
      )
      .all(folderId, user.id, user.id);

    const counts = database
      .prepare(
        `
          WITH RECURSIVE subtree(id, depth) AS (
            SELECT id, 0
            FROM folders
            WHERE id = ? AND user_id = ? AND deleted_at IS NULL
            UNION ALL
            SELECT child.id, subtree.depth + 1
            FROM folders AS child
            JOIN subtree ON child.parent_id = subtree.id
            WHERE child.user_id = ? AND child.deleted_at IS NULL
          )
          SELECT
            (SELECT COUNT(*) FROM subtree WHERE depth > 0) AS folder_count,
            (
              SELECT COUNT(*)
              FROM files
              WHERE user_id = ?
                AND deleted_at IS NULL
                AND folder_id IN (SELECT id FROM subtree)
            ) AS file_count
        `,
      )
      .get(folderId, user.id, user.id, user.id);

    return NextResponse.json({ folder, breadcrumbs, counts });
  } catch (error) {
    return (
      accessErrorResponse(error) ??
      NextResponse.json({ error: "Unable to load folder." }, { status: 500 })
    );
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  try {
    const user = await requireMySpaceUser();
    const { folderId } = await params;
    const body = (await request.json()) as { parentId?: unknown };
    const parentId =
      typeof body.parentId === "string" && body.parentId ? body.parentId : null;

    const folder = database
      .prepare(
        `
          SELECT id
          FROM folders
          WHERE id = ? AND user_id = ? AND deleted_at IS NULL
        `,
      )
      .get(folderId, user.id);

    if (!folder || !destinationExists(user.id, parentId)) {
      return NextResponse.json({ error: "Folder not found." }, { status: 404 });
    }

    if (parentId === folderId) {
      return NextResponse.json(
        { error: "A folder cannot contain itself." },
        { status: 400 },
      );
    }

    if (parentId) {
      const descendant = database
        .prepare(
          `
            WITH RECURSIVE descendants(id) AS (
              SELECT id FROM folders
              WHERE parent_id = ? AND user_id = ? AND deleted_at IS NULL
              UNION ALL
              SELECT child.id
              FROM folders AS child
              JOIN descendants ON child.parent_id = descendants.id
              WHERE child.user_id = ? AND child.deleted_at IS NULL
            )
            SELECT id FROM descendants WHERE id = ?
          `,
        )
        .get(folderId, user.id, user.id, parentId);

      if (descendant) {
        return NextResponse.json(
          { error: "A folder cannot be moved inside one of its subfolders." },
          { status: 400 },
        );
      }
    }

    database
      .prepare(
        "UPDATE folders SET parent_id = ? WHERE id = ? AND user_id = ?",
      )
      .run(parentId, folderId, user.id);

    writeAuditEvent({
      actorUserId: user.id,
      targetUserId: user.id,
      action: "folder.move",
      metadata: { folderId, parentId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    const accessResponse = accessErrorResponse(error);
    if (accessResponse) {
      return accessResponse;
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "SQLITE_CONSTRAINT_UNIQUE"
    ) {
      return NextResponse.json(
        { error: "A folder with that name already exists there." },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { error: "Unable to move the folder." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  try {
    const user = await requireMySpaceUser();
    const { folderId } = await params;
    const recursive =
      new URL(request.url).searchParams.get("recursive") === "true";
    const folder = database
      .prepare(
        `
          SELECT id
          FROM folders
          WHERE id = ? AND user_id = ? AND deleted_at IS NULL
        `,
      )
      .get(folderId, user.id);

    if (!folder) {
      return NextResponse.json({ error: "Folder not found." }, { status: 404 });
    }

    const childFolders = database
      .prepare(
        `
          WITH RECURSIVE subtree(id, depth) AS (
            SELECT id, 0
            FROM folders
            WHERE id = ? AND user_id = ? AND deleted_at IS NULL
            UNION ALL
            SELECT child.id, subtree.depth + 1
            FROM folders AS child
            JOIN subtree ON child.parent_id = subtree.id
            WHERE child.user_id = ? AND child.deleted_at IS NULL
          )
          SELECT COUNT(*) AS count
          FROM subtree
          WHERE depth > 0
        `,
      )
      .get(folderId, user.id, user.id) as { count: number };

    const files = database
      .prepare(
        `
          WITH RECURSIVE subtree(id) AS (
            SELECT id
            FROM folders
            WHERE id = ? AND user_id = ? AND deleted_at IS NULL
            UNION ALL
            SELECT child.id
            FROM folders AS child
            JOIN subtree ON child.parent_id = subtree.id
            WHERE child.user_id = ? AND child.deleted_at IS NULL
          )
          SELECT files.id, files.stored_name
          FROM files
          JOIN subtree ON subtree.id = files.folder_id
          WHERE files.user_id = ? AND files.deleted_at IS NULL
        `,
      )
      .all(folderId, user.id, user.id, user.id) as {
      id: string;
      stored_name: string;
    }[];

    if ((childFolders.count > 0 || files.length > 0) && !recursive) {
      return NextResponse.json(
        {
          error: "This folder is not empty.",
          code: "FOLDER_NOT_EMPTY",
          folderCount: childFolders.count,
          fileCount: files.length,
        },
        { status: 409 },
      );
    }

    const movedFiles: { uploadPath: string; recyclePath: string }[] = [];

    try {
      for (const file of files) {
        if (!/^[a-f0-9-]{36}$/i.test(file.stored_name)) {
          throw new Error("Unsafe stored file name");
        }

        const uploadPath = path.join(
          userUploadsDirectory(user.id),
          file.stored_name,
        );
        const recyclePath = path.join(
          userRecycleBinDirectory(user.id),
          file.stored_name,
        );
        await rename(uploadPath, recyclePath);
        movedFiles.push({ uploadPath, recyclePath });
      }

      const deleteTree = database.transaction(() => {
        const deletedAt = Date.now();
        database
          .prepare(
            `
              WITH RECURSIVE subtree(id) AS (
                SELECT id
                FROM folders
                WHERE id = ? AND user_id = ? AND deleted_at IS NULL
                UNION ALL
                SELECT child.id
                FROM folders AS child
                JOIN subtree ON child.parent_id = subtree.id
                WHERE child.user_id = ? AND child.deleted_at IS NULL
              )
              UPDATE files
              SET
                deleted_at = ?,
                deleted_from_folder_id = folder_id,
                folder_id = NULL
              WHERE user_id = ?
                AND deleted_at IS NULL
                AND folder_id IN (SELECT id FROM subtree)
            `,
          )
          .run(folderId, user.id, user.id, deletedAt, user.id);

        database
          .prepare("DELETE FROM folders WHERE id = ? AND user_id = ?")
          .run(folderId, user.id);
      });

      deleteTree();
    } catch (error) {
      for (const movedFile of movedFiles.reverse()) {
        await rename(movedFile.recyclePath, movedFile.uploadPath).catch(
          () => undefined,
        );
      }
      throw error;
    }

    writeAuditEvent({
      actorUserId: user.id,
      targetUserId: user.id,
      action: recursive ? "folder.delete_recursive" : "folder.delete",
      metadata: {
        folderId,
        childFolderCount: childFolders.count,
        fileCount: files.length,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return (
      accessErrorResponse(error) ??
      NextResponse.json(
        { error: "Unable to remove the folder." },
        { status: 500 },
      )
    );
  }
}

import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { database } from "@/lib/database";
import { requireMySpaceUser } from "@/lib/current-user";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import { accessErrorResponse } from "@/lib/api-errors";
import { writeAuditEvent } from "@/lib/audit-log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireMySpaceUser();
    const parentId = new URL(request.url).searchParams.get("parentId");

    if (parentId) {
      const parent = database
        .prepare(
          `
            SELECT id
            FROM folders
            WHERE id = ? AND user_id = ? AND deleted_at IS NULL
          `,
        )
        .get(parentId, user.id);

      if (!parent) {
        return NextResponse.json(
          { error: "Folder not found." },
          { status: 404 },
        );
      }
    }

    const folders = database
      .prepare(
        `
          SELECT id, name, created_at
          FROM folders
          WHERE user_id = ?
            AND (
              (? IS NULL AND parent_id IS NULL)
              OR parent_id = ?
            )
            AND deleted_at IS NULL
          ORDER BY name COLLATE NOCASE
        `,
      )
      .all(user.id, parentId, parentId);

    return NextResponse.json({ folders });
  } catch (error) {
    return (
      accessErrorResponse(error) ??
      NextResponse.json({ error: "Unable to load folders." }, { status: 500 })
    );
  }
}

export async function POST(request: Request) {
  if (!isTrustedMySpaceRequest(request)) {
  return NextResponse.json(
    { error: "Invalid request origin." },
    { status: 403 },
  );
  }
  
  try {
    const user = await requireMySpaceUser();
    const body: unknown = await request.json();

    const name =
      typeof body === "object" &&
      body !== null &&
      "name" in body &&
      typeof body.name === "string"
        ? body.name.trim()
        : "";
    const parentId =
      typeof body === "object" &&
      body !== null &&
      "parentId" in body &&
      typeof body.parentId === "string" &&
      body.parentId
        ? body.parentId
        : null;

    // Keep filesystem-style paths out of folder names.
    if (
      name.length < 1 ||
      name.length > 100 ||
      name.includes("/") ||
      name.includes("\\") ||
      name === "." ||
      name === ".."
    ) {
      return NextResponse.json(
        { error: "Choose a folder name between 1 and 100 characters." },
        { status: 400 },
      );
    }

    if (parentId) {
      const parent = database
        .prepare(
          `
            SELECT id
            FROM folders
            WHERE id = ? AND user_id = ? AND deleted_at IS NULL
          `,
        )
        .get(parentId, user.id);

      if (!parent) {
        return NextResponse.json(
          { error: "Destination folder not found." },
          { status: 404 },
        );
      }
    }

    const folderId = randomUUID();
    database
      .prepare(
        `
          INSERT INTO folders (id, user_id, parent_id, name, created_at)
          VALUES (?, ?, ?, ?, ?)
        `,
      )
      .run(folderId, user.id, parentId, name, Date.now());

    writeAuditEvent({
      actorUserId: user.id,
      targetUserId: user.id,
      action: "folder.create",
      metadata: { folderId, parentId },
    });

    return NextResponse.json({ success: true }, { status: 201 });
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
        { error: "A folder with that name already exists." },
        { status: 409 },
      );
    }

    return NextResponse.json({ error: "Unable to create folder." }, { status: 500 });
  }
}

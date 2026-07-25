import { NextResponse } from "next/server";
import { database } from "@/lib/database";
import { requireMySpaceUser } from "@/lib/current-user";
import { accessErrorResponse } from "@/lib/api-errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireMySpaceUser();
    const folderId = new URL(request.url).searchParams.get("folderId");

    if (folderId) {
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
        return NextResponse.json(
          { error: "Folder not found." },
          { status: 404 },
        );
      }
    }

    const files = database
      .prepare(
        `
          SELECT id, original_name, size_bytes, created_at
          FROM files
          WHERE user_id = ?
            AND (
              (? IS NULL AND folder_id IS NULL)
              OR folder_id = ?
            )
            AND deleted_at IS NULL
          ORDER BY created_at DESC
        `,
      )
      .all(user.id, folderId, folderId);

    return NextResponse.json({ files });
  } catch (error) {
    return (
      accessErrorResponse(error) ??
      NextResponse.json({ error: "Unable to load files." }, { status: 500 })
    );
  }
}

import { NextResponse } from "next/server";
import { database } from "@/lib/database";
import { requireMySpaceUser } from "@/lib/current-user";
import { purgeExpiredRecycleBinFiles } from "@/lib/recycle-bin-cleanup";
import { accessErrorResponse } from "@/lib/api-errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireMySpaceUser();
    purgeExpiredRecycleBinFiles();

    const files = database
      .prepare(
        `
          SELECT id, original_name, size_bytes, deleted_at
          FROM files
          WHERE user_id = ? AND deleted_at IS NOT NULL
          ORDER BY deleted_at DESC
        `,
      )
      .all(user.id);

    return NextResponse.json({ files });
  } catch (error) {
    return (
      accessErrorResponse(error) ??
      NextResponse.json(
        { error: "Unable to load the recycle bin." },
        { status: 500 },
      )
    );
  }
}

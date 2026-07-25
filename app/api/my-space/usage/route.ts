import { NextResponse } from "next/server";
import { database } from "@/lib/database";
import { requireMySpaceUser } from "@/lib/current-user";
import { accessErrorResponse } from "@/lib/api-errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STORAGE_LIMIT = 10 * 1024 * 1024 * 1024; // 10 GiB

export async function GET() {
  try {
    const user = await requireMySpaceUser();

    const row = database
      .prepare(
        `
          SELECT used_bytes
          FROM storage_usage
          WHERE user_id = ?
        `,
      )
      .get(user.id) as { used_bytes: number } | undefined;

    const usedBytes = row?.used_bytes ?? 0;

    return NextResponse.json({
      usedBytes,
      limitBytes: STORAGE_LIMIT,
      percentUsed: Math.min((usedBytes / STORAGE_LIMIT) * 100, 100),
    });
  } catch (error) {
    return (
      accessErrorResponse(error) ??
      NextResponse.json(
        { error: "Unable to load storage usage." },
        { status: 500 },
      )
    );
  }
}

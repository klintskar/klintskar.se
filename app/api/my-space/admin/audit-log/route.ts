import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/current-user";
import { database } from "@/lib/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();

    const events = database
      .prepare(
        `
          SELECT
            audit_log.id,
            audit_log.action,
            audit_log.outcome,
            audit_log.metadata,
            audit_log.created_at,
            actor.username AS actor_username,
            target.username AS target_username
          FROM audit_log
          LEFT JOIN user AS actor ON actor.id = audit_log.actor_user_id
          LEFT JOIN user AS target ON target.id = audit_log.target_user_id
          ORDER BY audit_log.created_at DESC
          LIMIT 250
        `,
      )
      .all();

    return NextResponse.json({ events });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}

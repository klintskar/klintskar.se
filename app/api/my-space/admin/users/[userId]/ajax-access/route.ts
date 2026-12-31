import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { writeAuditEvent } from "@/lib/audit-log";
import { requireAdmin } from "@/lib/current-user";
import { database } from "@/lib/database";
import { isTrustedMySpaceRequest } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  if (!isTrustedMySpaceRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const admin = await requireAdmin();
    const { userId } = await params;
    const body = (await request.json()) as { setting?: unknown; granted?: unknown };
    const table = body.setting === "unlimited" ? "ajax_unlimited" : body.setting === "priority" ? "ajax_priority" : null;
    if (!table || typeof body.granted !== "boolean") return NextResponse.json({ error: "Invalid access selection." }, { status: 400 });
    const user = database.prepare("SELECT id, role FROM user WHERE id = ?").get(userId) as { id: string; role: string | null } | undefined;
    if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });
    if (user.role === "admin") return NextResponse.json({ error: "Administrators already go first and have no limits." }, { status: 400 });
    if (body.granted) {
      database.prepare(
        `INSERT INTO ${table} (user_id, granted_by_user_id, granted_at)
         VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET
         granted_by_user_id = excluded.granted_by_user_id, granted_at = excluded.granted_at`,
      ).run(userId, admin.id, Date.now());
    } else {
      database.prepare(`DELETE FROM ${table} WHERE user_id = ?`).run(userId);
    }
    writeAuditEvent({ actorUserId: admin.id, targetUserId: userId, action: `admin.${table}.update`, metadata: { granted: body.granted } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to update the Ajax access." }, { status: 500 });
  }
}

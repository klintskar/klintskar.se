import { database } from "./database";

type AuditEvent = {
  actorUserId?: string | null;
  targetUserId?: string | null;
  action: string;
  outcome?: "success" | "failure";
  metadata?: Record<string, string | number | boolean | null>;
};

export function writeAuditEvent({
  actorUserId = null,
  targetUserId = null,
  action,
  outcome = "success",
  metadata,
}: AuditEvent) {
  try {
    database
      .prepare(
        `
          INSERT INTO audit_log (
            actor_user_id, target_user_id, action, outcome, metadata, created_at
          )
          VALUES (?, ?, ?, ?, ?, ?)
        `,
      )
      .run(
        actorUserId,
        targetUserId,
        action,
        outcome,
        metadata ? JSON.stringify(metadata) : null,
        Date.now(),
      );
  } catch (error) {
    console.error("Unable to write audit event:", error);
  }
}

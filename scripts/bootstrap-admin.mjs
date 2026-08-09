import { createHmac, randomUUID } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { hash } from "@node-rs/argon2";
import Database from "better-sqlite3";
import { runDatabaseMigrations } from "../lib/database-migrations.mjs";

for (const environmentFile of [".env.local", ".env"]) {
  if (existsSync(environmentFile)) {
    process.loadEnvFile(environmentFile);
  }
}

function requiredEnvironment(name) {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`${name} is required.`);
  }

  return value;
}

const username = requiredEnvironment("INITIAL_ADMIN_USERNAME");
const password = requiredEnvironment("INITIAL_ADMIN_PASSWORD");
const pepper = requiredEnvironment("PASSWORD_PEPPER");
const name = process.env.INITIAL_ADMIN_NAME?.trim() || username;
const email =
  process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase() ||
  `${username.toLowerCase()}@local.invalid`;

if (!/^[a-zA-Z0-9_.]{3,30}$/.test(username)) {
  throw new Error(
    "INITIAL_ADMIN_USERNAME must be 3–30 characters and contain only letters, numbers, underscores, or periods.",
  );
}

if (password.length < 8) {
  throw new Error("INITIAL_ADMIN_PASSWORD must be at least 8 characters.");
}

if (
  name.length < 1 ||
  name.length > 100 ||
  email.length > 254 ||
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
) {
  throw new Error("The initial administrator name or email is invalid.");
}

const dataDirectory = path.resolve(process.env.APP_DATA_DIR ?? "./data");
mkdirSync(dataDirectory, { recursive: true });
const database = new Database(path.join(dataDirectory, "app.db"));
database.pragma("journal_mode = WAL");
database.pragma("foreign_keys = ON");
database.pragma("busy_timeout = 5000");
runDatabaseMigrations(database);

const existing = database
  .prepare(
    `
      SELECT id, username, email, role
      FROM user
      WHERE username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE
    `,
  )
  .get(username, email);

if (existing) {
  database.close();

  if (
    existing.role === "admin" &&
    existing.username?.toLowerCase() === username.toLowerCase()
  ) {
    console.log("The initial administrator already exists; nothing changed.");
    process.exit(0);
  }

  throw new Error(
    "A user already uses the configured administrator username or email.",
  );
}

const pepperedPassword = createHmac("sha256", pepper)
  .update(password, "utf8")
  .digest("base64url");
const passwordHash = await hash(pepperedPassword, {
  algorithm: 2,
  memoryCost: 65_536,
  timeCost: 3,
  parallelism: 4,
  outputLen: 32,
});
const userId = randomUUID();
const now = new Date().toISOString();

const createAdministrator = database.transaction(() => {
  database
    .prepare(
      `
        INSERT INTO user (
          id, name, email, emailVerified, image, createdAt, updatedAt,
          username, displayUsername, role, banned, banReason, banExpires
        )
        VALUES (?, ?, ?, 1, NULL, ?, ?, ?, ?, 'admin', 0, NULL, NULL)
      `,
    )
    .run(
      userId,
      name,
      email,
      now,
      now,
      username.toLowerCase(),
      username,
    );

  database
    .prepare(
      `
        INSERT INTO account (
          id, accountId, providerId, userId, password, createdAt, updatedAt
        )
        VALUES (?, ?, 'credential', ?, ?, ?, ?)
      `,
    )
    .run(randomUUID(), userId, userId, passwordHash, now, now);

  database
    .prepare(
      `
        INSERT INTO account_security (
          user_id, must_change_password, password_changed_at
        )
        VALUES (?, 0, ?)
      `,
    )
    .run(userId, Date.now());
});

createAdministrator();
database.close();
console.log(`Created administrator account "${username}".`);

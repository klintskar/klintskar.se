import { databaseSchema } from "./database-schema.mjs";

const migrations = [
  {
    version: 1,
    name: "baseline-current-schema",
    up(database) {
      database.exec(databaseSchema);
    },
  },
  {
    version: 2,
    name: "cosycrafts-store",
    up(database) {
      database.exec(`
        CREATE TABLE IF NOT EXISTS cosycrafts_access (
          user_id TEXT PRIMARY KEY,
          granted_by_user_id TEXT,
          granted_at INTEGER NOT NULL,
          FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE,
          FOREIGN KEY (granted_by_user_id) REFERENCES user(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS cosycrafts_products (
          id TEXT PRIMARY KEY,
          name_sv TEXT NOT NULL,
          name_en TEXT NOT NULL,
          description_sv TEXT NOT NULL,
          description_en TEXT NOT NULL,
          size TEXT NOT NULL CHECK (size IN ('small', 'medium', 'large')),
          price_ore INTEGER NOT NULL CHECK (price_ore >= 0),
          stock INTEGER NOT NULL CHECK (stock >= 0),
          image_stored_name TEXT NOT NULL UNIQUE,
          image_mime_type TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );

        CREATE INDEX IF NOT EXISTS cosycrafts_products_by_name
        ON cosycrafts_products(name_sv COLLATE NOCASE);
      `);
    },
  },
  {
    version: 3,
    name: "server-manager-access-and-two-factor",
    up(database) {
      database.exec(`
        CREATE TABLE server_access (
          user_id TEXT NOT NULL,
          server_id TEXT NOT NULL,
          permission TEXT NOT NULL
            CHECK (permission IN ('console', 'start', 'stop', 'files', 'backup')),
          granted_by_user_id TEXT,
          granted_at INTEGER NOT NULL,
          PRIMARY KEY (user_id, server_id, permission),
          FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE,
          FOREIGN KEY (granted_by_user_id) REFERENCES user(id) ON DELETE SET NULL
        );

        CREATE TABLE server_manager_state (
          key TEXT PRIMARY KEY,
          value INTEGER NOT NULL
        );

        ALTER TABLE user ADD COLUMN twoFactorEnabled INTEGER DEFAULT 0;

        CREATE TABLE twoFactor (
          id TEXT NOT NULL PRIMARY KEY,
          secret TEXT NOT NULL,
          backupCodes TEXT NOT NULL,
          userId TEXT NOT NULL,
          verified INTEGER DEFAULT 1,
          failedVerificationCount INTEGER DEFAULT 0,
          lockedUntil DATE,
          FOREIGN KEY (userId) REFERENCES user(id) ON DELETE CASCADE
        );

        CREATE INDEX twoFactor_userId_idx ON twoFactor(userId);
        CREATE INDEX twoFactor_secret_idx ON twoFactor(secret);
      `);

      // Everyone keeps exactly what they had. The old tables stay until this
      // version has proven itself, so that the previous version still works.
      const servers = { "bilum-server": "mc:BILUM", "create-server": "mc:Create 2.0" };
      const grant = database.prepare(`
        INSERT OR IGNORE INTO server_access
          (user_id, server_id, permission, granted_by_user_id, granted_at)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const [table, permission] of [
        ["terminal_access", "console"],
        ["terminal_script_access", "start"],
      ]) {
        for (const row of database.prepare(`SELECT * FROM ${table}`).all()) {
          if (servers[row.terminal_id]) {
            grant.run(
              row.user_id,
              servers[row.terminal_id],
              permission,
              row.granted_by_user_id,
              row.granted_at,
            );
          }
        }
      }
    },
  },
  {
    version: 4,
    name: "self-registration",
    up(database) {
      database.exec(`
        CREATE TABLE site_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
        INSERT INTO site_settings (key, value) VALUES ('signup_open', '1');

        CREATE TABLE signup_attempts (
          id INTEGER PRIMARY KEY,
          visitor TEXT NOT NULL,
          created_account INTEGER NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE INDEX signup_attempts_by_visitor ON signup_attempts(visitor, created_at);

        CREATE TABLE self_registered (
          user_id TEXT PRIMARY KEY,
          created_at INTEGER NOT NULL,
          FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE
        );
      `);
    },
  },
];

export function runDatabaseMigrations(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at INTEGER NOT NULL
    )
  `);

  const applied = new Set(
    database
      .prepare("SELECT version FROM schema_migrations")
      .all()
      .map((row) => row.version),
  );
  const record = database.prepare(
    "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)",
  );

  for (const migration of migrations) {
    if (applied.has(migration.version)) continue;
    database.transaction(() => {
      migration.up(database);
      record.run(migration.version, migration.name, Date.now());
    })();
  }
}

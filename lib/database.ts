import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { runDatabaseMigrations } from "./database-migrations.mjs";

export const dataDirectory = path.resolve(
  process.env.APP_DATA_DIR ?? "./data",
);

fs.mkdirSync(dataDirectory, { recursive: true });

export const database = new Database(path.join(dataDirectory, "app.db"));

database.pragma("journal_mode = WAL");
database.pragma("foreign_keys = ON");
database.pragma("busy_timeout = 5000");

runDatabaseMigrations(database);

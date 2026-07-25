import Database from "better-sqlite3";
import path from "node:path";

const username = process.argv[2];

if (!username) {
  console.error("Usage: node scripts/promote-admin.mjs YOUR_USERNAME");
  process.exit(1);
}

const databasePath = path.resolve("data/app.db");
const database = new Database(databasePath);

const result = database
  .prepare("UPDATE user SET role = 'admin' WHERE username = ?")
  .run(username);

if (result.changes !== 1) {
  console.error("No matching user was found.");
  process.exit(1);
}

console.log(`Promoted ${username} to administrator.`);
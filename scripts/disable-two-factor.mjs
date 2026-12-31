// Way back in when both the phone and the backup codes are lost. Run on the server:
//   npm run disable-two-factor -- USERNAME
import { existsSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const username = process.argv[2];
const database = new Database(
  path.join(path.resolve(process.env.APP_DATA_DIR ?? "./data"), "app.db"),
  { fileMustExist: true },
);
const user = username && database
  .prepare("SELECT id FROM user WHERE username = ? COLLATE NOCASE")
  .get(username);

if (!user) {
  console.error("Usage: npm run disable-two-factor -- USERNAME");
  process.exit(1);
}

database.transaction(() => {
  database.prepare("DELETE FROM twoFactor WHERE userId = ?").run(user.id);
  database.prepare("UPDATE user SET twoFactorEnabled = 0 WHERE id = ?").run(user.id);
  database.prepare("DELETE FROM session WHERE userId = ?").run(user.id);
})();
console.log(`Two-step sign-in is off for ${username}. Sign in with the password and turn it on again.`);

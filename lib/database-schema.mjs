export const databaseSchema = `
  CREATE TABLE IF NOT EXISTS user (
    id TEXT NOT NULL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    emailVerified INTEGER NOT NULL,
    image TEXT,
    createdAt DATE NOT NULL,
    updatedAt DATE NOT NULL,
    username TEXT UNIQUE,
    displayUsername TEXT,
    role TEXT,
    banned INTEGER,
    banReason TEXT,
    banExpires DATE
  );

  CREATE TABLE IF NOT EXISTS session (
    id TEXT NOT NULL PRIMARY KEY,
    expiresAt DATE NOT NULL,
    token TEXT NOT NULL UNIQUE,
    createdAt DATE NOT NULL,
    updatedAt DATE NOT NULL,
    ipAddress TEXT,
    userAgent TEXT,
    userId TEXT NOT NULL,
    impersonatedBy TEXT,
    FOREIGN KEY (userId) REFERENCES user(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS session_userId_idx ON session(userId);

  CREATE TABLE IF NOT EXISTS account (
    id TEXT NOT NULL PRIMARY KEY,
    accountId TEXT NOT NULL,
    providerId TEXT NOT NULL,
    userId TEXT NOT NULL,
    accessToken TEXT,
    refreshToken TEXT,
    idToken TEXT,
    accessTokenExpiresAt DATE,
    refreshTokenExpiresAt DATE,
    scope TEXT,
    password TEXT,
    createdAt DATE NOT NULL,
    updatedAt DATE NOT NULL,
    FOREIGN KEY (userId) REFERENCES user(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS account_userId_idx ON account(userId);

  CREATE TABLE IF NOT EXISTS verification (
    id TEXT NOT NULL PRIMARY KEY,
    identifier TEXT NOT NULL,
    value TEXT NOT NULL,
    expiresAt DATE NOT NULL,
    createdAt DATE NOT NULL,
    updatedAt DATE NOT NULL
  );

  CREATE INDEX IF NOT EXISTS verification_identifier_idx
  ON verification(identifier);

  CREATE TABLE IF NOT EXISTS login_security (
    username TEXT PRIMARY KEY COLLATE NOCASE,
    failed_count INTEGER NOT NULL DEFAULT 0,
    locked_until INTEGER,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS account_security (
    user_id TEXT PRIMARY KEY,
    must_change_password INTEGER NOT NULL DEFAULT 0,
    temporary_password_set_at INTEGER,
    password_changed_at INTEGER,
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_user_id TEXT,
    target_user_id TEXT,
    action TEXT NOT NULL,
    outcome TEXT NOT NULL,
    metadata TEXT,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (actor_user_id) REFERENCES user(id) ON DELETE SET NULL,
    FOREIGN KEY (target_user_id) REFERENCES user(id) ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS audit_log_by_created_at
  ON audit_log(created_at DESC);

  CREATE TABLE IF NOT EXISTS terminal_access (
    user_id TEXT NOT NULL,
    terminal_id TEXT NOT NULL,
    granted_by_user_id TEXT,
    granted_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, terminal_id),
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE,
    FOREIGN KEY (granted_by_user_id) REFERENCES user(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS terminal_script_access (
    user_id TEXT NOT NULL,
    terminal_id TEXT NOT NULL,
    script_id TEXT NOT NULL,
    granted_by_user_id TEXT,
    granted_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, terminal_id, script_id),
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE,
    FOREIGN KEY (granted_by_user_id) REFERENCES user(id) ON DELETE SET NULL
  );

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

  CREATE TABLE IF NOT EXISTS message_threads (
    user_id TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    user_last_read_at INTEGER NOT NULL DEFAULT 0,
    admin_last_read_at INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    thread_user_id TEXT NOT NULL,
    sender_user_id TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (thread_user_id) REFERENCES user(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_user_id) REFERENCES user(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS messages_by_thread
  ON messages(thread_user_id, created_at);

  CREATE TABLE IF NOT EXISTS storage_usage (
    user_id TEXT PRIMARY KEY,
    used_bytes INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS folders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    parent_id TEXT,
    name TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    deleted_at INTEGER,
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE,
    FOREIGN KEY (parent_id) REFERENCES folders(id) ON DELETE CASCADE
  );

  CREATE UNIQUE INDEX IF NOT EXISTS folders_unique_name
  ON folders(user_id, IFNULL(parent_id, ''), name)
  WHERE deleted_at IS NULL;

  CREATE TABLE IF NOT EXISTS files (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    folder_id TEXT,
    original_name TEXT NOT NULL,
    stored_name TEXT NOT NULL UNIQUE,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    deleted_at INTEGER,
    deleted_from_folder_id TEXT,
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE,
    FOREIGN KEY (folder_id) REFERENCES folders(id) ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS files_by_user_and_folder
  ON files(user_id, folder_id)
  WHERE deleted_at IS NULL;
`;

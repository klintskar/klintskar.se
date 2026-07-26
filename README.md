# Klintskär

Self-hosted Next.js website with a private My Space area, SQLite storage,
administrator-managed accounts, and an optional local Minecraft RCON terminal.

## Requirements

- A supported Node.js LTS release
- `npm`
- Linux `ss` command for the server-status page
- Build tools required by native npm packages

## Fresh installation

Clone the repository and install the exact locked dependencies:

```bash
npm ci
```

Create `.env` from `.env.example` and provide new secrets. Never copy
development or production secrets into Git.

At minimum, configure:

```env
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000
APP_DATA_DIR=./data
PASSWORD_PEPPER=
PUBLIC_SERVER_ADDRESS=

INITIAL_ADMIN_USERNAME=
INITIAL_ADMIN_PASSWORD=
INITIAL_ADMIN_NAME=
INITIAL_ADMIN_EMAIL=
```

`INITIAL_ADMIN_NAME` and `INITIAL_ADMIN_EMAIL` are optional. Run the one-time
bootstrap:

```bash
npm run bootstrap:admin
```

The command creates the complete database schema and initial administrator.
It does not print the password and will not overwrite an existing account.
Remove `INITIAL_ADMIN_PASSWORD` and the other bootstrap-only values from the
environment after the administrator has been created.

Build and start:

```bash
npm run build
npm start
```

`npm start` binds Next.js only to `127.0.0.1:3000`. Do not expose port 3000
directly. A reverse proxy with HTTPS will be added for public deployment.

## Create Server terminal

To enable the fixed local Minecraft terminal:

```env
CREATE_SERVER_RCON_PORT=25575
CREATE_SERVER_RCON_PASSWORD=
CREATE_SERVER_LOG_PATH=/absolute/path/to/create-server/logs/latest.log
CREATE_SERVER_START_SCRIPTS='[{"id":"start","name":"Start server","path":"/absolute/path/to/klintskar.se/scripts/start-create-server.sh"}]'
```

`CREATE_SERVER_START_SCRIPTS` can contain multiple scripts. Each entry needs a
unique lowercase `id`, a button `name`, and an absolute `path`. For example:

```env
CREATE_SERVER_START_SCRIPTS='[{"id":"start-normal","name":"Start normally","path":"/srv/create/start.sh"},{"id":"start-safe","name":"Start safe mode","path":"/srv/create/start-safe.sh"}]'
```

The configured files must be executable by the website service account
(`chmod u+x /path/to/script.sh`). The website launches each script as a
detached process, so foreground Minecraft scripts such as Forge's generated
`run.sh` are supported. A successful response means the operating system
accepted the launch; use the live log to confirm that Minecraft finished
starting. Script paths and output are never sent to the browser. Anyone with
access to this terminal can use its configured start-script buttons.

The included `scripts/start-create-server.sh` starts the Create Server
`run.sh` in a persistent tmux session named `create-server`. It expects the
server at `/path/to/minecraft-server`. Install tmux and
make the tracked launcher executable on Debian:

```bash
sudo apt install tmux
chmod u+x scripts/start-create-server.sh
```

Open the local server console with:

```bash
tmux attach -t create-server
```

Detach without stopping Minecraft by pressing `Ctrl+B`, then `D`.

Minecraft must use the same RCON port and password. The website service user
needs read permission for the configured log file. Do not expose the RCON port
publicly.

## Data

Application data is stored under `APP_DATA_DIR`:

```text
app.db
uploads/
recycle-bin/
```

The data directory, environment files, databases, uploads, and secrets are
ignored by Git. Backups and the scheduled recycle-bin cleanup are deployment
follow-ups.

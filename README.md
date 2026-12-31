# Klintskär

Self-hosted Next.js website with a personalized My Space hub, administrator
messaging, administrator-managed accounts, two-step sign-in, and a server manager
for the game servers on the same computer.

## Requirements

- A supported Node.js LTS release
- `npm`
- Build tools required by native npm packages
- `server-manager` with its `sm web` service, for the server pages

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

## Server manager

`/my-space/servers` and the status page talk to the `sm web` service of
`server-manager` through a Unix socket. Run both programs as the same account and
set the path if it is not the default:

```env
SERVER_MANAGER_SOCKET=/run/server-manager/web.sock
```

Everybody who is signed in sees which servers run. Administrators give the
permissions console, start, stop, files, and backup per server under
**Manage accounts**. Administrators themselves can do everything after they have
turned on two-step sign-in under **My Space**.

Lost both the phone and the backup codes? Run this on the server:

```bash
npm run disable-two-factor -- USERNAME
```

## Data

Application data is stored under `APP_DATA_DIR`:

```text
app.db
cosycrafts/
```

The data directory, environment files, databases, and secrets are ignored by Git.

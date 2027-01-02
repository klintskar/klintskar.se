# klintskar.se

My personal website, running on my own computer at home: **[klintskar.se](https://klintskar.se)**

It is my portfolio, and also where my friends find and manage the game servers I host. I use it to learn how sign-in,
permissions, backups and servers work in practice.

![The home page, with a terminal that shows which servers are running](docs/home.jpg)

## What it does

**For everyone**
- A portfolio in Swedish and English, with a small terminal that visitors can type in
- Live status of the game servers, with players, uptime and memory
- A 3D map of our Minecraft world

**With an account**
- **Games:** play my own games in the browser, with the worlds saved in the account
- **Server manager:** start, stop, back up and configure Minecraft and ARK servers from the browser. Each permission is
  given per person and per server.
- **Ajax:** an AI chat with a language model that runs on the same computer, with a queue, daily limits and web search
- **Messages** between users and administrators
- **Administration** of accounts and permissions, with a log of what has been done

## How it is built

| Part | Technology |
| --- | --- |
| Website | Next.js 16, React 19, TypeScript, Tailwind CSS |
| Database | SQLite with versioned migrations |
| Sign-in | Better Auth, Argon2id, two-step sign-in |
| Server | Debian Linux, systemd, Caddy |

Some choices I made along the way:

- **The website has no power over the computer.** It asks a separate program, through a local Unix socket, to do things
  from a fixed list. That program checks the permission for every action, and there is no way to run shell commands.
- **Administrators must use two-step sign-in** before they can reach anything in My Space.
- **Several layers protect each account:** peppered password hashes, a lockout after repeated failures, rate limits, and
  a check of where each change comes from.

I build the site with the help of AI, as a way to learn to use it responsibly.

## Find your way in the code

| Folder | Contents |
| --- | --- |
| `app/` | Pages, components and API routes |
| `lib/` | Sign-in, permissions, database, translations and the texts on the pages |
| `scripts/` | Creating the first administrator, and recovering an account |

## Run it yourself

### Requirements

- A supported Node.js LTS release
- `npm`
- Build tools required by native npm packages
- `server-manager` with its `sm web` service, for the server pages

### Installation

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
directly. Put a reverse proxy with HTTPS, such as Caddy, in front of it.

### Server manager

`/my-space/servers` and the status page talk to the `sm web` service of
`server-manager` through a Unix socket. That program is not public. Without it the
site still works, but the status page only lists the website. Run both programs as the same account and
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

### Data

Application data is stored under `APP_DATA_DIR`:

```text
app.db
games/<id>/     index.js, index.wasm, index.pck and the audio worklets
```

`games/<id>` holds a game from `lib/games/catalogue.ts`, exported from Godot for the web without threads. Until the files are
there, the page says that the game is coming soon.

The data directory, environment files, databases, and secrets are ignored by Git.

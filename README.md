# Devcollab

A browser-based collaborative workspace where a small team can edit code together, run it, sketch on a shared canvas, track tasks, chat, and hop on a voice or video call from the same room link.

The repository is split into two apps: a Next.js 14 frontend (`client/`) and an Express + Socket.IO + Yjs backend (`server/`).

## Features

- **Collaborative code editor** — Monaco Editor wired to Yjs (`y-monaco` / `y-websocket`) so edits and the active language stay in sync across everyone in a room. Includes boilerplate templates, basic formatting, file download (`main.<ext>`), `stdin` input, and live HTML/CSS preview.
- **Remote code execution** — Runs code through the Wandbox API for compiled and scripted languages, plus stateless `# %%` cell execution for the Jupyter mode. Run output, execution time, and runner name sync across everyone in the room via Yjs, with working Stop (`AbortController`), Copy, and Clear controls.
- **Shared whiteboard** — HTML5 canvas backed by Yjs (`whiteboard-<roomId>`) with pen, highlighter, eraser, text placement, color presets, PNG export, and canvas clear.
- **Kanban task board** — `To Do` / `In Progress` / `Done` board synced over Yjs (`taskboard-<roomId>`) with column counts, task priorities (sorted high to low), inline editing, and creator attribution.
- **Room chat & file sharing** — Real-time Socket.IO messaging with live typing indicators and attachments up to 2 MB (inline viewer for images and PDFs; download for everything else).
- **Voice & video calls** — Peer-to-peer WebRTC calls signaled over Socket.IO with mute, camera toggle, incoming call prompts, and stream pinning.
- **Host-gated room access** — The first person in a room becomes host. Subsequent joiners wait for host approval, and the host can promote or remove members. Disconnected users get a 60-second grace period to rejoin without re-approval (preserving host status). If a host leaves permanently, ownership moves to the next remaining member.
- **Live presence & cursors** — Broadcasts room membership, share-link notifications to the host, and throttled remote cursor positions.

## Architecture

Everything on the backend shares a single HTTP server (default port `3001`):

```text
client (Next.js 14, :3000)
  ├── Socket.IO      ──▶  server/index.js  (presence, approvals, chat, WebRTC signaling, cursors)
  ├── WebSocket /yjs ──▶  y-websocket      (CRDT sync for editor, whiteboard, taskboard)
  └── POST /api/execute ─▶ server/index.js ──▶ Wandbox compile API
```

HTML and CSS run locally inside the client's preview pane instead of hitting the execution API.

## Project Structure

```text
.
├── .npmrc                     # legacy-peer-deps=true
├── client/                    # Next.js 14 (App Router)
│   ├── app/
│   │   ├── page.js            # Landing page & create/join room launchpad
│   │   ├── layout.js          # Root layout & font/theme setup
│   │   ├── ThemeProvider.js   # Light/dark theme state (data-theme attribute)
│   │   ├── workspace/[id]/    # Main collaborative room view
│   │   ├── docs/              # In-app documentation page
│   │   ├── privacy/           # Privacy policy
│   │   └── terms/             # Terms of service & IP notice
│   ├── components/
│   │   ├── CodeEditor.js      # Monaco + Yjs + runner + HTML/CSS preview
│   │   ├── Whiteboard.js      # Yjs-synced HTML5 canvas
│   │   ├── TaskBoard.js       # Yjs-synced Kanban board
│   │   ├── Chat.js            # Socket.IO chat with attachments
│   │   ├── VideoCall.js       # WebRTC voice/video UI & signaling
│   │   ├── Settings.js        # Display name & workspace preferences
│   │   └── Terminal.js        # xterm.js PTY client (not currently mounted)
│   ├── next.config.js
│   └── package.json
└── server/                    # Node.js backend (CommonJS)
    ├── index.js               # Express 5, Socket.IO, y-websocket, node-pty, Wandbox proxy
    └── package.json
```

## Getting Started

### Prerequisites

- **Node.js** 18+ (20+ recommended; `server/index.js` relies on global `fetch`)
- **npm** (note: `.npmrc` sets `legacy-peer-deps=true` for peer dependency compatibility in `client/`)
- On some machines, installing `node-pty` in `server/` may require native C++ build tools (Visual Studio Build Tools on Windows, or `build-essential` + Python on Linux).

### 1. Start the backend

```bash
cd server
npm install
npm start
```

The server listens on `http://localhost:3001` by default.

### 2. Start the frontend

In a separate terminal:

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:3000`.

### Production build (client)

```bash
cd client
npm run build
npm start
```

Note that `client/next.config.js` currently sets `eslint.ignoreDuringBuilds` and `typescript.ignoreBuildErrors` to `true`.

## Environment Variables

Both apps have sensible localhost defaults, so no `.env` file is required for local dev.

| App | Variable | Default | Purpose |
| --- | --- | --- | --- |
| `client` | `NEXT_PUBLIC_SOCKET_URL` | `http://localhost:3001` | Base URL for Socket.IO, `/api/execute`, and derived `ws://`/`wss://` `/yjs` connections |
| `server` | `PORT` | `3001` | HTTP, Socket.IO, and WebSocket listening port |

When deploying across origins, set `NEXT_PUBLIC_SOCKET_URL` in `client/.env.local` (or your host's environment settings) to the backend's `https://` URL—the client automatically swaps the scheme to `wss://` for Yjs.

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/execute` | Accepts `{ language, code, stdin }` and forwards to Wandbox. Returns `{ output, error }`. |
| `POST` | `/api/ai/prompt` | Placeholder endpoint returning a mock response (not backed by an LLM). |
| `WS` | `/yjs/:room` | `y-websocket` upgrade endpoint; strips the `/yjs` prefix before binding the Yjs room. |

## Supported Execution Languages

Configured in `server/index.js` via Wandbox:

| Language | Compiler / Runtime | Editor Dropdown |
| --- | --- | --- |
| Python | `cpython-3.12.7` | Yes |
| Jupyter (cell mode) | `cpython-3.12.7` (stateless per cell, split on `# %%`) | Yes |
| JavaScript | `nodejs-20.17.0` | Yes |
| C | `gcc-13.2.0-c` | Yes |
| C++ | `gcc-13.2.0` | Yes |
| Java | `openjdk-jdk-21+35` (rewrites `public class` to `class` for `prog.java`) | Yes |
| Go | `go-1.23.2` | Yes |
| C# | `mono-6.12.0.199` | Yes |
| Rust | `rust-1.82.0` | Yes |
| SQL | `sqlite-3.46.1` | Yes |
| HTML / CSS | Client-side live preview | Yes |
| Ruby | `ruby-3.3.11` | Server only |
| PHP | `php-8.3.12` | Server only |
| Bash | `bash` | Server only |

## Workspace Routes

- `/` — Create or join a room
- `/workspace/[id]` — Active collaborative room (`?username=...` and optional `&host=true`)
- `/docs` — In-app documentation
- `/privacy` — Privacy policy
- `/terms` — Terms of service and proprietary notice

## Keyboard Shortcuts

Active inside `/workspace/[id]`:

| Shortcut | Action |
| --- | --- |
| `Ctrl + Enter` | Run code (in the Code Editor) |
| `Ctrl + S` | Download the current code file |
| `Ctrl + B` | Collapse or expand the sidebar |
| `Alt + 1` | Switch to Code Editor |
| `Alt + 2` | Switch to Whiteboard |
| `Alt + 3` | Switch to Task Board |
| `Alt + 4` | Switch to Settings |
| `Alt + C` | Copy the room ID (and notify the host) |

## Known Limitations & Notes

- **No persistent storage.** Room membership, chat history, pending approvals, and Yjs documents live strictly in memory. Restarting the server clears all active state.
- **Terminal component is unwired.** The backend exposes `node-pty` events (`terminal-start`, `terminal-input`, `terminal-resize`) and `client/components/Terminal.js` implements an `xterm.js` view, but it is not mounted in the workspace page and `xterm` / `xterm-addon-fit` are not currently listed in `client/package.json`.
- **WebRTC networking.** `VideoCall.js` only configures Google's public STUN server (`stun:stun.l.google.com:19302`) with no TURN relay, so calls may fail behind strict corporate NATs or firewalls.
- **CORS is wide open** (`origin: "*"`) on both Express and Socket.IO for local development. Lock this down before exposing a production instance.
- **Dart execution** is unavailable because the Piston fallback endpoint is no longer accessible.
- **AI endpoint** (`/api/ai/prompt`) is currently a stub returning mock boilerplate.

## Contributing

Contributions are welcome. Feel free to open an issue to report a bug, suggest a feature, or discuss a change, or submit a pull request directly.

1. Fork the repository and create a branch for your change.
2. Make your changes and test both `server/` and `client/` locally.
3. Open a pull request with a short description of what changed and why.

## License

This project is open source. `server/package.json` is currently declared under the `ISC` license; no root `LICENSE` file has been added yet.

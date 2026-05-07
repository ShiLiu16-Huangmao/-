# CLAUDE.md — Personal AI Radio

## Project

A personal AI radio station: Claude generates DJ scripts → Fish Audio TTS speaks them → NetEase Cloud Music plays songs. The result streams to a PWA client via WebSocket. Think late-night FM radio with an AI host who knows you.

## Tech Stack

| Layer | Choice |
|-------|--------|
| Server runtime | Node.js + TypeScript (ESM) |
| HTTP framework | Express |
| Real-time | WebSocket (ws) |
| Database | SQLite via better-sqlite3 |
| TTS | Fish Audio API |
| AI content | Claude API (Anthropic SDK pattern via raw fetch) |
| Music | NetEase Cloud Music (unofficial API) |
| Frontend | React 19 + Vite + Zustand |
| PWA | vite-plugin-pwa + workbox |
| Testing | Vitest |
| Dev runner | tsx (TypeScript execute) |

## Quick Start

```bash
cp .env.example .env
# Edit .env — add CLAUDE_API_KEY at minimum
npm install
npm run dev        # starts server:3000 + client:5173 concurrently
```

## Project Structure

```
src/
├── shared/                  # Shared across server + client
│   ├── types/               # models.ts, modules.ts, events.ts, api.ts
│   ├── constants/           # Config constants
│   └── utils/               # EventEmitter, logger, helpers
├── server/
│   ├── core/                # Config, EventBus, Database (singletons)
│   ├── modules/             # Business modules (8 total)
│   │   ├── broadcast/       # Orchestrator — decides what plays next
│   │   ├── content/         # Claude script generation
│   │   ├── music/           # NetEase Cloud Music
│   │   ├── tts/             # Fish Audio TTS
│   │   ├── weather/         # Weather data
│   │   ├── schedule/        # Calendar events
│   │   ├── memory/          # Preferences + conversation history
│   │   └── audio/           # Audio pipeline + mixing
│   ├── api/
│   │   ├── routes/          # REST endpoints
│   │   └── ws/              # WebSocket handler
│   ├── db/
│   │   ├── migrations/      # SQLite DDL
│   │   └── repositories/    # Data access (future)
│   └── index.ts             # Entry point — boot sequence
├── client/
│   ├── components/          # React components by feature
│   ├── hooks/               # Custom hooks
│   ├── services/            # WS client, API client
│   ├── stores/              # Zustand stores
│   └── workers/             # Service Worker
```

## Coding Standards

### TypeScript

- Strict mode on. No `any` except in truly dynamic contexts (document with comment).
- All module public APIs are defined as interfaces in `src/shared/types/modules.ts`.
- Barrel exports from each module's `index.ts`.
- Use `import type` for type-only imports.
- All files ESM (`.js` extension in imports, project is `"type": "module"`).

### Module Rules

1. **No direct imports between modules.** Every module communicates through the EventBus or through its constructor-injected dependencies (interfaces, not implementations).
2. Every module implements `IModule` — exposes `init()`, `shutdown()`, `healthCheck()`.
3. Module factories take dependencies as a single `deps` object (e.g., `createBroadcastScheduler(deps)`).
4. Modules never import from `../../modules/other-module`. They import types from `../../shared/types/modules.js`.

### Events

- All cross-module communication uses `src/shared/types/events.ts` — a single source of truth for every event name and payload type.
- Module A emits an event, Module B listens. Neither knows the other exists.
- Event naming: `domain:action` (e.g., `user:skip`, `broadcast:segmentStart`).

### API

- REST: standard CRUD under `/api/*`. Responses follow `ApiResponse<T>` format.
- WebSocket: JSON messages typed as `WsClientMessage` / `WsServerMessage`. Path: `/ws`.

### Database

- SQLite via better-sqlite3 (synchronous API, fast, local).
- Schema in `src/server/core/database.ts` `runMigrations()`.
- No ORM. Raw SQL with parameterized queries.
- All queries use `db.prepare().run()/.get()/.all()`.

### Naming

- Files: kebab-case (`event-bus.ts`, `use-websocket.ts`).
- Functions: camelCase. Factory functions: `createXxx()`.
- Types/Interfaces: PascalCase. Interfaces prefixed with `I` only for module contracts.
- React components: PascalCase.

### Testing

- Unit tests per module: mock the EventBus and injected deps.
- Integration tests: use a real SQLite (in-memory) and real EventBus.
- Each module must be testable in isolation — this is why we use constructor injection.

### Git

- No commits of `.env`, `data/`, `dist/`, `node_modules/`.
- Meaningful commit messages in English or Chinese.

## Adding a New Module

1. Define its interface in `src/shared/types/modules.ts` (extend `IModule`).
2. Add its events to `src/shared/types/events.ts` if it emits/listens.
3. Create `src/server/modules/<name>/index.ts` with a `create<Name>()` factory.
4. Wire it into `src/server/index.ts` boot sequence.
5. Inject its interface into any module that depends on it (add to that module's `Deps` type).

## Key Design Decisions

- **EventBus over direct imports**: Modules can be swapped, mocked, or moved without touching other modules.
- **Constructor injection over service locator**: Dependencies are explicit and testable.
- **SQLite over PostgreSQL**: Zero setup, local-first, single file. Enough for a personal app.
- **React + Zustand over Vue**: Chosen for larger PWA ecosystem and broader audio library support.
- **No audio transcoding in MVP**: Rely on browser-native codec support (MP3). Add FFmpeg later if needed.
- **Monorepo without packages**: Single `package.json` — complexity of multi-package monorepo not justified for solo dev.

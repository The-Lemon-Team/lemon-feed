# Lemon Feed (`lemon-feed`)

A feed-oriented web application built for displaying, organizing, and interacting with data in a structured **feed format**.

**Lemon Feed** works closely with **[Lemon Seasons](https://github.com/The-Lemon-Team/lemon-seasons)** to provide a fast, dedicated feed interface for working with **notes**, configuring **environments**, creating **streams**, and attaching **feeds**.

---

## Key Capabilities

- **Feed-First Data Presentation**: Designed around continuous, scannable feed streams (`FeedStreamView`, `FeedPostCard`, `FeedDetailModal`) with a desktop context rail (`FeedDesktopRail`), horizon/period filters, search, and category tabs.
- **Tight Integration with Lemon Seasons**:
  - **Notes Management**: Create, edit, delete, pin, and organize notes with Markdown rendering, media playback, AI cover/description assistants, presets, and YouTube import.
  - **Environment & Mode Configuration**: Switch seamlessly between runtime modes (`dev`, `staging`, `public`), isolated environments (`notes` and `watchers`), privacy contours, workspaces, and light/dark themes.
  - **Streams & Hierarchy**: Create and browse structured streams, filter by horizons/periods, and switch stream sources.
  - **Feed Attachment & Adapters**: Attach and manage feeds via pluggable adapters (`spark`, `classic`, `seasons`, `telegram`, `dev`, `entertainment`, `holidays`, `privateFeeds`, `allStreams`, and custom configured source tabs).
- **Moderation & Live Streams**:
  - **Feed-Bus (`FeedBusView`)**: Dedicated moderation profile with SSE live updates, editing, rejection, and batch actions.
  - **Watchers (`FeedWatchersView`)**: Lightweight SSE pre-moderation feed environment.
- **Standalone or Embedded**: Runs as an independent repository (`lemon-feed`) with its own Vite/Docker/Nginx setup, or integrated inside the `lemon-seasons` workspace (including host `postMessage` auth/mode sync and Tauri desktop support).

---

## Getting Started

### Standalone (`lemon-feed`)

```bash
# Install dependencies
pnpm install

# Start standard dev server (port 5180)
pnpm dev

# Start in public or watchers mode
pnpm dev:public    # port 5181
pnpm dev:watchers  # port 5182
```

### Inside the `lemon-seasons` Workspace

```bash
# Start dev server (port 5180)
pnpm --filter @lenta/feed-app run dev

# Type check
pnpm --filter @lenta/feed-app run lint

# Run unit/component tests
pnpm --filter @lenta/feed-app run test

# Production builds
pnpm --filter @lenta/feed-app run build
pnpm --filter @lenta/feed-app run build:public
pnpm --filter @lenta/feed-app run build:watchers
```

### Available Scripts

| Script | Description |
| :--- | :--- |
| `dev` | Starts Vite dev server on port `5180` |
| `dev:public` | Starts Vite dev server in `public` mode on port `5181` |
| `dev:watchers` | Starts Vite dev server in `watchers` mode on port `5182` |
| `build` | Runs TypeScript build (`tsc -b`) and bundles to `dist/` |
| `build:public` | Builds `public` mode bundle to `dist-public/` |
| `build:watchers` | Builds `watchers` mode bundle to `dist-watchers/` |
| `preview` | Serves `dist/` locally on port `5175` |
| `lint` | Runs `tsc --noEmit` type checking |
| `test` | Runs the Vitest test suite (`vitest run`) |

---

## Project Structure

- `src/App.tsx` — Root router dispatching between the standard feed (`FeedStandardView`), Lemon-Bus moderation (`FeedBusView`), and Watchers (`FeedWatchersView`).
- `src/views/FeedStandardView.tsx` — Primary feed workspace orchestrator (toolbar, filters, stream, desktop rail, modals, and live events).
- `src/adapters/feeds/` — Pluggable feed adapters (`seasons`, `spark`, `classic`, `telegram`, `dev`, `privateFeeds`, `allStreams`, etc.).
- `src/components/` — Feed UI components (`FeedToolbar`, `FeedStreamView`, `FeedPostCard`, `FeedDetailModal`, `FeedDesktopRail`, `LemonSeasonsModal`, note editors, cover studio, timeline actor selector, and workspace/pinning docks).
- `src/feed-bus/` — Moderation workspace (`FeedBusView`, SSE live feed hooks, batch controls, edit/reject modals).
- `src/core/` — Reusable core feed primitives (`CoreFeedStream`, `CoreFeedCard`, `CoreChipBar`, live stream hooks).
- `src/api/` & `src/hooks/` — Typed API clients, TanStack Query hooks, filtering pipelines, live event subscriptions, and mode/auth synchronization.
- `src/context/` — Workspace and pin actions context (`WorkspaceContext`).
- `src/platform/` & `src/utils/` — Backend discovery, Tauri/native runtime helpers, routing, periods, and stream hierarchy utilities.

---

## Tech Stack

- **Framework**: React 18, TypeScript, Vite
- **State & Data**: TanStack React Query, Axios, SSE live events
- **Styling & UI**: Tailwind CSS, Lucide Icons, `@dnd-kit`, `react-markdown` + `remark-gfm`
- **Testing**: Vitest, React Testing Library, MSW

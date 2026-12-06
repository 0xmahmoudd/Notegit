# Notes — Bilingual Markdown Notes App

A multi-user Markdown notes web app built with **React + Vite** and **Supabase (Auth + Postgres RLS)**, designed for writing mixed Arabic and English notes with per-note direction control, independent auto-save, and explicit version snapshots (commits).

## Features

- **Live Markdown + GFM preview**: Split, Edit-only, and Preview-only modes (plus tab switching on mobile), supporting tables, task lists, strikethrough, and autolinks without executing raw HTML.
- **Forced text direction (`Auto` / `RTL` / `LTR`)**:
  - **RTL**: Forces `dir="rtl"` across every text block in both the CodeMirror editor and Markdown preview (including lines starting with English words), with right-aligned bullets, numbers, task checkboxes, and blockquote borders.
  - **LTR**: Forces `dir="ltr"` across all text blocks.
  - **Auto**: Resolves direction per paragraph/line from the first strong character (`dir="auto"` in preview; `EditorView.perLineTextDirection` + per-line attributes in CodeMirror).
  - **Code stays LTR**: Fenced code blocks (` ``` `) and inline code are always `dir="ltr"` and left-aligned in both the preview and the editor (detected via Lezer's Markdown syntax tree).
- **Independent auto-save**: Debounced (~1s) updates to `notes` with status indicator (`Saving…`, `Saved`, `Error – retrying`), exponential-backoff retries, `localStorage` draft backup while unsaved, and `visibilitychange` / `beforeunload` flushing. Auto-save never creates commits.
- **Version commits & history**: Explicit **Commit** action saves full immutable snapshots to `note_commits` with optional messages, a **History** panel with read-only preview, line-level diff (`diff`) against the current note, safe **Restore** (offering to commit uncommitted edits first), and single-commit deletion.
- **VS Code Dark Modern 2026 highlighting**: Lazy-loaded Shiki highlighter (`shiki/core` + JS regex engine) loading only needed languages (`js`, `ts`, `jsx`, `tsx`, `json`, `bash`, `python`, `go`, `csharp`, `sql`, `html`, `css`, `yaml`, `markdown`, `docker`) with plain-text fallback for unknown languages.
- **Themes, accents, and self-hosted fonts**: Four themes (`Antigravity Dark` default, `Dark Modern 2026`, `Midnight`, `Light`), 6 accent colors, independent Reading/UI (`Newsreader`, `Source Serif 4`, `Inter`), Arabic fallback (`IBM Plex Sans Arabic`, `Noto Naskh Arabic`, `Cairo`), and Code (`JetBrains Mono`, `Fira Code`) fonts bundled via `@fontsource`, persisted per user and applied before first paint.
- **Keyboard shortcuts**:
  - `Ctrl/Cmd + S` — Force save now
  - `Ctrl/Cmd + Enter` — Open Commit dialog
  - `Ctrl/Cmd + Shift + D` — Cycle text direction (`Auto` → `RTL` → `LTR`)

---

## Setup Steps

### 1. Create a Supabase project
1. Go to [supabase.com](https://supabase.com) and create a new project.
2. In your project dashboard, open **Project Settings → API** and copy:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **anon / public key** (`VITE_SUPABASE_ANON_KEY`)

> **Security note:** Only ever use the `anon` public key in the frontend. Never put `service_role` in `.env` or frontend code.

### 2. Run the database schema
1. Open the **SQL Editor** in your Supabase dashboard.
2. Paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
3. If you are upgrading an earlier database, also run [`supabase/migrations/002_add_categories.sql`](supabase/migrations/002_add_categories.sql) (for note categories) and [`supabase/migrations/003_note_images_storage.sql`](supabase/migrations/003_note_images_storage.sql) (for the `note-images` Storage bucket and its RLS policies; for a fresh project, run `003_note_images_storage.sql` as well to enable image uploads).
4. Verify in **Table Editor** / **Authentication → Policies** that both `notes` and `note_commits` have **Row Level Security (RLS) enabled** with the `"own notes"` and `"own commits"` policies active, and that the `notes_set_updated_at` trigger is created.

### 3. Configure environment variables
```bash
cp .env.example .env
```
Fill in `.env`:
```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 4. Configure Auth providers
In **Authentication → Providers** in Supabase:
- **Email**: Enabled by default (supports email + password sign-up/sign-in and magic link `signInWithOtp`). For local testing without an SMTP server, you can optionally disable *"Confirm email"* under **Authentication → Providers → Email**.
- **Google (optional)**: Enable Google OAuth and add `http://localhost:5173` (and your production URL) under **Authentication → URL Configuration → Redirect URLs**. If Google OAuth is not enabled on your project, the login page automatically hides the Google button.

### 5. Install and run
```bash
npm install
npm run dev
```
Open the URL printed by Vite (typically `http://localhost:5173`).

Other useful scripts:
- `npm run build` — Production build to `dist/`
- `npm run lint` — Run ESLint
- `npm run format` — Format source files with Prettier

---

## Architecture

### Why there is no custom backend server
The React SPA communicates directly with Supabase's managed **PostgREST** API and **GoTrue Auth** via `@supabase/supabase-js`. Because authentication tokens are sent as `Authorization: Bearer <jwt>` on every query, Postgres evaluates permissions directly on the database connection—eliminating the need for a custom API proxy.

### How Postgres RLS isolates users
Both `notes` and `note_commits` have `user_id uuid not null references auth.users(id) on delete cascade default auth.uid()` and **Row Level Security enabled**:
- Policy `"own notes"` and `"own commits"` restrict `SELECT`, `INSERT`, `UPDATE`, and `DELETE` for `authenticated` users using `using (user_id = (select auth.uid()))` and `with check (user_id = (select auth.uid()))`.
- Even if someone calls the REST API manually without frontend filters, Postgres refuses to read or mutate another user's rows.

### How auto-save differs from commits
- **Auto-save (`notes` table)**: `useAutosave` writes a synchronous backup to `localStorage` (`notes_draft_v1:<noteId>`) on each edit and debounces ~1000ms before calling `updateNote`. It updates the mutable current working state (`title`, `content`, `direction`) and retries automatically on transient/offline errors. It never writes to `note_commits`.
- **Commits (`note_commits` table)**: Triggered only when the user explicitly clicks **Commit** (or presses `Ctrl/Cmd+Enter`). It flushes any pending auto-save first, rejects duplicate snapshots identical to the latest commit, and inserts an immutable snapshot row into `note_commits`. Restoring a commit copies the snapshot content back into `notes` without deleting or rewriting commit history.

---

## Notable Dependencies & Attributions

- `codemirror`, `@codemirror/view`, `@codemirror/state`, `@codemirror/lang-markdown`, `@codemirror/language`, `@codemirror/commands`, `@lezer/highlight` — Direct CodeMirror 6 integration for Markdown editing, `EditorView.perLineTextDirection`, and syntax-tree detection of `FencedCode` / `InlineCode` ranges.
- `react-markdown`, `remark-gfm` — Safe Markdown + GFM rendering (raw HTML execution is disabled).
- `shiki` (`shiki/core` + `shiki/engine/javascript` + per-language dynamic imports) — Lightweight, lazy syntax highlighting without shipping unused grammars or WASM upfront.
- `diff` — Line-level diffing (`diffLines`) for comparing commits against current note content.
- `@fontsource-variable/*` and `@fontsource/*` — Self-hosted fonts (`Inter`, `Newsreader`, `Source Serif 4`, `IBM Plex Sans Arabic`, `Noto Naskh Arabic`, `Cairo`, `JetBrains Mono`, `Fira Code`) so no runtime Google Fonts requests are required.

### Code Theme Attribution (`Dark Modern 2026`)
- Source: [Dark Modern 2026](https://marketplace.visualstudio.com/items?itemName=IcaroGabryel.dark-modern-2026) ([GitHub](https://github.com/icarogabryel/dark-modern-2026)) by **Ícaro Gabryel**.
- License: **MIT License** (`Copyright 2026 Ícaro Gabryel de Araújo Silva`).
- `src/themes/dark-modern-2026.json` was constructed directly from the extension's `themes/dark-modern-2026.json` by resolving its VS Code `include` chain (`internal/dark_modern.json` → `dark_plus.json` → `dark_vs.json`) into a standalone Shiki-compatible VS Code theme JSON. To swap in a newer version, flatten the updated theme's `include` chain and replace `src/themes/dark-modern-2026.json`.

---

## Known Limitations

- **Client-side search**: Sidebar search filters the authenticated user's loaded notes in memory rather than executing full-text Postgres queries.
- **Line-level diffs**: Version diffs compare lines (`diffLines`) rather than intra-line word/character tokens.
- **Single-browser offline drafts**: Unsynced `localStorage` drafts protect against tab closes or temporary offline periods in the same browser, not across different devices before syncing.
- **Per-browser settings**: Theme, accent, font, and default preferences are stored per user in `localStorage` rather than synced via a Supabase user-preferences table in v1.

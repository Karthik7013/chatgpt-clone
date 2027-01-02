# Chat app — Next.js + AI SDK

A multi-chat interface with streaming responses, tool calling, file attachments and
MongoDB persistence.

- **Next.js 16** (App Router, React 19)
- **Vercel AI SDK** (`ai` + `@ai-sdk/react`) for streaming and tool calls
- **MongoDB** for chats and messages
- **shadcn/ui** + Tailwind v4 for chrome
- **AI Elements**-style components in `components/ai-elements/`, hand-written to match the
  [ai-elements](https://github.com/vercel/ai-elements) API

## Setup

```bash
npm install
cp .env.example .env.local
# fill in at least one provider key and MONGODB_URI
npm run dev
```

Open http://localhost:3000.

You need at least one provider key (OpenRouter, Kilo Gateway or NVIDIA NIM — see
`.env.example`) and a MongoDB connection string. Without a key the app still loads and
the model list is empty; without MongoDB, chats cannot be saved.

For attachment reading, set `UPLOAD_PUBLIC_URL` to the HTTPS public base URL returned
by the upload worker if it differs from `R2_PUBLIC_URL`. The reader only downloads
files from the upload worker or these explicitly configured public storage URLs.

Requires Node 22 or newer (`ai@7` declares `>=22`).

## How a message flows

```
browser                     server
   |                          |
   |-- POST /api/chat -------->|
   |                          | readChatRequest      validate the body
   |                          | createAttachmentContext  replace URLs with IDs
   |                          | loadTools            build request tools
   |                          | streamText            run the model
   |<-- read-file tool calls --|  fetch text or extract binary on demand
   |<-- UI message stream -----|
   | render parts as they arrive
```

`app/api/chat/route.ts` is deliberately short and reads top to bottom. Each step above
is its own module under `lib/`.

Attachments are not parsed before the model runs. The model receives an attachment
ID and filename, then calls `read-file` for bounded 6,000-character chunks. Text
files are fetched directly; binary formats use the existing server-side sandbox
extractor. PDF pages, spreadsheet worksheets, and presentation slides stay
separate when available; other formats are returned as text chunks. File URLs
stay server-side and are resolved only from the current chat request.

## Layout

| Path | What lives there |
|---|---|
| `app/api/chat/route.ts` | The chat endpoint. Orchestration only. |
| `app/api/chats/**` | CRUD for chats and their messages. |
| `lib/providers/` | Provider configs and the model factory. |
| `lib/tools/tool-registry.ts` | Tool metadata, implementations, and loading. Server-only. |
| `lib/tools/read-file.ts` | Request-scoped attachment lookup and paginated file reads. Server-only. |
| `lib/server/chat-repository.ts` | Server-only MongoDB persistence for chats. |
| `lib/chat-store.ts` | Client-side calls to the chats API. |
| `lib/mongodb.ts` | Connection and collection helpers. |
| `lib/api-response.ts` | Shared `{ error }` response helpers for API routes. |
| `components/chat/` | The chat screen, split by responsibility. |
| `components/tool-cards/` | One card per tool, plus the lookup registry. |
| `components/ai-elements/` | Vendored-style UI primitives. Do not edit casually. |

`components/chat/` in detail:

| File | Responsibility |
|---|---|
| `app.tsx` | Layout: which screen to show, and wiring. |
| `use-chats.ts` | Chat-list state: bootstrap, history navigation, actions. |
| `use-chat-actions.ts` | Open, create, rename, delete, name-from-first-message. |
| `chat-header.tsx` | Title bar and its rename draft. |
| `sidebar.tsx` | The chat list. |
| `window.tsx` | The live conversation. |
| `message-bubble.tsx` | One message: layout plus its copy button. |
| `message-parts.tsx` | Per-part dispatch, attachments, source chips. |
| `tool-part.tsx` | Tool result: rich card or generic fallback. |
| `error-banner.tsx` | Shared danger banner. |
| `chat-composer.tsx` | The input box and toolbar. |
| `use-attachment-upload.ts` | Uploading and the pending file list. |
| `use-persisted-messages.ts` | Loading and debounced saving. |

## Tools

A tool is added in the registry and optionally gets a UI card.

1. **Implement and register it** — add the `tool({...})` to the server-side
   registry in `lib/tools/tool-registry.ts`. Request-scoped tools such as
   `read-file` are built when tools are loaded.
2. **Optionally give it a card** — add `components/tool-cards/<name>-card.tsx`
   and register it for the chat tool renderer.

A tool with no card still works: the UI falls back to a generic collapsible block that
shows its input and output.

Web search is also gated at request time by the toggle in the composer, which sends
`webSearchEnabled` in the request body. The toggle gates both `web-search` and
`web-fetch`.

`lib/tools/tool-registry.ts` is server-only: it imports `ai` and `zod`, so never
import it from client components. Client tool cards key off the tool `name`
independently.

## Adding a model provider

Providers live in `lib/providers/`. `provider-config.ts` holds the id, label and env var for each;
`factory.ts` turns an id like `kilo:kilo-auto/free` into a model. The model picker in the
composer reads from `/api/models`, which lists whatever the configured providers expose.

## Verifying a change

```bash
npx tsc --noEmit   # types
npm run lint       # eslint
npm run build      # production build
```

There is no test runner yet. When adding one, Vitest is the intended choice, and these
functions are pure and worth covering first, roughly in this order:

1. `baseToolName` and `partToolName` in `lib/tool-names.ts`
2. `friendlyError` in `lib/errors.ts`
3. `titleFromMessage` in `lib/chat-store.ts`
4. model id parsing in `lib/providers/factory.ts`
5. `extractTextFromHtml` in `lib/tools/html-to-text.ts`
6. a test that `TOOLS` in `lib/tools/tool-registry.ts` has no duplicate names

## Notes

- `components/ai-elements/` is written to match the upstream ai-elements API so that
  running `npx ai-elements@latest add` later can replace it. Treat it as vendored.
- Two ESLint rules are disabled for `components/ui/**` and `components/ai-elements/**`
  only. The rest of the codebase is expected to lint clean.
- There is no MCP integration.

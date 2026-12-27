# BYOK Provider Integration Plan

## Goal
Convert the app from operator-env-configured providers to a BYOK model: users enter their own OpenAI-compatible provider (base URL + API key + model) in the UI; keys live in the browser and are sent per request, never persisted server-side. After migration, remove env secrets.

## User flow (agreed)
1. Model selector empty on first load; submit disabled until a model is selected.
2. User opens Settings → "AI Providers", adds provider (preset or custom) with name/title, base URL, API key, model id.
3. "Test connection" button validates key/baseURL/model (server-side probe).
4. Save → provider appears in model selector.
5. Select model, type prompt, submit.

## Scope decision
Only AI provider keys/baseURLs/model ids move to client BYOK (localStorage). Infrastructure secrets (MongoDB, R2, Vercel sandbox, tokens) remain server-side env vars. Moving infra to client is unsafe and would break persistence.
- Add settings UI for managing user providers/keys.
- Thread user provider config through chat request to server model factory.
- Keep env-based providers working as defaults/fallbacks.

## Affected boundaries
- `lib/providers/provider-config.ts` — add `UserProviderConfig` type; generalize factory to accept config.
- `lib/providers/factory.ts` — `createModel(identifier, overrides?)` accepting `{ baseURL, apiKey, headers }`.
- `app/api/models/route.ts` — merge built-in configured providers with client-supplied ones (client filters).
- `app/api/chat/route.ts` — read provider config from request body/header, pass to factory.
- `app/api/providers/test/route.ts` — probe endpoint for connection test.
- Migration: remove env keys from `.env.example` and provider-config after BYOK ships.
- Composer disabled when no model selected; tooltip directs to settings.
- `components/model-selector.tsx` — empty state when no providers.
- New: `lib/providers/user-providers.ts` (client helpers) + `lib/providers/byok.ts` (validation).

## Data flow
1. User adds provider in settings → stored in localStorage (`byok:providers`).
2. `useProviders` merges server presets + local user providers.
3. Model selector shows all; selection id `user:<uuid>:<modelId>` or preset `provider:model`.
4. On send, client attaches `X-Provider-Config` (base64 JSON) or body field; server factory uses it.
5. Server never stores key; only uses for request.

## Failure modes
- Missing/invalid key → 400 with clear message.
- SSRF: validate baseURL is http(s) and not localhost in prod? Allow localhost for dev.
- Key leakage: never log; redact in errors.

## Validation
- `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- Manual: add OpenAI key, chat streams.

## Open questions
- Model list for user providers: require manual model id entry vs fetch `/models`. Plan: manual entry + optional "fetch models" button.
- Encryption of localStorage keys: out of scope (browser storage); document risk.

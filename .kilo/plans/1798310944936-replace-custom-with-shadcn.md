# Replace Custom Components with shadcn

## Goal
Audit custom-built components in `components/` (excluding `components/ui` and `components/ai-elements` where applicable) and identify candidates replaceable by existing shadcn/ui primitives already installed under `components/ui`.

## Installed shadcn primitives
- button, badge, dialog, sheet, popover, dropdown-menu, command, hover-card, tooltip, scroll-area, sidebar, collapsible, theme-toggle

## Custom components likely replaceable
- `components/model-selector.tsx` -> shadcn `command` + `popover` (combobox pattern)
- `components/chat/sidebar.tsx` -> shadcn `sidebar`
- `components/chat/chat-header.tsx` actions -> shadcn `dropdown-menu` / `button`
- `components/chat/error-banner.tsx` -> shadcn `alert` (not installed; would need add)
- `components/chat/chat-composer.tsx` toolbar buttons -> shadcn `button`, `tooltip`
- `components/tool-cards/*` cards -> shadcn `card` (not installed)
- `components/ai-elements/empty-home.tsx` empty state -> shadcn `empty` (not installed)
- `components/ai-elements/loader.tsx`, `shimmer.tsx` -> shadcn `skeleton`/`spinner` (not installed)

## Not replaceable directly
- `components/ai-elements/message.tsx`, `conversation.tsx`, `prompt-input.tsx`, `response.tsx`, `reasoning.tsx`, `sources.tsx`, `tool.tsx` are AI-specific; keep custom but can adopt shadcn primitives internally.
- `components/chat/message-bubble.tsx`, `message-parts.tsx` keep custom.

## Action plan
1. Confirm usage of each candidate via grep.
2. Add missing shadcn components (`alert`, `card`, `skeleton`, `spinner`, `empty`, `input`, `textarea`) with `npx shadcn add`.
3. Refactor candidates one at a time, preserving behavior and tests.
4. Run lint/typecheck.

## Validation
- `npm run lint`, `npm run typecheck`, `npm test`.

# Project memory

## Product intent & audience

- English learning platform branded "Ms. Hung's English Class."
- Audience: students learning English plus a teacher role (Ms. Hung).
- Core features: Gemini AI feedback (speaking/writing analysis, rubric grading), custom auth, JSON-file database.

## Brand personality & voice

- Personal, educator-centric brand centered on a named teacher ("Ms. Hung").
- No content/copy changes were requested or made.

## Visual design & UX direction

- Existing design is to be preserved as-is — no redesign, no rebuild, no component replacement.
- No specific visual tokens, themes, or UI patterns were inferred this turn.

## Decisions, constraints & rationale

- Stack: Express backend + React/Vite frontend; custom JWT auth; JSON-file database (no Supabase); Gemini AI integration.
- Server listens on port 3000.
- Dependency install requires `npm install --legacy-peer-deps` due to peer conflict between `vite@8` and `esbuild`. Project ships a `bun.lock`, but bun is unavailable in this environment, so npm with legacy-peer-deps is used.
- `.env` was created from `.env.example` with three variables.
- `npm run build` and `tsc --noEmit` both pass cleanly; server boots and listens successfully.
- Hard constraints from user: preserve all existing design, functionality, auth, database, and Gemini integrations; do not replace existing services; fix only run-blocking errors; avoid unnecessary changes.

## Open questions & assumptions

- `GEMINI_API_KEY` is currently empty — AI feedback features will fail with a clear error until a real key is added. Non-AI features work without it.
- `APP_URL` is optional with working defaults for local development.
- `TEACHER_ADMIN_PASSCODE` is optional; when empty, the teacher account is claimed via a first-run password form on the sign-in screen.
- No real Gemini key has been provided yet, so AI integration paths remain unverified end-to-end.
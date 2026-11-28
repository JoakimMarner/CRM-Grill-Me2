# 01: Walking skeleton: sign in to a Workspace

**What to build:** A demo presenter starts the app with one command, picks a seeded User from a login dropdown, and lands in that User's Workspace, with a header showing who they are and which Workspace they're in. This ticket lays every layer the later tickets build on: the monorepo, the shared domain package, the repository with its two implementations, the Effect HttpApi with the acting-User header, the generated OpenAPI client, the seed and reset command, and the three test suites (API in-process, repository contract, Playwright). See `.scratch/crm-mvp/spec.md`, ADR 0001 and ADR 0002.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] pnpm-workspaces monorepo with web app, API, shared domain package and e2e package; `effect`, `@effect/platform-node` and `@effect/vitest` pinned to the same exact 4.1.7 version
- [ ] Shared domain package holds Effect Schemas for Workspace and User; the web app imports only types from it, and its production bundle contains no Effect code
- [ ] Repository interface scoped by `workspaceId`, with in-memory and JSON-file implementations; the JSON-file store writes via temp file + rename and reloads on startup
- [ ] Repository contract suite runs against both implementations, covering scoping, persistence to disk, reload after restart, and the atomic write
- [ ] API built with Effect HttpApi on the Effect Node adapter; the acting User comes from a request header; missing or unknown User → 401
- [ ] Public endpoint lists all seeded Users with their Workspace; "me" endpoint returns the current User (with Admin flag) and Workspace (name, currency)
- [ ] API serves its OpenAPI spec; the web app's client types are generated from it with `openapi-typescript` and calls go through `openapi-fetch` wrapped in TanStack Query
- [ ] Seed contains two Workspaces in different currencies, each with one Admin and two Users; a reset command writes the seed to the data file
- [ ] One command starts API and web app locally
- [ ] Web app (React + Vite + Tailwind + shadcn/ui) shows a login dropdown, then a header with User and Workspace name, and can sign out
- [ ] In-process API test harness: builds the API on the in-memory repository as a web handler, acts as a chosen seeded User, with a fixed test clock; first tests cover the Users list, "me", and 401
- [ ] Playwright suite runs each run against a fresh temporary copy of the seed data file; first test signs in and sees the right Workspace name

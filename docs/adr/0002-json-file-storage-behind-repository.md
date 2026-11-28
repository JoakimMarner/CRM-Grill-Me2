# JSON file storage behind a repository interface, Supabase later

This is a demo MVP, so the API keeps all data in memory and persists it to a single `data.json` file (written to a temp file then renamed, so a crash mid-write can't corrupt it) instead of running a database. All data access goes through a typed repository interface so the file store can be swapped for Supabase (Postgres, Row Level Security, Auth) when real multi-tenancy and logins are needed. Every record carries a `workspaceId` and every repository call is scoped by it, so the swap can map Workspace isolation directly onto RLS policies.

## Consequences

- Single process only: two API instances would overwrite each other's file.
- Whole-file rewrites on every change; fine at demo scale, not beyond.

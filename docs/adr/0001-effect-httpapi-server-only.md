# Effect on the server only, with HttpApi instead of Express/Hono

The brief suggested Express or Hono. We instead build the API with Effect 4.x HttpApi on `@effect/platform-node` and use Effect Schema (not Zod) for validation, because declaring each endpoint once against the domain Schemas gives request validation and an OpenAPI spec for free. Effect stays out of the React app at runtime: the web app `import type`s Schema-derived types from `packages/domain`, plus a few small runtime helpers (access rules, Overdue, currencies) on subpaths that never import Effect. Effect's HTTP modules are tagged `@stability unstable`, so `effect` and `@effect/platform-node` are pinned to an exact version (e.g. `4.1.7`) rather than a `^4` range, and upgrades are deliberate.

## Considered Options

- **Hono + Effect services in handlers**: stable router, but hand-wired Schema validation and no generated OpenAPI spec.
- **Hono hosting HttpApi via `HttpRouter.toWebHandler`**: two frameworks for no gain.
- **Express**: no official Effect adapter.

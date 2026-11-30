// The whole API as one Layer: routes, handlers and middleware, plus the
// OpenAPI spec. It still requires a Repository, provided at the edge
// (JSON file in main.ts, in-memory in tests).
import { Layer } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { ActingUserLive } from "./ActingUserLive.ts"
import { Api, SavesData } from "./Api.ts"
import { CompaniesHandlers } from "./handlers/CompaniesHandlers.ts"
import { ContactRoleSettingsHandlers } from "./handlers/ContactRoleSettingsHandlers.ts"
import { ContactRolesHandlers } from "./handlers/ContactRolesHandlers.ts"
import { ContactsHandlers } from "./handlers/ContactsHandlers.ts"
import { NotesHandlers } from "./handlers/NotesHandlers.ts"
import { OpportunitiesHandlers } from "./handlers/OpportunitiesHandlers.ts"
import { OpportunityContactsHandlers } from "./handlers/OpportunityContactsHandlers.ts"
import { PublicHandlers } from "./handlers/PublicHandlers.ts"
import { SessionHandlers } from "./handlers/SessionHandlers.ts"
import { StagesHandlers } from "./handlers/StagesHandlers.ts"
import { StageHistoryHandlers } from "./handlers/StageHistoryHandlers.ts"
import { ForecastHandlers } from "./handlers/ForecastHandlers.ts"
import { PipelineSettingsHandlers } from "./handlers/PipelineSettingsHandlers.ts"
import { WorkspaceSettingsHandlers } from "./handlers/WorkspaceSettingsHandlers.ts"

export const ApiLive = HttpApiBuilder.layer(Api, { openapiPath: "/api/openapi.json" }).pipe(
  Layer.provide(StageHistoryHandlers),
  Layer.provide(ForecastHandlers),
  Layer.provide([WorkspaceSettingsHandlers, PipelineSettingsHandlers]),
  Layer.provide([PublicHandlers, SessionHandlers, CompaniesHandlers, ContactsHandlers, StagesHandlers, OpportunitiesHandlers, NotesHandlers]),
  Layer.provide([ContactRolesHandlers, ContactRoleSettingsHandlers, OpportunityContactsHandlers]),
  Layer.provide(ActingUserLive),
  // Declares StorageWriteFailed only; the Repository's typed failure passes straight through.
  Layer.provide(Layer.succeed(SavesData, (httpEffect) => httpEffect))
)

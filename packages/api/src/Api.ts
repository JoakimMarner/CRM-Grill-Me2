// The HTTP contract: every endpoint declared once against the domain Schemas.
// It drives request validation, the handlers' types and the OpenAPI spec.
import {
  Company,
  CompanyHasDependants,
  CompanyId,
  CompanyInput,
  Contact,
  ContactId,
  ContactInput,
  ContactAlreadyLinked,
  ContactNotAtCompany,
  ContactRole,
  ContactRoleActivation,
  ContactRoleId,
  ContactRoleInactive,
  ContactRoleInput,
  ContactRoleNameTaken,
  StakeholderNotDeactivatable,
  Forbidden,
  LinkContact,
  NewOpportunity,
  Note,
  NoteInput,
  NotFound,
  Opportunity,
  OpportunityContact,
  OpportunityId,
  OpportunityInput,
  SetContactRole,
  Stage,
  StageChange,
  StageHistoryEntry,
  StorageWriteFailed,
  Unauthorized,
  User,
  UserWithWorkspace,
  ForecastRow,
  UserId,
  ClosedDateWithOpenStage,
  ClosedStageNotRemovable,
  ClosedStageProbabilityFixed,
  LastOpenStage,
  StageId,
  StageInput,
  StageNameTaken,
  StageOrder,
  StageOrderMismatch,
  TargetStageRequired,
  Workspace,
  WorkspaceInput
} from "@crm/domain"
import { Context, Schema } from "effect"
import {
  HttpApi,
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiMiddleware,
  HttpApiSchema,
  HttpApiSecurity,
  OpenApi
} from "effect/http-api"

/** Header carrying the acting User's id (demo login; Supabase Auth later). */
export const ACTING_USER_HEADER = "x-user-id"

/** The User the current request acts as. Provided by the ActingUser middleware. */
export class CurrentUser extends Context.Service<CurrentUser, User>()("crm/CurrentUser") {}

/** Resolves the acting-User header to a seeded User; missing or unknown -> 401. */
export class ActingUser extends HttpApiMiddleware.Service<ActingUser, { provides: CurrentUser; requires: never }>()(
  "crm/ActingUser",
  {
    security: { actingUser: HttpApiSecurity.apiKey({ key: ACTING_USER_HEADER, in: "header" }) },
    error: Unauthorized
  }
) {}

/**
 * Marks a group whose endpoints change stored data: they answer 500
 * `StorageWriteFailed` when a change can't be saved (nothing is changed then).
 * The middleware itself does nothing; it only declares the error.
 */
export class SavesData extends HttpApiMiddleware.Service<SavesData>()("crm/SavesData", {
  error: StorageWriteFailed
}) {}

/** Endpoints that need no acting User. */
export class PublicGroup extends HttpApiGroup.make("public").add(
  HttpApiEndpoint.get("listUsers", "/users", { success: Schema.Array(UserWithWorkspace) })
) {}

/** The signed-in User's own session. */
export class SessionGroup extends HttpApiGroup.make("session")
  .add(HttpApiEndpoint.get("me", "/me", { success: UserWithWorkspace }))
  .middleware(ActingUser)
{}

/** The Companies of the acting User's Workspace; any other Workspace's id is a 404. */
export class CompaniesGroup extends HttpApiGroup.make("companies")
  .add(
    HttpApiEndpoint.get("list", "/companies", { success: Schema.Array(Company) }),
    HttpApiEndpoint.get("get", "/companies/:id", { params: { id: CompanyId }, success: Company, error: NotFound }),
    HttpApiEndpoint.post("create", "/companies", {
      payload: CompanyInput,
      success: Company.pipe(HttpApiSchema.status(201))
    }),
    HttpApiEndpoint.put("update", "/companies/:id", {
      params: { id: CompanyId },
      payload: CompanyInput,
      success: Company,
      error: NotFound
    }),
    HttpApiEndpoint.delete("remove", "/companies/:id", {
      params: { id: CompanyId },
      success: HttpApiSchema.NoContent,
      error: [NotFound, Forbidden, CompanyHasDependants]
    })
  )
  .middleware(ActingUser)
  .middleware(SavesData)
{}

/**
 * The Contacts of the acting User's Workspace; any other Workspace's id is a 404.
 * A Contact's Company must be in the same Workspace, else 404 for that Company.
 */
export class ContactsGroup extends HttpApiGroup.make("contacts")
  .add(
    HttpApiEndpoint.get("list", "/contacts", { success: Schema.Array(Contact) }),
    HttpApiEndpoint.get("listForCompany", "/companies/:id/contacts", {
      params: { id: CompanyId },
      success: Schema.Array(Contact),
      error: NotFound
    }),
    HttpApiEndpoint.get("get", "/contacts/:id", { params: { id: ContactId }, success: Contact, error: NotFound }),
    HttpApiEndpoint.post("create", "/contacts", {
      payload: ContactInput,
      success: Contact.pipe(HttpApiSchema.status(201)),
      error: NotFound
    }),
    HttpApiEndpoint.put("update", "/contacts/:id", {
      params: { id: ContactId },
      payload: ContactInput,
      success: Contact,
      error: NotFound
    }),
    HttpApiEndpoint.delete("remove", "/contacts/:id", {
      params: { id: ContactId },
      success: HttpApiSchema.NoContent,
      error: [NotFound, Forbidden]
    })
  )
  .middleware(ActingUser)
  .middleware(SavesData)
{}

/** The acting User's Workspace's Pipeline. */
export class StagesGroup extends HttpApiGroup.make("stages")
  .add(HttpApiEndpoint.get("list", "/stages", { success: Schema.Array(Stage) }))
  .middleware(ActingUser)
{}

/**
 * The Opportunities of the acting User's Workspace. A Company, Owner or Stage
 * that isn't in the Workspace is a 404, like any other id.
 */
export class OpportunitiesGroup extends HttpApiGroup.make("opportunities")
  .add(
    HttpApiEndpoint.get("list", "/opportunities", { success: Schema.Array(Opportunity) }),
    HttpApiEndpoint.get("get", "/opportunities/:id", {
      params: { id: OpportunityId },
      success: Opportunity,
      error: NotFound
    }),
    HttpApiEndpoint.post("create", "/opportunities", {
      payload: NewOpportunity,
      success: Opportunity.pipe(HttpApiSchema.status(201)),
      error: NotFound
    }),
    HttpApiEndpoint.put("update", "/opportunities/:id", {
      params: { id: OpportunityId },
      payload: OpportunityInput,
      success: Opportunity,
      error: NotFound
    }),
    HttpApiEndpoint.delete("remove", "/opportunities/:id", {
      params: { id: OpportunityId },
      success: HttpApiSchema.NoContent,
      error: [NotFound, Forbidden]
    }),
    HttpApiEndpoint.put("changeStage", "/opportunities/:id/stage", {
      params: { id: OpportunityId },
      payload: StageChange,
      success: Opportunity,
      error: [NotFound, ClosedDateWithOpenStage]
    })
  )
  .middleware(ActingUser)
  .middleware(SavesData)
{}

/** An Opportunity's Stage History: read only, written by creation and Stage changes. */
export class StageHistoryGroup extends HttpApiGroup.make("stageHistory")
  .add(
    HttpApiEndpoint.get("listForOpportunity", "/opportunities/:id/history", {
      params: { id: OpportunityId },
      success: Schema.Array(StageHistoryEntry),
      error: NotFound
    })
  )
  .middleware(ActingUser)
{}

/** The acting User's Workspace's Contact Role list. */
export class ContactRolesGroup extends HttpApiGroup.make("contactRoles")
  .add(HttpApiEndpoint.get("list", "/contact-roles", { success: Schema.Array(ContactRole) }))
  .middleware(ActingUser)
{}

/**
 * Contacts linked to Opportunities, each with one Contact Role. A Contact can
 * only be linked to an Opportunity of its own Company, at most once.
 */
export class OpportunityContactsGroup extends HttpApiGroup.make("opportunityContacts")
  .add(
    HttpApiEndpoint.get("listForOpportunity", "/opportunities/:id/contacts", {
      params: { id: OpportunityId },
      success: Schema.Array(OpportunityContact),
      error: NotFound
    }),
    HttpApiEndpoint.post("link", "/opportunities/:id/contacts", {
      params: { id: OpportunityId },
      payload: LinkContact,
      success: OpportunityContact.pipe(HttpApiSchema.status(201)),
      error: [NotFound, ContactNotAtCompany, ContactAlreadyLinked, ContactRoleInactive]
    }),
    HttpApiEndpoint.put("setRole", "/opportunities/:id/contacts/:contactId", {
      params: { id: OpportunityId, contactId: ContactId },
      payload: SetContactRole,
      success: OpportunityContact,
      error: [NotFound, ContactRoleInactive]
    }),
    HttpApiEndpoint.delete("unlink", "/opportunities/:id/contacts/:contactId", {
      params: { id: OpportunityId, contactId: ContactId },
      success: HttpApiSchema.NoContent,
      error: NotFound
    }),
    HttpApiEndpoint.get("listForContact", "/contacts/:id/opportunities", {
      params: { id: ContactId },
      success: Schema.Array(OpportunityContact),
      error: NotFound
    })
  )
  .middleware(ActingUser)
  .middleware(SavesData)
{}

/**
 * The Notes on each Company, Contact and Opportunity: create and list only.
 * There are no update or delete endpoints; a Note goes only with its record.
 * A record that isn't in the acting User's Workspace is a 404 for that record.
 */
export class NotesGroup extends HttpApiGroup.make("notes")
  .add(
    HttpApiEndpoint.get("listForCompany", "/companies/:id/notes", {
      params: { id: CompanyId },
      success: Schema.Array(Note),
      error: NotFound
    }),
    HttpApiEndpoint.post("createForCompany", "/companies/:id/notes", {
      params: { id: CompanyId },
      payload: NoteInput,
      success: Note.pipe(HttpApiSchema.status(201)),
      error: NotFound
    }),
    HttpApiEndpoint.get("listForContact", "/contacts/:id/notes", {
      params: { id: ContactId },
      success: Schema.Array(Note),
      error: NotFound
    }),
    HttpApiEndpoint.post("createForContact", "/contacts/:id/notes", {
      params: { id: ContactId },
      payload: NoteInput,
      success: Note.pipe(HttpApiSchema.status(201)),
      error: NotFound
    }),
    HttpApiEndpoint.get("listForOpportunity", "/opportunities/:id/notes", {
      params: { id: OpportunityId },
      success: Schema.Array(Note),
      error: NotFound
    }),
    HttpApiEndpoint.post("createForOpportunity", "/opportunities/:id/notes", {
      params: { id: OpportunityId },
      payload: NoteInput,
      success: Note.pipe(HttpApiSchema.status(201)),
      error: NotFound
    })
  )
  .middleware(ActingUser)
  .middleware(SavesData)
{}

/**
 * The read-only forecast of the acting User's Workspace: the Overdue row, then
 * the Clock's current month and the next five. `ownerId` filters every column;
 * an unknown Owner, or one from another Workspace, is a 404.
 */
export class ForecastGroup extends HttpApiGroup.make("forecast")
  .add(
    HttpApiEndpoint.get("get", "/forecast", {
      query: { ownerId: Schema.optionalKey(UserId) },
      success: Schema.Array(ForecastRow),
      error: NotFound
    })
  )
  .middleware(ActingUser)
{}

/** The acting User's Workspace's name and currency: Admin only, else 403. */
export class WorkspaceSettingsGroup extends HttpApiGroup.make("workspaceSettings")
  .add(
    HttpApiEndpoint.put("update", "/workspace", {
      payload: WorkspaceInput,
      success: Workspace,
      error: Forbidden
    })
  )
  .middleware(ActingUser)
  .middleware(SavesData)
{}

/**
 * Pipeline configuration: Admin only, else 403 (checked before anything else).
 * Open Stages can be added, renamed, re-weighted, reordered and removed;
 * Closed Stages can only be renamed. Listing Stages is in the `stages` group.
 */
export class PipelineSettingsGroup extends HttpApiGroup.make("pipelineSettings")
  .add(
    HttpApiEndpoint.post("create", "/stages", {
      payload: StageInput,
      success: Stage.pipe(HttpApiSchema.status(201)),
      error: [Forbidden, StageNameTaken]
    }),
    HttpApiEndpoint.put("reorder", "/stages/order", {
      payload: StageOrder,
      success: Schema.Array(Stage),
      error: [Forbidden, StageOrderMismatch]
    }),
    HttpApiEndpoint.put("update", "/stages/:id", {
      params: { id: StageId },
      payload: StageInput,
      success: Stage,
      error: [Forbidden, NotFound, StageNameTaken, ClosedStageProbabilityFixed]
    }),
    /** An Open Stage that holds Opportunities needs `targetStageId`: they move there. */
    HttpApiEndpoint.delete("remove", "/stages/:id", {
      params: { id: StageId },
      query: { targetStageId: Schema.optionalKey(StageId) },
      success: HttpApiSchema.NoContent,
      error: [Forbidden, NotFound, ClosedStageNotRemovable, LastOpenStage, TargetStageRequired]
    })
  )
  .middleware(ActingUser)
  .middleware(SavesData)
{}

/**
 * Contact Role configuration: Admin only, else 403 (checked before anything else).
 * Roles are added, renamed, deactivated and reactivated, never deleted.
 * Listing stays `GET /contact-roles` in the `contactRoles` group.
 */
export class ContactRoleSettingsGroup extends HttpApiGroup.make("contactRoleSettings")
  .add(
    HttpApiEndpoint.post("create", "/contact-roles", {
      payload: ContactRoleInput,
      success: ContactRole.pipe(HttpApiSchema.status(201)),
      error: [Forbidden, ContactRoleNameTaken]
    }),
    HttpApiEndpoint.put("rename", "/contact-roles/:id", {
      params: { id: ContactRoleId },
      payload: ContactRoleInput,
      success: ContactRole,
      error: [Forbidden, NotFound, ContactRoleNameTaken]
    }),
    HttpApiEndpoint.put("setActive", "/contact-roles/:id/active", {
      params: { id: ContactRoleId },
      payload: ContactRoleActivation,
      success: ContactRole,
      error: [Forbidden, NotFound, StakeholderNotDeactivatable]
    })
  )
  .middleware(ActingUser)
  .middleware(SavesData)
{}

export class Api extends HttpApi.make("crm")
  .add(PublicGroup)
  .add(SessionGroup)
  .add(CompaniesGroup)
  .add(ContactsGroup)
  .add(StagesGroup)
  .add(OpportunitiesGroup)
  .add(ContactRolesGroup)
  .add(OpportunityContactsGroup)
  .add(StageHistoryGroup)
  .add(NotesGroup)
  .add(ForecastGroup)
  .add(WorkspaceSettingsGroup)
  .add(PipelineSettingsGroup)
  .add(ContactRoleSettingsGroup)
  .prefix("/api")
  .annotateMerge(OpenApi.annotations({ title: "CRM API", version: "0.0.1" }))
{}

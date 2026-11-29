// The Repository: the only way to read or write stored data (ADR 0002).
// Every operation on Workspace data takes a `workspaceId` and can never see
// outside that Workspace. The interface is the swap point for Supabase later.
import type {
  Company,
  CompanyDependants,
  CompanyId,
  CompanyInput,
  Contact,
  ContactId,
  ContactInput,
  ContactRole,
  ContactRoleId,
  CurrencyCode,
  Note,
  NoteParentType,
  Opportunity,
  OpportunityContact,
  OpportunityId,
  OpportunityInput,
  Stage,
  StageChange,
  StageHistoryEntry,
  User,
  UserId,
  UserWithWorkspace,
  Workspace,
  WorkspaceId,
  CalendarDate,
  StageId
} from "@crm/domain"
import type { StorageWriteFailed } from "@crm/domain"
import { Context, Effect, Layer, Option, Ref } from "effect"
import type { Dataset } from "./Dataset.ts"
import { stageHistoryEntry, withoutStageId } from "./stageHistory.ts"

/** A change to stored data. It fails, changing nothing, if the data can't be saved. */
export type Write<A> = Effect.Effect<A, StorageWriteFailed>

export interface WorkspaceChanges {
  readonly name?: string
  readonly currency?: CurrencyCode
}

/** Where a removed Stage's Opportunities go, and who moved them. */
export interface StageReassignment {
  readonly toStageId: StageId
  /** Used when the target is a Closed Stage. */
  readonly closedDate: CalendarDate
  readonly changedBy: UserId
}

export class Repository extends Context.Service<Repository, {
  // -- Sign-in directory: the only unscoped reads, needed before a Workspace is known --
  /** Every User with their Workspace, for the login dropdown. */
  readonly listUsersWithWorkspace: Effect.Effect<ReadonlyArray<UserWithWorkspace>>
  /** Looks up the acting User of a request. */
  readonly findUser: (userId: UserId) => Effect.Effect<Option.Option<User>>

  // -- Workspace-scoped --
  readonly getWorkspace: (workspaceId: WorkspaceId) => Effect.Effect<Option.Option<Workspace>>
  /** Returns the updated Workspace, or none if it doesn't exist. */
  readonly updateWorkspace: (
    workspaceId: WorkspaceId,
    changes: WorkspaceChanges,
    updatedAt: string
  ) => Write<Option.Option<Workspace>>
  readonly listUsers: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<User>>

  readonly listCompanies: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<Company>>
  readonly getCompany: (workspaceId: WorkspaceId, id: CompanyId) => Effect.Effect<Option.Option<Company>>
  /** Stores a new Company in its own `workspaceId`. */
  readonly insertCompany: (company: Company) => Write<void>
  /** Replaces the editable fields (an omitted one is cleared); none if not in this Workspace. */
  readonly updateCompany: (
    workspaceId: WorkspaceId,
    id: CompanyId,
    fields: CompanyInput,
    updatedAt: string
  ) => Write<Option.Option<Company>>
  /** Returns false if there was no such Company in this Workspace. */
  readonly deleteCompany: (workspaceId: WorkspaceId, id: CompanyId) => Write<boolean>
  /** How many records depend on this Company (all zero for an unknown one). */
  readonly countCompanyDependants: (workspaceId: WorkspaceId, id: CompanyId) => Effect.Effect<CompanyDependants>

  readonly listContacts: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<Contact>>
  readonly getContact: (workspaceId: WorkspaceId, id: ContactId) => Effect.Effect<Option.Option<Contact>>
  /** Stores a new Contact in its own `workspaceId`. */
  readonly insertContact: (contact: Contact) => Write<void>
  /** Replaces the editable fields (an omitted one is cleared); none if not in this Workspace. */
  readonly updateContact: (
    workspaceId: WorkspaceId,
    id: ContactId,
    fields: ContactInput,
    updatedAt: string
  ) => Write<Option.Option<Contact>>
  /** Returns false if there was no such Contact in this Workspace. */
  readonly deleteContact: (workspaceId: WorkspaceId, id: ContactId) => Write<boolean>

  /** The Workspace's Pipeline, ordered by position. */
  readonly listStages: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<Stage>>

  readonly listOpportunities: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<Opportunity>>
  readonly getOpportunity: (workspaceId: WorkspaceId, id: OpportunityId) => Effect.Effect<Option.Option<Opportunity>>
  /** Stores a new Opportunity in its own `workspaceId`. */
  readonly insertOpportunity: (opportunity: Opportunity) => Write<void>
  /** Replaces the editable fields, keeping the Stage; none if not in this Workspace. */
  readonly updateOpportunity: (
    workspaceId: WorkspaceId,
    id: OpportunityId,
    fields: OpportunityInput,
    updatedAt: string
  ) => Write<Option.Option<Opportunity>>
  /** Returns false if there was no such Opportunity in this Workspace. */
  readonly deleteOpportunity: (workspaceId: WorkspaceId, id: OpportunityId) => Write<boolean>
  /** Sets the Stage and Closed Date (an omitted Closed Date is cleared); none if not in this Workspace. */
  readonly setOpportunityStage: (
    workspaceId: WorkspaceId,
    id: OpportunityId,
    stage: StageChange,
    updatedAt: string
  ) => Write<Option.Option<Opportunity>>

  /** One Opportunity's Stage History, newest first. Entries are never updated; they go with their Opportunity. */
  readonly listStageHistory: (
    workspaceId: WorkspaceId,
    opportunityId: OpportunityId
  ) => Effect.Effect<ReadonlyArray<StageHistoryEntry>>
  /** Appends an entry in its own `workspaceId`. */
  readonly insertStageHistoryEntry: (entry: StageHistoryEntry) => Write<void>

  /** The Workspace's Contact Roles, in list order (Stakeholder first). */
  readonly listContactRoles: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<ContactRole>>
  /** Appends a Contact Role to the end of its own `workspaceId`'s list. */
  readonly insertContactRole: (contactRole: ContactRole) => Write<void>
  /** Renames and/or (de)activates a Contact Role; none if not in this Workspace. */
  readonly updateContactRole: (
    workspaceId: WorkspaceId,
    id: ContactRoleId,
    fields: { readonly name?: string; readonly active?: boolean },
    updatedAt: string
  ) => Write<Option.Option<ContactRole>>

  /** Every Contact link on the Workspace's Opportunities. */
  readonly listOpportunityContacts: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<OpportunityContact>>
  /** Stores a new link in its own `workspaceId`. */
  readonly insertOpportunityContact: (link: OpportunityContact) => Write<void>
  /** Gives a link another Contact Role; none if there is no such link in this Workspace. */
  readonly updateOpportunityContactRole: (
    workspaceId: WorkspaceId,
    opportunityId: OpportunityId,
    contactId: ContactId,
    contactRoleId: ContactRoleId,
    updatedAt: string
  ) => Write<Option.Option<OpportunityContact>>
  /** Returns false if there was no such link in this Workspace. */
  readonly deleteOpportunityContact: (
    workspaceId: WorkspaceId,
    opportunityId: OpportunityId,
    contactId: ContactId
  ) => Write<boolean>

  /** The Notes on one record, newest first. Deleting a record deletes its Notes. */
  readonly listNotes: (
    workspaceId: WorkspaceId,
    parentType: NoteParentType,
    parentId: string
  ) => Effect.Effect<ReadonlyArray<Note>>
  /** Stores a new Note in its own `workspaceId`. Notes are never updated or deleted on their own. */
  readonly insertNote: (note: Note) => Write<void>

  // -- Pipeline configuration. Positions are renumbered on every change, so
  //    Open Stages are 1..n in order and the Closed Stages always follow.
  //    `at` is the change's time: the `updatedAt` of every Stage it moves. --
  /** Adds an Open Stage after the existing Open Stages and returns it. */
  readonly addOpenStage: (
    workspaceId: WorkspaceId,
    stage: { readonly id: StageId; readonly name: string; readonly winProbability: number },
    at: string
  ) => Write<Stage>
  /** Sets a Stage's name and Win Probability; none if not in this Workspace. */
  readonly updateStage: (
    workspaceId: WorkspaceId,
    id: StageId,
    fields: { readonly name: string; readonly winProbability: number },
    at: string
  ) => Write<Option.Option<Stage>>
  /** Puts the Open Stages in this order (the caller passes each exactly once); returns the Pipeline. */
  readonly reorderOpenStages: (
    workspaceId: WorkspaceId,
    openStageIds: ReadonlyArray<StageId>,
    at: string
  ) => Write<ReadonlyArray<Stage>>
  /**
   * Removes a Stage in one write. Its Opportunities move to `reassignment.toStageId`
   * (Closed Date set to `closedDate` for a Closed target, cleared for an Open one),
   * each getting a Stage History entry by `changedBy` at `at`. Returns false if
   * there was no such Stage in this Workspace.
   */
  readonly removeStage: (
    workspaceId: WorkspaceId,
    id: StageId,
    at: string,
    reassignment?: StageReassignment
  ) => Write<boolean>
}>()("crm/Repository") {
  /** In-memory implementation (tests). */
  static readonly layerMemory = (initial: Dataset) =>
    Layer.effect(
      Repository,
      Effect.map(Ref.make(initial), (ref) => makeRepository({ read: Ref.get(ref), modify: (f) => Ref.modify(ref, f) }))
    )
}

/**
 * Where a Repository keeps its Dataset. Implementations differ only here:
 * in memory, or in memory plus a JSON file rewritten on every change.
 */
export interface DatasetStore {
  readonly read: Effect.Effect<Dataset>
  /**
   * Replaces the Dataset with the second element of `f`'s result and returns the first.
   * If saving fails, the Dataset stays as it was.
   */
  readonly modify: <A>(f: (data: Dataset) => readonly [A, Dataset]) => Write<A>
}

/** Builds the Repository's operations over any DatasetStore. */
export const makeRepository = (store: DatasetStore): Repository["Service"] => {
  const query = <A>(f: (data: Dataset) => A) => Effect.map(store.read, f)

  return Repository.of({
    listUsersWithWorkspace: query((data) =>
      data.users.flatMap((user) => {
        const workspace = data.workspaces.find((w) => w.id === user.workspaceId)
        return workspace ? [{ user, workspace }] : []
      })
    ),
    findUser: (userId) => query((data) => Option.fromNullishOr(data.users.find((u) => u.id === userId))),

    getWorkspace: (workspaceId) =>
      query((data) => Option.fromNullishOr(data.workspaces.find((w) => w.id === workspaceId))),
    updateWorkspace: (workspaceId, changes, updatedAt) =>
      store.modify((data) => {
        const current = data.workspaces.find((w) => w.id === workspaceId)
        if (current === undefined) return [Option.none(), data]
        const updated: Workspace = { ...current, ...changes, updatedAt }
        return [
          Option.some(updated),
          { ...data, workspaces: data.workspaces.map((w) => (w.id === workspaceId ? updated : w)) }
        ]
      }),
    listUsers: (workspaceId) => query((data) => data.users.filter((u) => u.workspaceId === workspaceId)),

    listCompanies: (workspaceId) => query((data) => data.companies.filter((c) => c.workspaceId === workspaceId)),
    getCompany: (workspaceId, id) => query((data) => Option.fromNullishOr(findCompany(data, workspaceId, id))),
    insertCompany: (company) => store.modify((data) => [undefined, { ...data, companies: [...data.companies, company] }]),
    updateCompany: (workspaceId, id, fields, updatedAt) =>
      store.modify((data) => {
        const current = findCompany(data, workspaceId, id)
        if (current === undefined) return [Option.none(), data]
        const { createdBy, createdAt } = current
        const updated: Company = { id, workspaceId, ...fields, createdBy, createdAt, updatedAt }
        return [Option.some(updated), { ...data, companies: data.companies.map((c) => (c === current ? updated : c)) }]
      }),
    deleteCompany: (workspaceId, id) =>
      store.modify((data) => {
        const current = findCompany(data, workspaceId, id)
        if (current === undefined) return [false, data]
        return [
          true,
          {
            ...data,
            companies: data.companies.filter((c) => c !== current),
            notes: withoutNotesOn(data, current, "company")
          }
        ]
      }),
    countCompanyDependants: (workspaceId, id) =>
      query((data) => ({
        contacts: data.contacts.filter((c) => c.workspaceId === workspaceId && c.companyId === id).length,
        opportunities: data.opportunities.filter((o) => o.workspaceId === workspaceId && o.companyId === id).length
      })),

    listContacts: (workspaceId) => query((data) => data.contacts.filter((c) => c.workspaceId === workspaceId)),
    getContact: (workspaceId, id) => query((data) => Option.fromNullishOr(findContact(data, workspaceId, id))),
    insertContact: (contact) => store.modify((data) => [undefined, { ...data, contacts: [...data.contacts, contact] }]),
    updateContact: (workspaceId, id, fields, updatedAt) =>
      store.modify((data) => {
        const current = findContact(data, workspaceId, id)
        if (current === undefined) return [Option.none(), data]
        const { createdBy, createdAt } = current
        const updated: Contact = { id, workspaceId, ...fields, createdBy, createdAt, updatedAt }
        return [
          Option.some(updated),
          withoutBrokenLinks({ ...data, contacts: data.contacts.map((c) => (c === current ? updated : c)) })
        ]
      }),
    deleteContact: (workspaceId, id) =>
      store.modify((data) => {
        const current = findContact(data, workspaceId, id)
        if (current === undefined) return [false, data]
        return [
          true,
          withoutBrokenLinks({
            ...data,
            contacts: data.contacts.filter((c) => c !== current),
            notes: withoutNotesOn(data, current, "contact")
          })
        ]
      }),

    listStages: (workspaceId) =>
      query((data) => data.stages.filter((s) => s.workspaceId === workspaceId).sort((a, b) => a.position - b.position)),

    listOpportunities: (workspaceId) =>
      query((data) => data.opportunities.filter((o) => o.workspaceId === workspaceId)),
    getOpportunity: (workspaceId, id) =>
      query((data) => Option.fromNullishOr(findOpportunity(data, workspaceId, id))),
    insertOpportunity: (opportunity) =>
      store.modify((data) => [undefined, { ...data, opportunities: [...data.opportunities, opportunity] }]),
    updateOpportunity: (workspaceId, id, fields, updatedAt) =>
      store.modify((data) => {
        const current = findOpportunity(data, workspaceId, id)
        if (current === undefined) return [Option.none(), data]
        // Keeps the Stage, Closed Date and Creator: every other field comes from `fields`.
        const updated: Opportunity = { ...current, ...fields, updatedAt }
        return [
          Option.some(updated),
          withoutBrokenLinks({ ...data, opportunities: data.opportunities.map((o) => (o === current ? updated : o)) })
        ]
      }),
    deleteOpportunity: (workspaceId, id) =>
      store.modify((data) => {
        const current = findOpportunity(data, workspaceId, id)
        if (current === undefined) return [false, data]
        return [
          true,
          withoutBrokenLinks({
            ...data,
            opportunities: data.opportunities.filter((o) => o !== current),
            notes: withoutNotesOn(data, current, "opportunity"),
            stageHistory: data.stageHistory.filter((e) => !(e.workspaceId === workspaceId && e.opportunityId === id))
          })
        ]
      }),
    setOpportunityStage: (workspaceId, id, stage, updatedAt) =>
      store.modify((data) => {
        const current = findOpportunity(data, workspaceId, id)
        if (current === undefined) return [Option.none(), data]
        const { closedDate: _, ...rest } = current
        const updated: Opportunity = { ...rest, ...stage, updatedAt }
        return [
          Option.some(updated),
          { ...data, opportunities: data.opportunities.map((o) => (o === current ? updated : o)) }
        ]
      }),

    listStageHistory: (workspaceId, opportunityId) =>
      query((data) =>
        data.stageHistory.filter((e) => e.workspaceId === workspaceId && e.opportunityId === opportunityId).reverse()
      ),
    insertStageHistoryEntry: (entry) =>
      store.modify((data) => [undefined, { ...data, stageHistory: [...data.stageHistory, entry] }]),

    listContactRoles: (workspaceId) => query((data) => data.contactRoles.filter((r) => r.workspaceId === workspaceId)),
    insertContactRole: (contactRole) =>
      store.modify((data) => [undefined, { ...data, contactRoles: [...data.contactRoles, contactRole] }]),
    updateContactRole: (workspaceId, id, fields, updatedAt) =>
      store.modify((data) => {
        const current = data.contactRoles.find((r) => r.workspaceId === workspaceId && r.id === id)
        if (current === undefined) return [Option.none(), data]
        const updated: ContactRole = { ...current, ...fields, updatedAt }
        return [Option.some(updated), { ...data, contactRoles: data.contactRoles.map((r) => (r === current ? updated : r)) }]
      }),

    listOpportunityContacts: (workspaceId) =>
      query((data) => data.opportunityContacts.filter((l) => l.workspaceId === workspaceId)),
    insertOpportunityContact: (link) =>
      store.modify((data) => [undefined, { ...data, opportunityContacts: [...data.opportunityContacts, link] }]),
    updateOpportunityContactRole: (workspaceId, opportunityId, contactId, contactRoleId, updatedAt) =>
      store.modify((data) => {
        const current = findOpportunityContact(data, workspaceId, opportunityId, contactId)
        if (current === undefined) return [Option.none(), data]
        const updated: OpportunityContact = { ...current, contactRoleId, updatedAt }
        return [
          Option.some(updated),
          { ...data, opportunityContacts: data.opportunityContacts.map((l) => (l === current ? updated : l)) }
        ]
      }),
    deleteOpportunityContact: (workspaceId, opportunityId, contactId) =>
      store.modify((data) => {
        const current = findOpportunityContact(data, workspaceId, opportunityId, contactId)
        if (current === undefined) return [false, data]
        return [true, { ...data, opportunityContacts: data.opportunityContacts.filter((l) => l !== current) }]
      }),

    listNotes: (workspaceId, parentType, parentId) =>
      query((data) =>
        data.notes
          .filter((n) => n.workspaceId === workspaceId && n.parentType === parentType && n.parentId === parentId)
          // Stored oldest first; reversing keeps later-written Notes ahead of earlier ones with the same time.
          .reverse()
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
      ),
    insertNote: (note) => store.modify((data) => [undefined, { ...data, notes: [...data.notes, note] }]),

    addOpenStage: (workspaceId, fields, at) =>
      store.modify((data) => {
        const stage: Stage = { ...fields, workspaceId, position: 0, kind: "open", createdAt: at, updatedAt: at }
        const pipeline = pipelineOf(data, workspaceId)
        const next = withPipeline(data, workspaceId, at, [
          ...pipeline.filter((s) => s.kind === "open"),
          stage,
          ...pipeline.filter((s) => s.kind !== "open")
        ])
        return [pipelineOf(next, workspaceId).find((s) => s.id === stage.id)!, next]
      }),
    updateStage: (workspaceId, id, fields, at) =>
      store.modify((data) => {
        const current = data.stages.find((s) => s.workspaceId === workspaceId && s.id === id)
        if (current === undefined) return [Option.none(), data]
        const updated: Stage = { ...current, ...fields, updatedAt: at }
        return [Option.some(updated), { ...data, stages: data.stages.map((s) => (s === current ? updated : s)) }]
      }),
    reorderOpenStages: (workspaceId, openStageIds, at) =>
      store.modify((data) => {
        const pipeline = pipelineOf(data, workspaceId)
        const open = openStageIds.flatMap((id) => pipeline.filter((s) => s.kind === "open" && s.id === id))
        const next = withPipeline(data, workspaceId, at, [...open, ...pipeline.filter((s) => s.kind !== "open")])
        return [pipelineOf(next, workspaceId), next]
      }),
    removeStage: (workspaceId, id, at, reassignment) =>
      store.modify((data) => {
        const pipeline = pipelineOf(data, workspaceId)
        const removed = pipeline.find((s) => s.id === id)
        if (removed === undefined) return [false, data]
        const target = pipeline.find((s) => s.id === reassignment?.toStageId)
        const history: Array<StageHistoryEntry> = []
        const opportunities = data.opportunities.map((o) => {
          if (o.workspaceId !== workspaceId || o.stageId !== id) return o
          // The caller always supplies a target when the Stage holds Opportunities.
          if (target === undefined || reassignment === undefined) return o
          const { closedDate: _, ...rest } = o
          const updated: Opportunity = {
            ...rest,
            stageId: target.id,
            ...(target.kind === "open" ? {} : { closedDate: reassignment.closedDate }),
            updatedAt: at
          }
          history.push(stageHistoryEntry({
            opportunity: o,
            from: removed,
            to: target,
            changedBy: reassignment.changedBy,
            changedAt: at
          }))
          return updated
        })
        // The removed Stage's id goes from all of its Workspace's history; the names stay.
        const stageHistory = [...data.stageHistory, ...history].map((e) =>
          e.workspaceId === workspaceId ? withoutStageId(e, removed.id) : e
        )
        const next = withPipeline(
          { ...data, opportunities, stageHistory },
          workspaceId,
          at,
          pipeline.filter((s) => s !== removed)
        )
        return [true, next]
      })
  })
}

/** One Workspace's Stages, ordered by position. */
const pipelineOf = (data: Dataset, workspaceId: WorkspaceId) =>
  data.stages.filter((s) => s.workspaceId === workspaceId).sort((a, b) => a.position - b.position)

/**
 * Replaces one Workspace's Stages with `ordered`, renumbering positions 1..n;
 * a Stage whose position changes is updated `at` then.
 */
const withPipeline = (
  data: Dataset,
  workspaceId: WorkspaceId,
  at: string,
  ordered: ReadonlyArray<Stage>
): Dataset => ({
  ...data,
  stages: [
    ...data.stages.filter((s) => s.workspaceId !== workspaceId),
    ...ordered.map((s, i) => (s.position === i + 1 ? s : { ...s, position: i + 1, updatedAt: at }))
  ]
})

/**
 * Drops every Contact link that no longer holds: its Contact or Opportunity is
 * gone, or the Contact no longer works at the Opportunity's Company. Applied
 * after each change to a Contact or Opportunity, in the same write.
 */
const withoutBrokenLinks = (data: Dataset): Dataset => {
  const contactCompany = new Map(data.contacts.map((c) => [c.id, c.companyId]))
  const opportunityCompany = new Map(data.opportunities.map((o) => [o.id, o.companyId]))
  const opportunityContacts = data.opportunityContacts.filter((l) => {
    const companyId = contactCompany.get(l.contactId)
    return companyId !== undefined && companyId === opportunityCompany.get(l.opportunityId)
  })
  return opportunityContacts.length === data.opportunityContacts.length ? data : { ...data, opportunityContacts }
}

const findOpportunityContact = (
  data: Dataset,
  workspaceId: WorkspaceId,
  opportunityId: OpportunityId,
  contactId: ContactId
) =>
  data.opportunityContacts.find((l) =>
    l.workspaceId === workspaceId && l.opportunityId === opportunityId && l.contactId === contactId
  )

const findCompany = (data: Dataset, workspaceId: WorkspaceId, id: CompanyId) =>
  data.companies.find((c) => c.workspaceId === workspaceId && c.id === id)

const findContact = (data: Dataset, workspaceId: WorkspaceId, id: ContactId) =>
  data.contacts.find((c) => c.workspaceId === workspaceId && c.id === id)

const findOpportunity = (data: Dataset, workspaceId: WorkspaceId, id: OpportunityId) =>
  data.opportunities.find((o) => o.workspaceId === workspaceId && o.id === id)

/** The Dataset's Notes minus those on a record that is being deleted. */
const withoutNotesOn = (
  data: Dataset,
  record: { readonly id: string; readonly workspaceId: WorkspaceId },
  parentType: NoteParentType
) =>
  data.notes.filter((n) =>
    !(n.workspaceId === record.workspaceId && n.parentType === parentType && n.parentId === record.id)
  )

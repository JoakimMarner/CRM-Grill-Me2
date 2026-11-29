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
  WorkspaceId
} from "@crm/domain"
import { Context, Effect, Layer, Option, Ref } from "effect"
import type { Dataset } from "./Dataset.ts"

export interface WorkspaceChanges {
  readonly name?: string
  readonly currency?: CurrencyCode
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
    changes: WorkspaceChanges
  ) => Effect.Effect<Option.Option<Workspace>>
  readonly listUsers: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<User>>

  readonly listCompanies: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<Company>>
  readonly getCompany: (workspaceId: WorkspaceId, id: CompanyId) => Effect.Effect<Option.Option<Company>>
  /** Stores a new Company in its own `workspaceId`. */
  readonly insertCompany: (company: Company) => Effect.Effect<void>
  /** Replaces the editable fields (an omitted one is cleared); none if not in this Workspace. */
  readonly updateCompany: (
    workspaceId: WorkspaceId,
    id: CompanyId,
    fields: CompanyInput,
    updatedAt: string
  ) => Effect.Effect<Option.Option<Company>>
  /** Returns false if there was no such Company in this Workspace. */
  readonly deleteCompany: (workspaceId: WorkspaceId, id: CompanyId) => Effect.Effect<boolean>
  /** How many records depend on this Company (all zero for an unknown one). */
  readonly countCompanyDependants: (workspaceId: WorkspaceId, id: CompanyId) => Effect.Effect<CompanyDependants>

  readonly listContacts: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<Contact>>
  readonly getContact: (workspaceId: WorkspaceId, id: ContactId) => Effect.Effect<Option.Option<Contact>>
  /** Stores a new Contact in its own `workspaceId`. */
  readonly insertContact: (contact: Contact) => Effect.Effect<void>
  /** Replaces the editable fields (an omitted one is cleared); none if not in this Workspace. */
  readonly updateContact: (
    workspaceId: WorkspaceId,
    id: ContactId,
    fields: ContactInput,
    updatedAt: string
  ) => Effect.Effect<Option.Option<Contact>>
  /** Returns false if there was no such Contact in this Workspace. */
  readonly deleteContact: (workspaceId: WorkspaceId, id: ContactId) => Effect.Effect<boolean>

  /** The Workspace's Pipeline, ordered by position. */
  readonly listStages: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<Stage>>

  readonly listOpportunities: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<Opportunity>>
  readonly getOpportunity: (workspaceId: WorkspaceId, id: OpportunityId) => Effect.Effect<Option.Option<Opportunity>>
  /** Stores a new Opportunity in its own `workspaceId`. */
  readonly insertOpportunity: (opportunity: Opportunity) => Effect.Effect<void>
  /** Replaces the editable fields, keeping the Stage; none if not in this Workspace. */
  readonly updateOpportunity: (
    workspaceId: WorkspaceId,
    id: OpportunityId,
    fields: OpportunityInput,
    updatedAt: string
  ) => Effect.Effect<Option.Option<Opportunity>>
  /** Returns false if there was no such Opportunity in this Workspace. */
  readonly deleteOpportunity: (workspaceId: WorkspaceId, id: OpportunityId) => Effect.Effect<boolean>
  /** Sets the Stage and Closed Date (an omitted Closed Date is cleared); none if not in this Workspace. */
  readonly setOpportunityStage: (
    workspaceId: WorkspaceId,
    id: OpportunityId,
    stage: StageChange,
    updatedAt: string
  ) => Effect.Effect<Option.Option<Opportunity>>

  /** One Opportunity's Stage History, newest first. Entries are never updated; they go with their Opportunity. */
  readonly listStageHistory: (
    workspaceId: WorkspaceId,
    opportunityId: OpportunityId
  ) => Effect.Effect<ReadonlyArray<StageHistoryEntry>>
  /** Appends an entry in its own `workspaceId`. */
  readonly insertStageHistoryEntry: (entry: StageHistoryEntry) => Effect.Effect<void>

  /** The Workspace's Contact Roles, in list order (Stakeholder first). */
  readonly listContactRoles: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<ContactRole>>

  /** Every Contact link on the Workspace's Opportunities. */
  readonly listOpportunityContacts: (workspaceId: WorkspaceId) => Effect.Effect<ReadonlyArray<OpportunityContact>>
  /** Stores a new link in its own `workspaceId`. */
  readonly insertOpportunityContact: (link: OpportunityContact) => Effect.Effect<void>
  /** Gives a link another Contact Role; none if there is no such link in this Workspace. */
  readonly updateOpportunityContactRole: (
    workspaceId: WorkspaceId,
    opportunityId: OpportunityId,
    contactId: ContactId,
    contactRoleId: ContactRoleId
  ) => Effect.Effect<Option.Option<OpportunityContact>>
  /** Returns false if there was no such link in this Workspace. */
  readonly deleteOpportunityContact: (
    workspaceId: WorkspaceId,
    opportunityId: OpportunityId,
    contactId: ContactId
  ) => Effect.Effect<boolean>

  /** The Notes on one record, newest first. Deleting a record deletes its Notes. */
  readonly listNotes: (
    workspaceId: WorkspaceId,
    parentType: NoteParentType,
    parentId: string
  ) => Effect.Effect<ReadonlyArray<Note>>
  /** Stores a new Note in its own `workspaceId`. Notes are never updated or deleted on their own. */
  readonly insertNote: (note: Note) => Effect.Effect<void>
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
  /** Replaces the Dataset with the second element of `f`'s result and returns the first. */
  readonly modify: <A>(f: (data: Dataset) => readonly [A, Dataset]) => Effect.Effect<A>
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
    updateWorkspace: (workspaceId, changes) =>
      store.modify((data) => {
        const current = data.workspaces.find((w) => w.id === workspaceId)
        if (current === undefined) return [Option.none(), data]
        const updated: Workspace = { ...current, ...changes }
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

    listOpportunityContacts: (workspaceId) =>
      query((data) => data.opportunityContacts.filter((l) => l.workspaceId === workspaceId)),
    insertOpportunityContact: (link) =>
      store.modify((data) => [undefined, { ...data, opportunityContacts: [...data.opportunityContacts, link] }]),
    updateOpportunityContactRole: (workspaceId, opportunityId, contactId, contactRoleId) =>
      store.modify((data) => {
        const current = findOpportunityContact(data, workspaceId, opportunityId, contactId)
        if (current === undefined) return [Option.none(), data]
        const updated: OpportunityContact = { ...current, contactRoleId }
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
    insertNote: (note) => store.modify((data) => [undefined, { ...data, notes: [...data.notes, note] }])
  })
}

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

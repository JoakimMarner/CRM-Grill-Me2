// The Repository contract: one suite every implementation must pass
// (in-memory, JSON file, and later Supabase). Each test gets a fresh
// Repository built from the seed by `makeLayer`.
import {
  CompanyId,
  ContactId,
  ContactRoleId,
  type Note,
  NoteId,
  type NoteParentType,
  OpportunityContactId,
  OpportunityId,
  StageHistoryEntryId,
  StageId,
  UserId,
  WorkspaceId
} from "@crm/domain"
import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Option, type Scope } from "effect"
import { Repository } from "../../src/repository/Repository.ts"

const nordlicht = WorkspaceId.make("ws-nordlicht")
const harbour = WorkspaceId.make("ws-harbour")

/** Timestamps for records a test writes, in order. */
const AT = "2026-03-15T12:00:00.000Z"
const LATER = "2026-03-16T09:30:00.000Z"
const LATEST = "2026-03-17T15:45:00.000Z"

export const repositoryContract = (
  name: string,
  makeLayer: () => Effect.Effect<Layer.Layer<Repository>, never, Scope.Scope>
) => {
  const withRepository = <A, E>(f: (repo: Repository["Service"]) => Effect.Effect<A, E>) =>
    Effect.gen(function*() {
      const layer = yield* makeLayer()
      return yield* Effect.gen(function*() {
        return yield* f(yield* Repository)
      }).pipe(Effect.provide(layer))
    })

  describe(`Repository contract: ${name}`, () => {
    it.effect("lists every User paired with their own Workspace", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const all = yield* repo.listUsersWithWorkspace
          assert.strictEqual(all.length, 6)
          for (const { user, workspace } of all) assert.strictEqual(user.workspaceId, workspace.id)
        })
      ))

    it.effect("finds a User by id, and nothing for an unknown id", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const tom = yield* repo.findUser(UserId.make("u-tom"))
          assert.strictEqual(Option.getOrThrow(tom).name, "Tom Reid")
          assert.isTrue(Option.isNone(yield* repo.findUser(UserId.make("u-nobody"))))
        })
      ))

    it.effect("lists only the given Workspace's Users", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const users = yield* repo.listUsers(harbour)
          assert.deepStrictEqual(users.map((u) => u.name), ["Oliver Hughes", "Grace Patel", "Tom Reid"])
          for (const u of users) {
            assert.isString(u.createdAt)
            assert.isString(u.updatedAt)
          }
        })
      ))

    it.effect("gets a Workspace by its own id only", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          assert.strictEqual(Option.getOrThrow(yield* repo.getWorkspace(nordlicht)).name, "Nordlicht GmbH")
          assert.isTrue(Option.isNone(yield* repo.getWorkspace(WorkspaceId.make("ws-unknown"))))
        })
      ))

    it.effect("updates one Workspace without touching another", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const before = Option.getOrThrow(yield* repo.getWorkspace(nordlicht))
          const updated = yield* repo.updateWorkspace(nordlicht, { name: "Nordlicht AG", currency: "CHF" }, LATER)
          assert.deepStrictEqual(Option.getOrThrow(updated), {
            ...before,
            name: "Nordlicht AG",
            currency: "CHF",
            updatedAt: LATER
          })
          assert.isString(before.createdAt)
          assert.deepStrictEqual(Option.getOrThrow(yield* repo.getWorkspace(nordlicht)), Option.getOrThrow(updated))
          assert.strictEqual(Option.getOrThrow(yield* repo.getWorkspace(harbour)).name, "Harbour & Pine Ltd")
        })
      ))

    it.effect("lists only the given Workspace's Companies", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const companies = yield* repo.listCompanies(harbour)
          assert.isAbove(companies.length, 0)
          for (const c of companies) assert.strictEqual(c.workspaceId, harbour)
        })
      ))

    it.effect("inserts, gets, updates and deletes a Company", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const id = CompanyId.make("co-test")
          const company = {
            id,
            workspaceId: harbour,
            name: "Test Ltd",
            city: "York",
            createdBy: UserId.make("u-tom"),
            createdAt: "2026-02-01T00:00:00.000Z",
            updatedAt: "2026-02-01T00:00:00.000Z"
          }
          yield* repo.insertCompany(company)
          assert.deepStrictEqual(Option.getOrThrow(yield* repo.getCompany(harbour, id)), company)

          const updated = yield* repo.updateCompany(harbour, id, { name: "Test Group" }, "2026-02-02T00:00:00.000Z")
          const expected = {
            id,
            workspaceId: harbour,
            name: "Test Group",
            createdBy: UserId.make("u-tom"),
            createdAt: "2026-02-01T00:00:00.000Z",
            updatedAt: "2026-02-02T00:00:00.000Z"
          }
          assert.deepStrictEqual(Option.getOrThrow(updated), expected)
          assert.deepStrictEqual(Option.getOrThrow(yield* repo.getCompany(harbour, id)), expected)

          assert.isTrue(yield* repo.deleteCompany(harbour, id))
          assert.isTrue(Option.isNone(yield* repo.getCompany(harbour, id)))
          assert.isFalse(yield* repo.deleteCompany(harbour, id))
        })
      ))

    it.effect("never reads, updates or deletes a Company through another Workspace", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const [company] = yield* repo.listCompanies(nordlicht)
          assert.isTrue(Option.isNone(yield* repo.getCompany(harbour, company!.id)))
          assert.isTrue(Option.isNone(yield* repo.updateCompany(harbour, company!.id, { name: "X" }, "2026-02-02")))
          assert.isFalse(yield* repo.deleteCompany(harbour, company!.id))
          assert.deepStrictEqual(Option.getOrThrow(yield* repo.getCompany(nordlicht, company!.id)), company)
        })
      ))

    it.effect("inserts, gets, updates and deletes a Contact", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const id = ContactId.make("ct-test")
          const contact = {
            id,
            workspaceId: harbour,
            firstName: "Ada",
            lastName: "Lovelace",
            companyId: CompanyId.make("co-hp-bristol-boatworks"),
            createdBy: UserId.make("u-tom"),
            createdAt: "2026-02-01T00:00:00.000Z",
            updatedAt: "2026-02-01T00:00:00.000Z"
          }
          yield* repo.insertContact(contact)
          assert.deepStrictEqual(Option.getOrThrow(yield* repo.getContact(harbour, id)), contact)
          assert.include((yield* repo.listContacts(harbour)).map((c) => c.id), id)

          const fields = { lastName: "King", companyId: CompanyId.make("co-hp-dover-freight") }
          const updated = yield* repo.updateContact(harbour, id, fields, "2026-02-02T00:00:00.000Z")
          const expected = {
            id,
            workspaceId: harbour,
            ...fields,
            createdBy: UserId.make("u-tom"),
            createdAt: "2026-02-01T00:00:00.000Z",
            updatedAt: "2026-02-02T00:00:00.000Z"
          }
          assert.deepStrictEqual(Option.getOrThrow(updated), expected)
          assert.deepStrictEqual(Option.getOrThrow(yield* repo.getContact(harbour, id)), expected)

          assert.isTrue(yield* repo.deleteContact(harbour, id))
          assert.isTrue(Option.isNone(yield* repo.getContact(harbour, id)))
          assert.isFalse(yield* repo.deleteContact(harbour, id))
        })
      ))

    it.effect("never lists, reads, updates or deletes a Contact through another Workspace", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          for (const c of yield* repo.listContacts(harbour)) assert.strictEqual(c.workspaceId, harbour)
          const [contact] = yield* repo.listContacts(nordlicht)
          const fields = { lastName: "X", companyId: CompanyId.make("co-hp-dover-freight") }
          assert.isTrue(Option.isNone(yield* repo.getContact(harbour, contact!.id)))
          assert.isTrue(Option.isNone(yield* repo.updateContact(harbour, contact!.id, fields, "2026-02-02")))
          assert.isFalse(yield* repo.deleteContact(harbour, contact!.id))
          assert.deepStrictEqual(Option.getOrThrow(yield* repo.getContact(nordlicht, contact!.id)), contact)
        })
      ))

    it.effect("counts a Company's Contacts as its dependants, within its own Workspace only", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const companyId = CompanyId.make("co-test")
          assert.strictEqual((yield* repo.countCompanyDependants(harbour, companyId)).contacts, 0)
          for (const [i, workspaceId] of [harbour, harbour, nordlicht].entries()) {
            yield* repo.insertContact({
              id: ContactId.make(`ct-test-${i}`),
              workspaceId,
              lastName: `Test ${i}`,
              companyId,
              createdBy: UserId.make("u-tom"),
              createdAt: "2026-02-01T00:00:00.000Z",
              updatedAt: "2026-02-01T00:00:00.000Z"
            })
          }
          assert.strictEqual((yield* repo.countCompanyDependants(harbour, companyId)).contacts, 2)
          assert.strictEqual((yield* repo.countCompanyDependants(nordlicht, companyId)).contacts, 1)
        })
      ))

    it.effect("lists only the given Workspace's Stages, ordered by position", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const stages = yield* repo.listStages(harbour)
          assert.strictEqual(stages.length, 8)
          for (const s of stages) assert.strictEqual(s.workspaceId, harbour)
          const positions = stages.map((s) => s.position)
          assert.deepStrictEqual(positions, [...positions].sort((a, b) => a - b))
        })
      ))

    it.effect("inserts, gets, updates (keeping the Stage) and deletes an Opportunity", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const id = OpportunityId.make("op-test")
          const [stage] = yield* repo.listStages(harbour)
          const opportunity = {
            id,
            workspaceId: harbour,
            name: "Test deal",
            amount: 10_000,
            expectedCloseDate: "2026-04-30",
            stageId: stage!.id,
            ownerId: UserId.make("u-grace"),
            companyId: CompanyId.make("co-hp-dover-freight"),
            createdBy: UserId.make("u-tom"),
            createdAt: "2026-02-01T00:00:00.000Z",
            updatedAt: "2026-02-01T00:00:00.000Z"
          }
          yield* repo.insertOpportunity(opportunity)
          assert.deepStrictEqual(Option.getOrThrow(yield* repo.getOpportunity(harbour, id)), opportunity)
          assert.include((yield* repo.listOpportunities(harbour)).map((o) => o.id), id)
          assert.notInclude((yield* repo.listOpportunities(nordlicht)).map((o) => o.id), id)

          const fields = {
            name: "Test deal 2",
            amount: 20_000,
            expectedCloseDate: "2026-05-31",
            ownerId: UserId.make("u-tom"),
            companyId: CompanyId.make("co-hp-bristol-boatworks")
          }
          const updated = yield* repo.updateOpportunity(harbour, id, fields, "2026-02-02T00:00:00.000Z")
          const expected = { ...opportunity, ...fields, updatedAt: "2026-02-02T00:00:00.000Z" }
          assert.deepStrictEqual(Option.getOrThrow(updated), expected)
          assert.deepStrictEqual(Option.getOrThrow(yield* repo.getOpportunity(harbour, id)), expected)

          // Never through another Workspace.
          assert.isTrue(Option.isNone(yield* repo.getOpportunity(nordlicht, id)))
          assert.isTrue(Option.isNone(yield* repo.updateOpportunity(nordlicht, id, fields, "2026-02-03")))
          assert.isFalse(yield* repo.deleteOpportunity(nordlicht, id))

          assert.isTrue(yield* repo.deleteOpportunity(harbour, id))
          assert.isTrue(Option.isNone(yield* repo.getOpportunity(harbour, id)))
          assert.isFalse(yield* repo.deleteOpportunity(harbour, id))
        })
      ))

    it.effect("counts a Company's Opportunities as its dependants, within its own Workspace only", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const companyId = CompanyId.make("co-test")
          assert.strictEqual((yield* repo.countCompanyDependants(harbour, companyId)).opportunities, 0)
          for (const [i, workspaceId] of [harbour, harbour, nordlicht].entries()) {
            const [stage] = yield* repo.listStages(workspaceId)
            yield* repo.insertOpportunity({
              id: OpportunityId.make(`op-test-${i}`),
              workspaceId,
              name: `Test ${i}`,
              amount: 100,
              expectedCloseDate: "2026-04-30",
              stageId: stage!.id,
              ownerId: UserId.make("u-tom"),
              companyId,
              createdBy: UserId.make("u-tom"),
              createdAt: "2026-02-01T00:00:00.000Z",
              updatedAt: "2026-02-01T00:00:00.000Z"
            })
          }
          assert.strictEqual((yield* repo.countCompanyDependants(harbour, companyId)).opportunities, 2)
          assert.strictEqual((yield* repo.countCompanyDependants(nordlicht, companyId)).opportunities, 1)
        })
      ))

    it.effect("sets an Opportunity's Stage and Closed Date, within its own Workspace only", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const id = OpportunityId.make("op-hp-mersey-meters")
          const won = StageId.make("st-ws-harbour-won")
          const closed = yield* repo.setOpportunityStage(harbour, id, { stageId: won, closedDate: "2026-03-01" }, "t1")
          assert.deepStrictEqual(
            [Option.getOrThrow(closed).stageId, Option.getOrThrow(closed).closedDate],
            [won, "2026-03-01"]
          )
          const reopened = yield* repo.setOpportunityStage(
            harbour,
            id,
            { stageId: StageId.make("st-ws-harbour-qualify") },
            "t2"
          )
          assert.notProperty(Option.getOrThrow(reopened), "closedDate")
          assert.deepStrictEqual(Option.getOrThrow(yield* repo.getOpportunity(harbour, id)), Option.getOrThrow(reopened))
          assert.isTrue(Option.isNone(yield* repo.setOpportunityStage(nordlicht, id, { stageId: won }, "t3")))
        })
      ))

    it.effect("keeps Stage History per Opportunity, newest first, and deletes it with the Opportunity", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const id = OpportunityId.make("op-hp-mersey-meters")
          const seeded = yield* repo.listStageHistory(harbour, id)
          assert.isAbove(seeded.length, 0)
          const entry = {
            id: StageHistoryEntryId.make("sh-test"),
            workspaceId: harbour,
            opportunityId: id,
            fromStageId: StageId.make("st-ws-harbour-negotiate"),
            fromStageName: "Negotiate",
            toStageId: StageId.make("st-ws-harbour-won"),
            toStageName: "Won",
            changedAt: "2026-03-01T00:00:00.000Z",
            changedBy: UserId.make("u-tom")
          }
          yield* repo.insertStageHistoryEntry(entry)
          assert.deepStrictEqual(yield* repo.listStageHistory(harbour, id), [entry, ...seeded])
          assert.deepStrictEqual(yield* repo.listStageHistory(nordlicht, id), [])

          const other = OpportunityId.make("op-hp-solent-charter")
          const otherHistory = yield* repo.listStageHistory(harbour, other)
          assert.isTrue(yield* repo.deleteOpportunity(harbour, id))
          assert.deepStrictEqual(yield* repo.listStageHistory(harbour, id), [])
          assert.deepStrictEqual(yield* repo.listStageHistory(harbour, other), otherHistory)
        })
      ))

    it.effect("updating an unknown Workspace changes nothing", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const before = yield* repo.listUsersWithWorkspace
          assert.isTrue(Option.isNone(yield* repo.updateWorkspace(WorkspaceId.make("ws-unknown"), { name: "X" }, LATER)))
          assert.deepStrictEqual(yield* repo.listUsersWithWorkspace, before)
        })
      ))

    it.effect("lists only the given Workspace's Contact Roles, with one default", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const roles = yield* repo.listContactRoles(harbour)
          assert.isAbove(roles.length, 0)
          for (const r of roles) assert.strictEqual(r.workspaceId, harbour)
          assert.deepStrictEqual(roles.filter((r) => r.isDefault).map((r) => r.name), ["Stakeholder"])
        })
      ))

    it.effect("appends and updates a Contact Role, only within its Workspace", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const contactRole = {
            id: ContactRoleId.make("cr-test-procurement"),
            workspaceId: harbour,
            name: "Procurement",
            active: true,
            isDefault: false,
            createdAt: AT,
            updatedAt: AT
          }
          yield* repo.insertContactRole(contactRole)
          assert.deepStrictEqual((yield* repo.listContactRoles(harbour)).at(-1), contactRole)
          assert.notDeepInclude(yield* repo.listContactRoles(nordlicht), contactRole)

          assert.isTrue(Option.isNone(yield* repo.updateContactRole(nordlicht, contactRole.id, { active: false }, LATER)))
          const renamed = yield* repo.updateContactRole(harbour, contactRole.id, { name: "Purchasing" }, LATER)
          assert.deepStrictEqual(Option.getOrThrow(renamed), { ...contactRole, name: "Purchasing", updatedAt: LATER })
          const inactive = yield* repo.updateContactRole(harbour, contactRole.id, { active: false }, LATEST)
          assert.deepStrictEqual(Option.getOrThrow(inactive), {
            ...contactRole,
            name: "Purchasing",
            active: false,
            updatedAt: LATEST
          })
          assert.deepStrictEqual((yield* repo.listContactRoles(harbour)).at(-1), Option.getOrThrow(inactive))
        })
      ))

    it.effect("inserts, re-roles and deletes a Contact link, only within its Workspace", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const opportunityId = OpportunityId.make("op-hp-dover-depot")
          const contactId = ContactId.make("ct-hp-emma-walsh")
          const champion = ContactRoleId.make("cr-ws-harbour-champion")
          const link = {
            id: OpportunityContactId.make("oc-test-emma"),
            workspaceId: harbour,
            opportunityId,
            contactId,
            contactRoleId: champion,
            createdAt: AT,
            updatedAt: AT
          }
          yield* repo.insertOpportunityContact(link)
          assert.deepInclude(yield* repo.listOpportunityContacts(harbour), link)
          for (const l of yield* repo.listOpportunityContacts(nordlicht)) assert.strictEqual(l.workspaceId, nordlicht)

          const endUser = ContactRoleId.make("cr-ws-harbour-end-user")
          assert.isTrue(
            Option.isNone(yield* repo.updateOpportunityContactRole(nordlicht, opportunityId, contactId, endUser, LATER))
          )
          assert.isFalse(yield* repo.deleteOpportunityContact(nordlicht, opportunityId, contactId))
          const updated = yield* repo.updateOpportunityContactRole(harbour, opportunityId, contactId, endUser, LATER)
          const reRoled = { ...link, contactRoleId: endUser, updatedAt: LATER }
          assert.deepStrictEqual(Option.getOrThrow(updated), reRoled)

          assert.isTrue(yield* repo.deleteOpportunityContact(harbour, opportunityId, contactId))
          assert.notDeepInclude(yield* repo.listOpportunityContacts(harbour), reRoled)
          assert.isFalse(yield* repo.deleteOpportunityContact(harbour, opportunityId, contactId))
        })
      ))

    it.effect("inserts Notes and lists one record's Notes newest first, within its own Workspace only", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const parentId = "co-without-seeded-notes"
          const notes = [
            note("nt-a", harbour, "company", parentId, "2026-02-01T00:00:00.000Z"),
            note("nt-b", harbour, "company", parentId, "2026-02-03T00:00:00.000Z"),
            note("nt-c", harbour, "company", parentId, "2026-02-02T00:00:00.000Z"),
            note("nt-other-record", harbour, "contact", parentId, "2026-02-04T00:00:00.000Z"),
            note("nt-other-workspace", nordlicht, "company", parentId, "2026-02-04T00:00:00.000Z")
          ]
          for (const n of notes) yield* repo.insertNote(n)

          const listed = yield* repo.listNotes(harbour, "company", parentId)
          assert.deepStrictEqual(listed, [notes[1], notes[2], notes[0]])
          assert.deepStrictEqual((yield* repo.listNotes(nordlicht, "company", parentId)).map((n) => n.id), [
            "nt-other-workspace"
          ])
        })
      ))

    it.effect("deleting a Company, Contact or Opportunity deletes its Notes and no others", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const [stage] = yield* repo.listStages(harbour)
          const companyId = CompanyId.make("co-notes")
          const contactId = ContactId.make("ct-notes")
          const opportunityId = OpportunityId.make("op-notes")
          const stamps = {
            createdBy: UserId.make("u-tom"),
            createdAt: "2026-02-01T00:00:00.000Z",
            updatedAt: "2026-02-01T00:00:00.000Z"
          }
          yield* repo.insertCompany({ id: companyId, workspaceId: harbour, name: "Notes Ltd", ...stamps })
          yield* repo.insertContact({ id: contactId, workspaceId: harbour, lastName: "Noted", companyId, ...stamps })
          yield* repo.insertOpportunity({
            id: opportunityId,
            workspaceId: harbour,
            name: "Noted deal",
            amount: 100,
            expectedCloseDate: "2026-04-30",
            stageId: stage!.id,
            ownerId: UserId.make("u-tom"),
            companyId,
            ...stamps
          })
          const at = "2026-02-02T00:00:00.000Z"
          // The same id as a Note parent of another type must survive.
          yield* repo.insertNote(note("nt-same-id-contact", harbour, "contact", opportunityId, at))
          for (const [type, id] of [["company", companyId], ["contact", contactId], ["opportunity", opportunityId]] as const) {
            yield* repo.insertNote(note(`nt-${type}`, harbour, type, id, at))
          }

          assert.isTrue(yield* repo.deleteOpportunity(harbour, opportunityId))
          assert.deepStrictEqual(yield* repo.listNotes(harbour, "opportunity", opportunityId), [])
          assert.isTrue(yield* repo.deleteContact(harbour, contactId))
          assert.deepStrictEqual(yield* repo.listNotes(harbour, "contact", contactId), [])
          assert.lengthOf(yield* repo.listNotes(harbour, "company", companyId), 1)
          assert.isTrue(yield* repo.deleteCompany(harbour, companyId))
          assert.deepStrictEqual(yield* repo.listNotes(harbour, "company", companyId), [])

          assert.deepStrictEqual((yield* repo.listNotes(harbour, "contact", opportunityId)).map((n) => n.id), [
            "nt-same-id-contact"
          ])
        })
      ))

    it.effect("adds, updates, reorders and removes Stages, keeping Closed Stages last, within its own Workspace only", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const id = StageId.make("st-test-pilot")
          const added = yield* repo.addOpenStage(harbour, { id, name: "Pilot", winProbability: 50 }, AT)
          assert.include(added, { id, workspaceId: harbour, kind: "open", createdAt: AT, updatedAt: AT })
          const kinds = (yield* repo.listStages(harbour)).map((s) => s.kind)
          assert.deepStrictEqual(kinds, ["open", "open", "open", "open", "open", "open", "won", "lost", "cancelled"])

          assert.isTrue(Option.isNone(yield* repo.updateStage(nordlicht, id, { name: "X", winProbability: 1 }, LATER)))
          const updated = yield* repo.updateStage(harbour, id, { name: "Trial", winProbability: 55 }, LATER)
          assert.include(Option.getOrThrow(updated), { name: "Trial", winProbability: 55, createdAt: AT, updatedAt: LATER })

          const before = yield* repo.listStages(harbour)
          const open = before.filter((s) => s.kind === "open").map((s) => s.id)
          const reordered = yield* repo.reorderOpenStages(harbour, [id, ...open.filter((s) => s !== id)], LATEST)
          assert.strictEqual(reordered[0]!.id, id)
          assert.deepStrictEqual(reordered.slice(6).map((s) => s.kind), ["won", "lost", "cancelled"])
          // Only Stages whose position changed are updated; the Closed Stages stay where they were.
          for (const s of reordered) {
            const was = before.find((b) => b.id === s.id)!
            assert.strictEqual(s.updatedAt, s.position === was.position ? was.updatedAt : LATEST, s.name)
          }

          assert.isFalse(yield* repo.removeStage(nordlicht, id, LATEST))
          assert.isTrue(yield* repo.removeStage(harbour, id, LATEST))
          assert.strictEqual((yield* repo.listStages(harbour)).length, 8)
          assert.strictEqual((yield* repo.listStages(nordlicht)).length, 8)
        })
      ))

    it.effect("removing a Stage moves its Opportunities and writes their Stage History in the same write", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const [from, to] = yield* repo.listStages(harbour)
          const held = (yield* repo.listOpportunities(harbour)).filter((o) => o.stageId === from!.id)
          assert.isAbove(held.length, 0)
          const changedAt = "2026-03-15T12:00:00.000Z"
          const changedBy = UserId.make("u-oliver")

          assert.isTrue(
            yield* repo.removeStage(harbour, from!.id, changedAt, { toStageId: to!.id, closedDate: "2026-03-15", changedBy })
          )
          for (const o of held) {
            const moved = Option.getOrThrow(yield* repo.getOpportunity(harbour, o.id))
            assert.strictEqual(moved.stageId, to!.id)
            assert.strictEqual(moved.updatedAt, changedAt)
            const [latest] = yield* repo.listStageHistory(harbour, o.id)
            assert.include(latest, { fromStageName: from!.name, toStageName: to!.name, changedBy, changedAt })
          }
        })
      ))
  })
}

const note = (
  id: string,
  workspaceId: WorkspaceId,
  parentType: NoteParentType,
  parentId: string,
  createdAt: string
): Note => ({
  id: NoteId.make(id),
  workspaceId,
  text: `Note ${id}`,
  authorId: UserId.make("u-tom"),
  parentType,
  parentId,
  createdAt
})

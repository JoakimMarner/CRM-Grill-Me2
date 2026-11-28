// The Repository contract: one suite every implementation must pass
// (in-memory, JSON file, and later Supabase). Each test gets a fresh
// Repository built from the seed by `makeLayer`.
import { CompanyId, OpportunityId, UserId, WorkspaceId } from "@crm/domain"
import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Option, type Scope } from "effect"
import { Repository } from "../../src/repository/Repository.ts"

const nordlicht = WorkspaceId.make("ws-nordlicht")
const harbour = WorkspaceId.make("ws-harbour")

export const repositoryContract = (
  name: string,
  makeLayer: () => Effect.Effect<Layer.Layer<Repository>, never, Scope.Scope>
) => {
  const withRepository = <A>(f: (repo: Repository["Service"]) => Effect.Effect<A>) =>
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
          const updated = yield* repo.updateWorkspace(nordlicht, { name: "Nordlicht AG", currency: "CHF" })
          assert.deepStrictEqual(Option.getOrThrow(updated), { id: nordlicht, name: "Nordlicht AG", currency: "CHF" })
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

    it.effect("updating an unknown Workspace changes nothing", () =>
      withRepository((repo) =>
        Effect.gen(function*() {
          const before = yield* repo.listUsersWithWorkspace
          assert.isTrue(Option.isNone(yield* repo.updateWorkspace(WorkspaceId.make("ws-unknown"), { name: "X" })))
          assert.deepStrictEqual(yield* repo.listUsersWithWorkspace, before)
        })
      ))
  })
}

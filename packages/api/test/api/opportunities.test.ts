import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { type TestApi, TestApi as Harness } from "../support/TestApi.ts"

// Seeded records used below (see seed.ts and defaultPipeline.ts):
// Harbour (u-oliver Admin, u-grace, u-tom): Companies "co-hp-bristol-boatworks", "co-hp-dover-freight".
// Nordlicht (u-anna Admin, u-lukas, u-mia): Company "co-nl-alpenblick".
const BRISTOL = "co-hp-bristol-boatworks"
const DOVER = "co-hp-dover-freight"
const ALPENBLICK = "co-nl-alpenblick"
const HARBOUR_QUALIFY = "st-ws-harbour-qualify"
const HARBOUR_PROPOSE = "st-ws-harbour-propose"
const HARBOUR_WON = "st-ws-harbour-won"
const NORDLICHT_QUALIFY = "st-ws-nordlicht-qualify"

const newOpportunity = (overrides: Record<string, unknown> = {}) => ({
  name: "Fleet refit",
  amount: 1_250_000,
  expectedCloseDate: "2026-05-31",
  stageId: HARBOUR_QUALIFY,
  companyId: BRISTOL,
  ...overrides
})

/** Creates an Opportunity as `as` and returns the created body. */
const create = (api: TestApi, as: string, overrides: Record<string, unknown> = {}) =>
  Effect.map(api.request("POST", "/api/opportunities", { as, body: newOpportunity(overrides) }), (res) => {
    assert.strictEqual(res.status, 201, JSON.stringify(res.body))
    return res.body
  })

describe("opportunities", () => {
  it.effect("creates an Opportunity in the acting User's Workspace, owned by its Creator by default", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* api.request("POST", "/api/opportunities", { as: "u-tom", body: newOpportunity() })

      assert.strictEqual(created.status, 201)
      const { id, ...rest } = created.body
      assert.deepStrictEqual(rest, {
        workspaceId: "ws-harbour",
        name: "Fleet refit",
        amount: 1_250_000,
        expectedCloseDate: "2026-05-31",
        stageId: HARBOUR_QUALIFY,
        ownerId: "u-tom",
        companyId: BRISTOL,
        createdBy: "u-tom",
        createdAt: "2026-03-15T12:00:00.000Z",
        updatedAt: "2026-03-15T12:00:00.000Z"
      })

      const fetched = yield* api.get(`/api/opportunities/${id}`, { as: "u-grace" })
      assert.strictEqual(fetched.status, 200)
      assert.deepStrictEqual(fetched.body, created.body)
      const listed = yield* api.get("/api/opportunities", { as: "u-oliver" })
      assert.include(listed.body.map((o: any) => o.id), id)
      for (const o of listed.body) assert.strictEqual(o.workspaceId, "ws-harbour")
    }))

  it.effect("creates an Opportunity owned by another User of the Workspace", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom", { ownerId: "u-grace" })
      assert.strictEqual(created.ownerId, "u-grace")
      assert.strictEqual(created.createdBy, "u-tom")
    }))

  it.effect("rejects with 404 a Company, Owner or Stage from another Workspace, creating nothing", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const before = yield* api.get("/api/opportunities", { as: "u-tom" })
      const cases = [
        [{ companyId: ALPENBLICK }, { _tag: "NotFound", entity: "Company", id: ALPENBLICK }],
        [{ ownerId: "u-anna" }, { _tag: "NotFound", entity: "User", id: "u-anna" }],
        [{ stageId: NORDLICHT_QUALIFY }, { _tag: "NotFound", entity: "Stage", id: NORDLICHT_QUALIFY }],
        [{ companyId: "co-nope" }, { _tag: "NotFound", entity: "Company", id: "co-nope" }]
      ] as const
      for (const [overrides, error] of cases) {
        const res = yield* api.request("POST", "/api/opportunities", { as: "u-tom", body: newOpportunity(overrides) })
        assert.strictEqual(res.status, 404, JSON.stringify(overrides))
        assert.deepStrictEqual(res.body, error)
      }
      assert.deepStrictEqual((yield* api.get("/api/opportunities", { as: "u-tom" })).body, before.body)
    }))

  it.effect("rejects with 409 creating an Opportunity in a Closed Stage", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const res = yield* api.request("POST", "/api/opportunities", {
        as: "u-tom",
        body: newOpportunity({ stageId: HARBOUR_WON })
      })
      assert.strictEqual(res.status, 409)
      assert.deepStrictEqual(res.body, { _tag: "StageNotOpen", stageId: HARBOUR_WON })
    }))

  it.effect("rejects an invalid Opportunity with 400", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const before = yield* api.get("/api/opportunities", { as: "u-tom" })
      const { companyId: _, ...withoutCompany } = newOpportunity()
      const { stageId: __, ...withoutStage } = newOpportunity()
      const invalid = [
        withoutCompany,
        withoutStage,
        newOpportunity({ name: "  " }),
        newOpportunity({ amount: 12.5 }),
        newOpportunity({ amount: -1 }),
        newOpportunity({ amount: "100" }),
        newOpportunity({ expectedCloseDate: "31/05/2026" }),
        newOpportunity({ expectedCloseDate: "2026-13-01" })
      ]
      for (const body of invalid) {
        const res = yield* api.request("POST", "/api/opportunities", { as: "u-tom", body })
        assert.strictEqual(res.status, 400, JSON.stringify(body))
      }
      assert.deepStrictEqual((yield* api.get("/api/opportunities", { as: "u-tom" })).body, before.body)
    }))

  it.effect("lets any User edit any Opportunity, reassigning its Owner and Company, keeping Stage and Creator", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")

      const res = yield* api.request("PUT", `/api/opportunities/${created.id}`, {
        as: "u-grace",
        body: {
          name: "Fleet refit, phase 2",
          amount: 990_000,
          expectedCloseDate: "2026-06-30",
          ownerId: "u-oliver",
          companyId: DOVER
        }
      })

      assert.strictEqual(res.status, 200)
      assert.deepStrictEqual(res.body, {
        ...created,
        name: "Fleet refit, phase 2",
        amount: 990_000,
        expectedCloseDate: "2026-06-30",
        ownerId: "u-oliver",
        companyId: DOVER
      })
      assert.deepStrictEqual((yield* api.get(`/api/opportunities/${created.id}`, { as: "u-tom" })).body, res.body)
    }))

  it.effect("never clears an Opportunity's Company or Owner: omitting either is a 400", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      const { id, workspaceId, stageId, createdBy, createdAt, updatedAt, ...input } = created
      const { companyId: _, ...withoutCompany } = input
      const { ownerId: __, ...withoutOwner } = input

      for (const body of [withoutCompany, withoutOwner, { ...input, companyId: null }, { ...input, ownerId: null }]) {
        const res = yield* api.request("PUT", `/api/opportunities/${id}`, { as: "u-tom", body })
        assert.strictEqual(res.status, 400, JSON.stringify(body))
      }
      assert.deepStrictEqual((yield* api.get(`/api/opportunities/${id}`, { as: "u-tom" })).body, created)
    }))

  it.effect("rejects with 404 an edit moving the Opportunity to another Workspace's Company or Owner", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      const { id, workspaceId, stageId, createdBy, createdAt, updatedAt, ...input } = created

      const toCompany = yield* api.request("PUT", `/api/opportunities/${id}`, {
        as: "u-tom",
        body: { ...input, companyId: ALPENBLICK }
      })
      assert.strictEqual(toCompany.status, 404)
      assert.deepStrictEqual(toCompany.body, { _tag: "NotFound", entity: "Company", id: ALPENBLICK })

      const toOwner = yield* api.request("PUT", `/api/opportunities/${id}`, {
        as: "u-tom",
        body: { ...input, ownerId: "u-lukas" }
      })
      assert.strictEqual(toOwner.status, 404)
      assert.deepStrictEqual(toOwner.body, { _tag: "NotFound", entity: "User", id: "u-lukas" })

      assert.deepStrictEqual((yield* api.get(`/api/opportunities/${id}`, { as: "u-tom" })).body, created)
    }))

  it.effect("lets the Creator delete their Opportunity", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom", { ownerId: "u-grace" })
      const res = yield* api.request("DELETE", `/api/opportunities/${created.id}`, { as: "u-tom" })

      assert.strictEqual(res.status, 204)
      assert.strictEqual((yield* api.get(`/api/opportunities/${created.id}`, { as: "u-tom" })).status, 404)
    }))

  it.effect("lets an Admin delete an Opportunity someone else created", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      const res = yield* api.request("DELETE", `/api/opportunities/${created.id}`, { as: "u-oliver" })

      assert.strictEqual(res.status, 204)
      assert.strictEqual((yield* api.get(`/api/opportunities/${created.id}`, { as: "u-oliver" })).status, 404)
    }))

  it.effect("refuses with 403 when anyone else deletes it, even its Owner", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom", { ownerId: "u-grace" })
      const res = yield* api.request("DELETE", `/api/opportunities/${created.id}`, { as: "u-grace" })

      assert.strictEqual(res.status, 403)
      assert.strictEqual(res.body._tag, "Forbidden")
      assert.strictEqual((yield* api.get(`/api/opportunities/${created.id}`, { as: "u-tom" })).status, 200)
    }))

  it.effect("answers 404 for another Workspace's Opportunity on every endpoint, and changes nothing", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      const path = `/api/opportunities/${created.id}`
      const { id, workspaceId, stageId, createdBy, createdAt, updatedAt, ...input } = created

      // Even an Admin of the other Workspace can't reach it.
      const attempts = [
        yield* api.get(path, { as: "u-anna" }),
        yield* api.request("PUT", path, { as: "u-anna", body: { ...input, name: "Hijacked" } }),
        yield* api.request("DELETE", path, { as: "u-anna" })
      ]
      for (const res of attempts) {
        assert.strictEqual(res.status, 404)
        assert.deepStrictEqual(res.body, { _tag: "NotFound", entity: "Opportunity", id })
      }
      assert.notInclude((yield* api.get("/api/opportunities", { as: "u-anna" })).body.map((o: any) => o.id), id)
      assert.deepStrictEqual((yield* api.get(path, { as: "u-tom" })).body, created)
    }))

  it.effect("answers 404 for an unknown Opportunity id", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const created = yield* create(api, "u-tom")
      const { id, workspaceId, stageId, createdBy, createdAt, updatedAt, ...input } = created
      assert.strictEqual((yield* api.get("/api/opportunities/op-nope", { as: "u-tom" })).status, 404)
      assert.strictEqual(
        (yield* api.request("PUT", "/api/opportunities/op-nope", { as: "u-tom", body: input })).status,
        404
      )
      assert.strictEqual((yield* api.request("DELETE", "/api/opportunities/op-nope", { as: "u-tom" })).status, 404)
    }))

  it.effect("rejects every Opportunity endpoint with 401 without an acting User", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      assert.strictEqual((yield* api.get("/api/opportunities")).status, 401)
      assert.strictEqual((yield* api.request("POST", "/api/opportunities", { body: newOpportunity() })).status, 401)
    }))
})

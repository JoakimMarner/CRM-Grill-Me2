import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { TestApi } from "../support/TestApi.ts"

// Seeded Harbour & Pine Ltd: Oliver is its Admin, Tom an ordinary User. Its
// Contact Roles are the default seven, Stakeholder first.
const ADMIN = "u-oliver"
const STAKEHOLDER = "cr-ws-harbour-stakeholder"
const CHAMPION = "cr-ws-harbour-champion"
const NORDLICHT_CHAMPION = "cr-ws-nordlicht-champion"

const roles = (api: TestApi, as = "u-tom") =>
  Effect.map(api.get("/api/contact-roles", { as }), (res) => res.body as Array<any>)
const nameOf = (api: TestApi, id: string) => Effect.map(roles(api), (list) => list.find((r) => r.id === id)?.name)

const addRole = (api: TestApi, name: string, as = ADMIN) =>
  api.request("POST", "/api/contact-roles", { as, body: { name } })
const renameRole = (api: TestApi, id: string, name: string, as = ADMIN) =>
  api.request("PUT", `/api/contact-roles/${id}`, { as, body: { name } })
const setActive = (api: TestApi, id: string, active: boolean, as = ADMIN) =>
  api.request("PUT", `/api/contact-roles/${id}/active`, { as, body: { active } })

describe("Contact Role settings", () => {
  it.effect("lets an Admin add an active, non-default Contact Role at the end of the list", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* addRole(api, "  Procurement  ")

      assert.strictEqual(res.status, 201, JSON.stringify(res.body))
      assert.strictEqual(res.body.name, "Procurement")
      assert.strictEqual(res.body.workspaceId, "ws-harbour")
      assert.isTrue(res.body.active)
      assert.isFalse(res.body.isDefault)
      assert.strictEqual(res.body.createdAt, "2026-03-15T12:00:00.000Z")
      assert.strictEqual(res.body.updatedAt, "2026-03-15T12:00:00.000Z")
      assert.deepStrictEqual((yield* roles(api)).at(-1), res.body)
    }))

  it.effect("refuses to add a name already in the Workspace, ignoring case and spaces, with 409", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const before = yield* roles(api)
      const res = yield* addRole(api, " champion ")

      assert.strictEqual(res.status, 409, JSON.stringify(res.body))
      assert.deepStrictEqual(res.body, { _tag: "ContactRoleNameTaken", name: "champion" })
      assert.deepStrictEqual(yield* roles(api), before)
    }))

  it.effect("refuses to add the name of an Inactive Contact Role with 409", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      assert.strictEqual((yield* setActive(api, CHAMPION, false)).status, 200)
      assert.strictEqual((yield* addRole(api, "Champion")).status, 409)
    }))

  it.effect("allows a name another Workspace already uses", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      assert.strictEqual((yield* addRole(api, "Procurement", "u-anna")).status, 201)
      assert.strictEqual((yield* addRole(api, "Procurement")).status, 201)
    }))

  it.effect("rejects a blank name with 400", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      assert.strictEqual((yield* addRole(api, "   ")).status, 400)
    }))

  it.effect("lets an Admin rename a Contact Role, keeping its place and links", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const before = yield* roles(api)
      const linksBefore = (yield* api.get("/api/contacts/ct-hp-niamh-kelly/opportunities", { as: "u-tom" })).body
      const res = yield* renameRole(api, CHAMPION, " Sponsor ")

      assert.strictEqual(res.status, 200, JSON.stringify(res.body))
      assert.strictEqual(res.body.name, "Sponsor")
      assert.deepStrictEqual(
        yield* roles(api),
        before.map((r) => (r.id === CHAMPION ? { ...r, name: "Sponsor", updatedAt: "2026-03-15T12:00:00.000Z" } : r))
      )
      assert.deepStrictEqual(
        (yield* api.get("/api/contacts/ct-hp-niamh-kelly/opportunities", { as: "u-tom" })).body,
        linksBefore
      )
    }))

  it.effect("lets a rename change only the case of its own name", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* renameRole(api, CHAMPION, "CHAMPION")
      assert.strictEqual(res.status, 200, JSON.stringify(res.body))
      assert.strictEqual(yield* nameOf(api, CHAMPION), "CHAMPION")
    }))

  it.effect("refuses to rename to another Contact Role's name with 409", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* renameRole(api, CHAMPION, "end user")
      assert.strictEqual(res.status, 409, JSON.stringify(res.body))
      assert.deepStrictEqual(res.body, { _tag: "ContactRoleNameTaken", name: "end user" })
      assert.strictEqual(yield* nameOf(api, CHAMPION), "Champion")
    }))

  it.effect("lets an Admin rename Stakeholder", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      assert.strictEqual((yield* renameRole(api, STAKEHOLDER, "Participant")).status, 200)
      assert.strictEqual(yield* nameOf(api, STAKEHOLDER), "Participant")
    }))

  it.effect("deactivates and reactivates a Contact Role; it stays in the list either way", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const before = yield* roles(api)

      const off = yield* setActive(api, CHAMPION, false)
      assert.strictEqual(off.status, 200, JSON.stringify(off.body))
      assert.isFalse(off.body.active)
      assert.deepStrictEqual(
        yield* roles(api),
        before.map((r) => (r.id === CHAMPION ? { ...r, active: false, updatedAt: "2026-03-15T12:00:00.000Z" } : r))
      )

      const on = yield* setActive(api, CHAMPION, true)
      assert.strictEqual(on.status, 200, JSON.stringify(on.body))
      assert.deepStrictEqual(
        yield* roles(api),
        before.map((r) => (r.id === CHAMPION ? { ...r, updatedAt: "2026-03-15T12:00:00.000Z" } : r))
      )
    }))

  it.effect("refuses to deactivate Stakeholder with 409", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* setActive(api, STAKEHOLDER, false)
      assert.strictEqual(res.status, 409, JSON.stringify(res.body))
      assert.deepStrictEqual(res.body, { _tag: "StakeholderNotDeactivatable", contactRoleId: STAKEHOLDER })
      assert.isTrue((yield* roles(api)).find((r) => r.id === STAKEHOLDER).active)
      assert.strictEqual((yield* setActive(api, STAKEHOLDER, true)).status, 200)
    }))

  for (const [what, attempt] of [
    ["rename", (api: TestApi, id: string) => renameRole(api, id, "Sponsor")],
    ["deactivate", (api: TestApi, id: string) => setActive(api, id, false)]
  ] as const) {
    it.effect(`answers 404 to ${what} an unknown or other Workspace's Contact Role`, () =>
      Effect.gen(function*() {
        const api = yield* TestApi.make()
        for (const id of ["cr-unknown", NORDLICHT_CHAMPION]) {
          const res = yield* attempt(api, id)
          assert.strictEqual(res.status, 404, JSON.stringify(res.body))
          assert.deepStrictEqual(res.body, { _tag: "NotFound", entity: "ContactRole", id })
        }
        assert.strictEqual((yield* roles(api, "u-anna")).find((r) => r.id === NORDLICHT_CHAMPION).name, "Champion")
      }))
  }
})

describe("Contact Role settings are Admin only", () => {
  const attempts = [
    ["add a Contact Role", (api: TestApi, as: string) => addRole(api, "Procurement", as)],
    ["add a duplicate Contact Role", (api: TestApi, as: string) => addRole(api, "Champion", as)],
    ["rename a Contact Role", (api: TestApi, as: string) => renameRole(api, CHAMPION, "Sponsor", as)],
    ["rename an unknown Contact Role", (api: TestApi, as: string) => renameRole(api, "cr-unknown", "Sponsor", as)],
    ["deactivate a Contact Role", (api: TestApi, as: string) => setActive(api, CHAMPION, false, as)],
    ["deactivate Stakeholder", (api: TestApi, as: string) => setActive(api, STAKEHOLDER, false, as)],
    ["reactivate a Contact Role", (api: TestApi, as: string) => setActive(api, CHAMPION, true, as)]
  ] as const
  for (const [what, attempt] of attempts) {
    it.effect(`refuses an ordinary User who tries to ${what} with 403 and changes nothing`, () =>
      Effect.gen(function*() {
        const api = yield* TestApi.make()
        const before = yield* roles(api)
        const res = yield* attempt(api, "u-tom")
        assert.strictEqual(res.status, 403, JSON.stringify(res.body))
        assert.strictEqual(res.body._tag, "Forbidden")
        assert.deepStrictEqual(yield* roles(api), before)
      }))
  }

  it.effect("rejects configuration without an acting User with 401", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      assert.strictEqual((yield* api.request("POST", "/api/contact-roles", { body: { name: "X" } })).status, 401)
    }))
})

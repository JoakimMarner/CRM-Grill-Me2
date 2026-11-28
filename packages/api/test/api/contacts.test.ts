import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { TestApi } from "../support/TestApi.ts"

// Seeded Companies used below (see seed.ts):
// Harbour:   "co-hp-bristol-boatworks" (by Grace), "co-hp-dover-freight" (by Tom).
// Nordlicht: "co-nl-alpenblick" (by Lukas).
const BRISTOL = "co-hp-bristol-boatworks"
const DOVER = "co-hp-dover-freight"
const ALPENBLICK = "co-nl-alpenblick"

describe("contacts", () => {
  it.effect("creates a Contact at a Company of the acting User's Workspace, with them as its Creator", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const created = yield* api.request("POST", "/api/contacts", {
        as: "u-tom",
        body: {
          firstName: "Ada",
          lastName: "Lovelace",
          email: "ada@bristol.example",
          phone: "+44 117 000",
          jobTitle: "Head of Engineering",
          companyId: BRISTOL
        }
      })

      assert.strictEqual(created.status, 201)
      const { id, ...rest } = created.body
      assert.deepStrictEqual(rest, {
        workspaceId: "ws-harbour",
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@bristol.example",
        phone: "+44 117 000",
        jobTitle: "Head of Engineering",
        companyId: BRISTOL,
        createdBy: "u-tom",
        createdAt: "2026-03-15T12:00:00.000Z",
        updatedAt: "2026-03-15T12:00:00.000Z"
      })

      const fetched = yield* api.get(`/api/contacts/${id}`, { as: "u-grace" })
      assert.strictEqual(fetched.status, 200)
      assert.deepStrictEqual(fetched.body, created.body)
      const listed = yield* api.get("/api/contacts", { as: "u-oliver" })
      assert.include(listed.body.map((c: any) => c.id), id)
    }))

  it.effect("rejects a Contact without a last name or a Company with 400", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const bodies = [
        { firstName: "Nameless", companyId: BRISTOL },
        { firstName: "Nameless", lastName: "", companyId: BRISTOL },
        { firstName: "Nameless", lastName: "  ", companyId: BRISTOL },
        { firstName: "Nameless", lastName: "Homeless" }
      ]
      for (const body of bodies) {
        const res = yield* api.request("POST", "/api/contacts", { as: "u-tom", body })
        assert.strictEqual(res.status, 400, JSON.stringify(body))
      }
      const listed = yield* api.get("/api/contacts", { as: "u-tom" })
      assert.notInclude(listed.body.map((c: any) => c.firstName), "Nameless")
    }))

  it.effect("rejects a Contact at an unknown Company or another Workspace's Company with 404", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      for (const companyId of ["co-nope", ALPENBLICK]) {
        const res = yield* api.request("POST", "/api/contacts", {
          as: "u-tom",
          body: { lastName: "Stray", companyId }
        })
        assert.strictEqual(res.status, 404)
        assert.deepStrictEqual(res.body, { _tag: "NotFound", entity: "Company", id: companyId })
      }
      const listed = yield* api.get("/api/contacts", { as: "u-tom" })
      assert.notInclude(listed.body.map((c: any) => c.lastName), "Stray")
    }))

  it.effect("lists only the acting User's Workspace's Contacts", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* api.get("/api/contacts", { as: "u-grace" })

      assert.strictEqual(res.status, 200)
      assert.isAbove(res.body.length, 2)
      for (const contact of res.body) assert.strictEqual(contact.workspaceId, "ws-harbour")
    }))

  it.effect("lists a Company's Contacts, and 404s for another Workspace's Company", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const created = yield* api.request("POST", "/api/contacts", {
        as: "u-tom",
        body: { lastName: "Pike", companyId: DOVER }
      })

      const res = yield* api.get(`/api/companies/${DOVER}/contacts`, { as: "u-grace" })
      assert.strictEqual(res.status, 200)
      assert.include(res.body.map((c: any) => c.id), created.body.id)
      for (const contact of res.body) assert.strictEqual(contact.companyId, DOVER)

      const other = yield* api.get(`/api/companies/${ALPENBLICK}/contacts`, { as: "u-grace" })
      assert.strictEqual(other.status, 404)
      assert.deepStrictEqual(other.body, { _tag: "NotFound", entity: "Company", id: ALPENBLICK })
    }))

  it.effect("lets any User edit any Contact, moving it to another Company and keeping its Creator", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const created = yield* api.request("POST", "/api/contacts", {
        as: "u-grace",
        body: { firstName: "Ada", lastName: "Lovelace", jobTitle: "Engineer", companyId: BRISTOL }
      })
      const path = `/api/contacts/${created.body.id}`

      // Tom edits a Contact Grace created; omitting a field clears it.
      const res = yield* api.request("PUT", path, {
        as: "u-tom",
        body: { firstName: "Ada", lastName: "King", email: "ada@dover.example", companyId: DOVER }
      })

      assert.strictEqual(res.status, 200)
      assert.deepStrictEqual(res.body, {
        id: created.body.id,
        workspaceId: "ws-harbour",
        firstName: "Ada",
        lastName: "King",
        email: "ada@dover.example",
        companyId: DOVER,
        createdBy: "u-grace",
        createdAt: "2026-03-15T12:00:00.000Z",
        updatedAt: "2026-03-15T12:00:00.000Z"
      })
      assert.deepStrictEqual((yield* api.get(path, { as: "u-tom" })).body, res.body)
      const atBristol = yield* api.get(`/api/companies/${BRISTOL}/contacts`, { as: "u-tom" })
      assert.notInclude(atBristol.body.map((c: any) => c.id), created.body.id)
      const atDover = yield* api.get(`/api/companies/${DOVER}/contacts`, { as: "u-tom" })
      assert.include(atDover.body.map((c: any) => c.id), created.body.id)
    }))

  it.effect("rejects an edit that removes the last name, or moves the Contact out of the Workspace", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const created = yield* api.request("POST", "/api/contacts", {
        as: "u-tom",
        body: { lastName: "Stays", companyId: DOVER }
      })
      const path = `/api/contacts/${created.body.id}`

      const noName = yield* api.request("PUT", path, { as: "u-tom", body: { lastName: "", companyId: DOVER } })
      assert.strictEqual(noName.status, 400)
      const noCompany = yield* api.request("PUT", path, { as: "u-tom", body: { lastName: "Stays" } })
      assert.strictEqual(noCompany.status, 400)
      const elsewhere = yield* api.request("PUT", path, {
        as: "u-tom",
        body: { lastName: "Stays", companyId: ALPENBLICK }
      })
      assert.strictEqual(elsewhere.status, 404)
      assert.deepStrictEqual(elsewhere.body, { _tag: "NotFound", entity: "Company", id: ALPENBLICK })

      assert.deepStrictEqual((yield* api.get(path, { as: "u-tom" })).body, created.body)
    }))

  it.effect("lets the Creator delete their Contact", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const created = yield* api.request("POST", "/api/contacts", { as: "u-tom", body: { lastName: "Brief", companyId: DOVER } })
      const path = `/api/contacts/${created.body.id}`

      assert.strictEqual((yield* api.request("DELETE", path, { as: "u-tom" })).status, 204)
      assert.strictEqual((yield* api.get(path, { as: "u-tom" })).status, 404)
    }))

  it.effect("lets an Admin delete a Contact someone else created", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const created = yield* api.request("POST", "/api/contacts", { as: "u-tom", body: { lastName: "Brief", companyId: DOVER } })
      const path = `/api/contacts/${created.body.id}`

      assert.strictEqual((yield* api.request("DELETE", path, { as: "u-oliver" })).status, 204)
      assert.strictEqual((yield* api.get(path, { as: "u-oliver" })).status, 404)
    }))

  it.effect("refuses with 403 when an ordinary User deletes someone else's Contact", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const created = yield* api.request("POST", "/api/contacts", { as: "u-tom", body: { lastName: "Kept", companyId: DOVER } })
      const path = `/api/contacts/${created.body.id}`

      const res = yield* api.request("DELETE", path, { as: "u-grace" })
      assert.strictEqual(res.status, 403)
      assert.strictEqual(res.body._tag, "Forbidden")
      assert.strictEqual((yield* api.get(path, { as: "u-grace" })).status, 200)
    }))

  it.effect("answers 404 for another Workspace's Contact on every endpoint, and changes nothing", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const created = yield* api.request("POST", "/api/contacts", {
        as: "u-lukas",
        body: { lastName: "Private", companyId: ALPENBLICK }
      })
      const path = `/api/contacts/${created.body.id}`

      // Even an Admin of the other Workspace can't reach it, even with a valid Company of their own.
      const attempts = [
        yield* api.get(path, { as: "u-oliver" }),
        yield* api.request("PUT", path, { as: "u-oliver", body: { lastName: "Hijacked", companyId: DOVER } }),
        yield* api.request("DELETE", path, { as: "u-oliver" })
      ]
      for (const res of attempts) {
        assert.strictEqual(res.status, 404)
        assert.deepStrictEqual(res.body, { _tag: "NotFound", entity: "Contact", id: created.body.id })
      }
      assert.notInclude((yield* api.get("/api/contacts", { as: "u-oliver" })).body.map((c: any) => c.id), created.body.id)
      assert.deepStrictEqual((yield* api.get(path, { as: "u-lukas" })).body, created.body)
    }))
})

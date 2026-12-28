import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { TestApi } from "../support/TestApi.ts"

// Seeded Companies used below (see seed.ts):
// Nordlicht: "co-nl-alpenblick" created by Lukas (u-lukas).
// Harbour:   "co-hp-bristol-boatworks" created by Grace (u-grace).
const NORDLICHT_COMPANY = "co-nl-alpenblick"
const HARBOUR_COMPANY = "co-hp-bristol-boatworks"

describe("companies", () => {
  it.effect("lists only the acting User's Workspace's Companies", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* api.get("/api/companies", { as: "u-tom" })

      assert.strictEqual(res.status, 200)
      assert.isAbove(res.body.length, 2)
      assert.include(res.body.map((c: any) => c.id), HARBOUR_COMPANY)
      assert.notInclude(res.body.map((c: any) => c.id), NORDLICHT_COMPANY)
      for (const company of res.body) assert.strictEqual(company.workspaceId, "ws-harbour")
    }))

  it.effect("rejects listing with 401 without an acting User", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      assert.strictEqual((yield* api.get("/api/companies")).status, 401)
    }))

  it.effect("creates a Company in the acting User's Workspace, with them as its Creator", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const created = yield* api.request("POST", "/api/companies", {
        as: "u-tom",
        body: { name: "Thames Robotics", website: "https://thames.example", industry: "Robotics", city: "Reading" }
      })

      assert.strictEqual(created.status, 201)
      const { id, ...rest } = created.body
      assert.deepStrictEqual(rest, {
        workspaceId: "ws-harbour",
        name: "Thames Robotics",
        website: "https://thames.example",
        industry: "Robotics",
        city: "Reading",
        createdBy: "u-tom",
        createdAt: "2026-03-15T12:00:00.000Z",
        updatedAt: "2026-03-15T12:00:00.000Z"
      })

      const fetched = yield* api.get(`/api/companies/${id}`, { as: "u-grace" })
      assert.strictEqual(fetched.status, 200)
      assert.deepStrictEqual(fetched.body, created.body)
      const listed = yield* api.get("/api/companies", { as: "u-oliver" })
      assert.include(listed.body.map((c: any) => c.id), id)
    }))

  it.effect("rejects a Company without a name with 400", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      for (const body of [{ city: "Leeds" }, { name: "" }, { name: "   " }, { name: 42 }]) {
        const res = yield* api.request("POST", "/api/companies", { as: "u-tom", body })
        assert.strictEqual(res.status, 400, JSON.stringify(body))
      }
      const listed = yield* api.get("/api/companies", { as: "u-tom" })
      assert.notInclude(listed.body.map((c: any) => c.city), "Leeds")
    }))

  it.effect("lets any User edit any Company, replacing its fields and keeping its Creator", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const seeded = yield* api.get(`/api/companies/${HARBOUR_COMPANY}`, { as: "u-tom" })
      // Tom edits a Company Grace created; omitting a field clears it.
      const res = yield* api.request("PUT", `/api/companies/${HARBOUR_COMPANY}`, {
        as: "u-tom",
        body: { name: "Bristol Boatworks & Sons", industry: "Shipbuilding", city: "Bristol" }
      })

      assert.strictEqual(res.status, 200)
      assert.deepStrictEqual(res.body, {
        id: HARBOUR_COMPANY,
        workspaceId: "ws-harbour",
        name: "Bristol Boatworks & Sons",
        industry: "Shipbuilding",
        city: "Bristol",
        createdBy: "u-grace",
        createdAt: seeded.body.createdAt,
        updatedAt: "2026-03-15T12:00:00.000Z"
      })
      assert.deepStrictEqual((yield* api.get(`/api/companies/${HARBOUR_COMPANY}`, { as: "u-tom" })).body, res.body)
    }))

  it.effect("rejects an edit that removes the name with 400, leaving the Company unchanged", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const before = yield* api.get(`/api/companies/${HARBOUR_COMPANY}`, { as: "u-tom" })
      const res = yield* api.request("PUT", `/api/companies/${HARBOUR_COMPANY}`, { as: "u-tom", body: { name: "" } })

      assert.strictEqual(res.status, 400)
      assert.deepStrictEqual((yield* api.get(`/api/companies/${HARBOUR_COMPANY}`, { as: "u-tom" })).body, before.body)
    }))

  // Seeded Companies have Contacts, so the delete tests use a Company with none.
  const createEmptyCompany = (api: TestApi, as: string) =>
    Effect.map(
      api.request("POST", "/api/companies", { as, body: { name: "Short-lived Ltd" } }),
      (res) => `/api/companies/${res.body.id}`
    )

  it.effect("lets the Creator delete their Company", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const path = yield* createEmptyCompany(api, "u-grace")
      const res = yield* api.request("DELETE", path, { as: "u-grace" })

      assert.strictEqual(res.status, 204)
      assert.strictEqual((yield* api.get(path, { as: "u-grace" })).status, 404)
    }))

  it.effect("lets an Admin delete a Company someone else created", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const path = yield* createEmptyCompany(api, "u-grace")
      const res = yield* api.request("DELETE", path, { as: "u-oliver" })

      assert.strictEqual(res.status, 204)
      assert.strictEqual((yield* api.get(path, { as: "u-oliver" })).status, 404)
    }))

  it.effect("refuses with 403 when an ordinary User deletes someone else's Company", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const path = yield* createEmptyCompany(api, "u-grace")
      const res = yield* api.request("DELETE", path, { as: "u-tom" })

      assert.strictEqual(res.status, 403)
      assert.strictEqual(res.body._tag, "Forbidden")
      assert.strictEqual((yield* api.get(path, { as: "u-tom" })).status, 200)
    }))

  it.effect("blocks deleting a Company that still has Contacts with 409 and the count, even for an Admin", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const path = yield* createEmptyCompany(api, "u-grace")
      const companyId = path.split("/").pop()
      for (const lastName of ["Fox", "Hart"]) {
        yield* api.request("POST", "/api/contacts", { as: "u-tom", body: { lastName, companyId } })
      }

      for (const as of ["u-grace", "u-oliver"]) {
        const res = yield* api.request("DELETE", path, { as })
        assert.strictEqual(res.status, 409)
        assert.strictEqual(res.body._tag, "CompanyHasDependants")
        assert.strictEqual(res.body.contacts, 2)
      }
      assert.strictEqual((yield* api.get(path, { as: "u-grace" })).status, 200)
    }))

  it.effect("allows deleting a Company once its Contacts are gone", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const path = yield* createEmptyCompany(api, "u-grace")
      const companyId = path.split("/").pop()
      const contact = yield* api.request("POST", "/api/contacts", { as: "u-grace", body: { lastName: "Fox", companyId } })
      assert.strictEqual((yield* api.request("DELETE", path, { as: "u-grace" })).status, 409)

      yield* api.request("DELETE", `/api/contacts/${contact.body.id}`, { as: "u-grace" })
      assert.strictEqual((yield* api.request("DELETE", path, { as: "u-grace" })).status, 204)
    }))

  it.effect("refuses an ordinary User with 403, not 409, on someone else's Company with Contacts", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const res = yield* api.request("DELETE", `/api/companies/${HARBOUR_COMPANY}`, { as: "u-tom" })

      assert.strictEqual(res.status, 403)
      assert.strictEqual(res.body._tag, "Forbidden")
    }))

  it.effect("refuses with 409 and the counts to delete a Company that still has Opportunities", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const company = (yield* api.request("POST", "/api/companies", { as: "u-tom", body: { name: "Thames Robotics" } }))
        .body
      const opportunityIds: Array<string> = []
      for (const name of ["Arm upgrade", "Service plan"]) {
        const res = yield* api.request("POST", "/api/opportunities", {
          as: "u-grace",
          body: {
            name,
            amount: 50_000,
            expectedCloseDate: "2026-04-30",
            stageId: "st-ws-harbour-qualify",
            companyId: company.id
          }
        })
        opportunityIds.push(res.body.id)
      }

      // Even the Creator, and even an Admin, are blocked.
      for (const as of ["u-tom", "u-oliver"]) {
        const res = yield* api.request("DELETE", `/api/companies/${company.id}`, { as })
        assert.strictEqual(res.status, 409)
        assert.strictEqual(res.body._tag, "CompanyHasDependants")
        assert.strictEqual(res.body.opportunities, 2)
        assert.strictEqual(res.body.contacts, 0)
      }
      assert.strictEqual((yield* api.get(`/api/companies/${company.id}`, { as: "u-tom" })).status, 200)

      // Once its Opportunities are gone, it can be deleted.
      for (const id of opportunityIds) yield* api.request("DELETE", `/api/opportunities/${id}`, { as: "u-grace" })
      assert.strictEqual((yield* api.request("DELETE", `/api/companies/${company.id}`, { as: "u-tom" })).status, 204)
    }))

  it.effect("still refuses an ordinary User with 403, not 409, for someone else's Company with Opportunities", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      yield* api.request("POST", "/api/opportunities", {
        as: "u-tom",
        body: {
          name: "Hull survey",
          amount: 1,
          expectedCloseDate: "2026-04-30",
          stageId: "st-ws-harbour-qualify",
          companyId: HARBOUR_COMPANY
        }
      })
      assert.strictEqual((yield* api.request("DELETE", `/api/companies/${HARBOUR_COMPANY}`, { as: "u-tom" })).status, 403)
    }))

  it.effect("answers 404 for another Workspace's Company on every endpoint, and changes nothing", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const before = yield* api.get(`/api/companies/${NORDLICHT_COMPANY}`, { as: "u-anna" })
      const path = `/api/companies/${NORDLICHT_COMPANY}`

      // Even an Admin of the other Workspace can't reach it.
      const attempts = [
        yield* api.get(path, { as: "u-oliver" }),
        yield* api.request("PUT", path, { as: "u-oliver", body: { name: "Hijacked" } }),
        yield* api.request("DELETE", path, { as: "u-oliver" })
      ]
      for (const res of attempts) {
        assert.strictEqual(res.status, 404)
        assert.deepStrictEqual(res.body, { _tag: "NotFound", entity: "Company", id: NORDLICHT_COMPANY })
      }
      assert.deepStrictEqual((yield* api.get(path, { as: "u-anna" })).body, before.body)
    }))

  it.effect("answers 404 for an unknown Company id", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      assert.strictEqual((yield* api.get("/api/companies/co-nope", { as: "u-tom" })).status, 404)
      assert.strictEqual(
        (yield* api.request("PUT", "/api/companies/co-nope", { as: "u-tom", body: { name: "X" } })).status,
        404
      )
      assert.strictEqual((yield* api.request("DELETE", "/api/companies/co-nope", { as: "u-tom" })).status, 404)
    }))
})

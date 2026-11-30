import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { type TestApi, TestApi as Harness } from "../support/TestApi.ts"

// Seeded Harbour records (see seed.ts): Bristol Boatworks has no Opportunities and
// the Contacts James Carter and Sophie Turner; Dover Freight has Emma Walsh.
const BRISTOL = "co-hp-bristol-boatworks"
const DOVER = "co-hp-dover-freight"
const JAMES = "ct-hp-james-carter"
const SOPHIE = "ct-hp-sophie-turner"
const EMMA = "ct-hp-emma-walsh"
const STAKEHOLDER = "cr-ws-harbour-stakeholder"
const CHAMPION = "cr-ws-harbour-champion"
const END_USER = "cr-ws-harbour-end-user"

/** Creates an Opportunity at `companyId` as Tom and returns its id. */
const createOpportunity = (api: TestApi, companyId = BRISTOL) =>
  Effect.map(
    api.request("POST", "/api/opportunities", {
      as: "u-tom",
      body: {
        name: "Fleet refit",
        amount: 1_000_000,
        expectedCloseDate: "2026-05-31",
        stageId: "st-ws-harbour-qualify",
        companyId
      }
    }),
    (res) => {
      assert.strictEqual(res.status, 201, JSON.stringify(res.body))
      return res.body.id as string
    }
  )

const link = (api: TestApi, opportunityId: string, body: Record<string, unknown>, as = "u-tom") =>
  api.request("POST", `/api/opportunities/${opportunityId}/contacts`, { as, body })

/** The Opportunity's links as `contactId -> contactRoleId`. */
const rolesOn = (api: TestApi, opportunityId: string) =>
  Effect.map(api.get(`/api/opportunities/${opportunityId}/contacts`, { as: "u-grace" }), (res) => {
    assert.strictEqual(res.status, 200, JSON.stringify(res.body))
    return Object.fromEntries(res.body.map((l: any) => [l.contactId, l.contactRoleId]))
  })

describe("contacts on opportunities", () => {
  it.effect("links a Contact of the Opportunity's Company as Stakeholder by default", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const opportunityId = yield* createOpportunity(api)

      const res = yield* link(api, opportunityId, { contactId: JAMES })

      assert.strictEqual(res.status, 201)
      const { id, ...rest } = res.body
      assert.match(id, /^oc-/)
      assert.deepStrictEqual(rest, {
        workspaceId: "ws-harbour",
        opportunityId,
        contactId: JAMES,
        contactRoleId: STAKEHOLDER,
        createdAt: "2026-03-15T12:00:00.000Z",
        updatedAt: "2026-03-15T12:00:00.000Z"
      })
      assert.deepStrictEqual(yield* rolesOn(api, opportunityId), { [JAMES]: STAKEHOLDER })
    }))

  it.effect("refuses with 409 to link a Contact of another Company, linking nothing", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const opportunityId = yield* createOpportunity(api, BRISTOL)

      const res = yield* link(api, opportunityId, { contactId: EMMA })

      assert.strictEqual(res.status, 409)
      assert.deepStrictEqual(res.body, { _tag: "ContactNotAtCompany", contactId: EMMA, companyId: BRISTOL })
      assert.deepStrictEqual(yield* rolesOn(api, opportunityId), {})
    }))

  it.effect("links a Contact to an Opportunity at most once (409 the second time)", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const opportunityId = yield* createOpportunity(api)
      assert.strictEqual((yield* link(api, opportunityId, { contactId: JAMES, contactRoleId: CHAMPION })).status, 201)

      const again = yield* link(api, opportunityId, { contactId: JAMES })

      assert.strictEqual(again.status, 409)
      assert.deepStrictEqual(again.body, { _tag: "ContactAlreadyLinked", contactId: JAMES, opportunityId })
      assert.deepStrictEqual(yield* rolesOn(api, opportunityId), { [JAMES]: CHAMPION })
    }))

  it.effect("changes a linked Contact's Contact Role on one Opportunity only", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const first = yield* createOpportunity(api)
      const second = yield* createOpportunity(api)
      yield* link(api, first, { contactId: JAMES })
      yield* link(api, second, { contactId: JAMES })

      const res = yield* api.request("PUT", `/api/opportunities/${first}/contacts/${JAMES}`, {
        as: "u-grace",
        body: { contactRoleId: CHAMPION }
      })
      yield* api.request("PUT", `/api/opportunities/${second}/contacts/${JAMES}`, {
        as: "u-grace",
        body: { contactRoleId: END_USER }
      })

      assert.strictEqual(res.status, 200)
      assert.include(res.body, {
        workspaceId: "ws-harbour",
        opportunityId: first,
        contactId: JAMES,
        contactRoleId: CHAMPION,
        updatedAt: "2026-03-15T12:00:00.000Z"
      })
      assert.deepStrictEqual(yield* rolesOn(api, first), { [JAMES]: CHAMPION })
      assert.deepStrictEqual(yield* rolesOn(api, second), { [JAMES]: END_USER })
      const contactLinks = yield* api.get(`/api/contacts/${JAMES}/opportunities`, { as: "u-tom" })
      assert.strictEqual(contactLinks.status, 200)
      assert.deepStrictEqual(
        Object.fromEntries(contactLinks.body.map((l: any) => [l.opportunityId, l.contactRoleId])),
        { [first]: CHAMPION, [second]: END_USER }
      )
    }))

  it.effect("unlinks a Contact, leaving the other links", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const opportunityId = yield* createOpportunity(api)
      yield* link(api, opportunityId, { contactId: JAMES })
      yield* link(api, opportunityId, { contactId: SOPHIE })

      const res = yield* api.request("DELETE", `/api/opportunities/${opportunityId}/contacts/${JAMES}`, { as: "u-grace" })

      assert.strictEqual(res.status, 204)
      assert.deepStrictEqual(yield* rolesOn(api, opportunityId), { [SOPHIE]: STAKEHOLDER })
      const again = yield* api.request("DELETE", `/api/opportunities/${opportunityId}/contacts/${JAMES}`, {
        as: "u-grace"
      })
      assert.strictEqual(again.status, 404)
    }))

  it.effect("deleting a Contact removes its links", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const opportunityId = yield* createOpportunity(api)
      yield* link(api, opportunityId, { contactId: JAMES })
      yield* link(api, opportunityId, { contactId: SOPHIE })

      // James was created by Grace.
      assert.strictEqual((yield* api.request("DELETE", `/api/contacts/${JAMES}`, { as: "u-grace" })).status, 204)

      assert.deepStrictEqual(yield* rolesOn(api, opportunityId), { [SOPHIE]: STAKEHOLDER })
    }))

  it.effect("moving a Contact to another Company removes its links to the old Company's Opportunities", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const atBristol = yield* createOpportunity(api, BRISTOL)
      const atDover = yield* createOpportunity(api, DOVER)
      yield* link(api, atBristol, { contactId: JAMES })
      yield* link(api, atBristol, { contactId: SOPHIE })

      const moved = yield* api.request("PUT", `/api/contacts/${JAMES}`, {
        as: "u-tom",
        body: { firstName: "James", lastName: "Carter", companyId: DOVER }
      })
      assert.strictEqual(moved.status, 200)

      assert.deepStrictEqual(yield* rolesOn(api, atBristol), { [SOPHIE]: STAKEHOLDER })
      // Now at Dover, James can be linked there.
      assert.strictEqual((yield* link(api, atDover, { contactId: JAMES })).status, 201)
    }))

  it.effect("editing a Contact without moving it keeps its links", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const opportunityId = yield* createOpportunity(api)
      yield* link(api, opportunityId, { contactId: JAMES, contactRoleId: CHAMPION })

      yield* api.request("PUT", `/api/contacts/${JAMES}`, {
        as: "u-tom",
        body: { firstName: "Jim", lastName: "Carter", companyId: BRISTOL }
      })

      assert.deepStrictEqual(yield* rolesOn(api, opportunityId), { [JAMES]: CHAMPION })
    }))

  it.effect("changing an Opportunity's Company removes its links to Contacts not at the new Company", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const opportunityId = yield* createOpportunity(api, BRISTOL)
      const other = yield* createOpportunity(api, BRISTOL)
      yield* link(api, opportunityId, { contactId: JAMES })
      yield* link(api, other, { contactId: JAMES })

      const res = yield* api.request("PUT", `/api/opportunities/${opportunityId}`, {
        as: "u-grace",
        body: { name: "Fleet refit", amount: 1_000_000, expectedCloseDate: "2026-05-31", ownerId: "u-tom", companyId: DOVER }
      })
      assert.strictEqual(res.status, 200)

      assert.deepStrictEqual(yield* rolesOn(api, opportunityId), {})
      assert.deepStrictEqual(yield* rolesOn(api, other), { [JAMES]: STAKEHOLDER })
      assert.strictEqual((yield* link(api, opportunityId, { contactId: EMMA })).status, 201)
    }))

  it.effect("deleting an Opportunity removes its links", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const opportunityId = yield* createOpportunity(api)
      yield* link(api, opportunityId, { contactId: JAMES })

      assert.strictEqual((yield* api.request("DELETE", `/api/opportunities/${opportunityId}`, { as: "u-tom" })).status, 204)

      const links = yield* api.get(`/api/contacts/${JAMES}/opportunities`, { as: "u-tom" })
      assert.notInclude(links.body.map((l: any) => l.opportunityId), opportunityId)
    }))

  it.effect("answers 404 for another Workspace's Opportunity, Contact or Contact Role, and links nothing", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const opportunityId = yield* createOpportunity(api)
      yield* link(api, opportunityId, { contactId: JAMES })
      const nordlichtOpportunity = "op-nl-elbtal-grid"
      const cases = [
        ["GET", `/api/opportunities/${opportunityId}/contacts`, undefined],
        ["POST", `/api/opportunities/${opportunityId}/contacts`, { contactId: SOPHIE }],
        ["PUT", `/api/opportunities/${opportunityId}/contacts/${JAMES}`, { contactRoleId: CHAMPION }],
        ["DELETE", `/api/opportunities/${opportunityId}/contacts/${JAMES}`, undefined],
        ["GET", `/api/contacts/${JAMES}/opportunities`, undefined]
      ] as const
      for (const [method, path, body] of cases) {
        const res = yield* api.request(method, path, { as: "u-anna", ...(body ? { body } : {}) })
        assert.strictEqual(res.status, 404, `${method} ${path}`)
      }
      const fromNordlicht = [
        [{ contactId: "ct-nl-petra-lange" }, { entity: "Contact", id: "ct-nl-petra-lange" }],
        [{ contactId: SOPHIE, contactRoleId: "cr-ws-nordlicht-champion" }, {
          entity: "ContactRole",
          id: "cr-ws-nordlicht-champion"
        }]
      ] as const
      for (const [body, error] of fromNordlicht) {
        const res = yield* link(api, opportunityId, body)
        assert.deepStrictEqual([res.status, res.body], [404, { _tag: "NotFound", ...error }])
      }
      const onNordlicht = yield* link(api, nordlichtOpportunity, { contactId: SOPHIE })
      assert.deepStrictEqual(onNordlicht.body, { _tag: "NotFound", entity: "Opportunity", id: nordlichtOpportunity })
      assert.deepStrictEqual(yield* rolesOn(api, opportunityId), { [JAMES]: STAKEHOLDER })
    }))

  for (const as of ["u-tom", "u-anna"]) {
    it.effect(`seeds ${as}'s Workspace with links in a variety of Contact Roles, each at the Opportunity's Company`, () =>
      Effect.gen(function*() {
        const api = yield* Harness.make()
        const contacts = new Map((yield* api.get("/api/contacts", { as })).body.map((c: any) => [c.id, c.companyId]))
        const roles = new Set<string>()
        let links = 0
        for (const opportunity of (yield* api.get("/api/opportunities", { as })).body) {
          for (const l of (yield* api.get(`/api/opportunities/${opportunity.id}/contacts`, { as })).body) {
            assert.strictEqual(contacts.get(l.contactId), opportunity.companyId)
            roles.add(l.contactRoleId)
            links++
          }
        }
        assert.isAtLeast(links, 6)
        assert.isAtLeast(roles.size, 4)
      }))
  }

  it.effect("rejects every link endpoint with 401 without an acting User", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const opportunityId = "op-hp-dover-depot"
      assert.strictEqual((yield* api.get(`/api/opportunities/${opportunityId}/contacts`)).status, 401)
      assert.strictEqual(
        (yield* api.request("POST", `/api/opportunities/${opportunityId}/contacts`, { body: { contactId: EMMA } }))
          .status,
        401
      )
      assert.strictEqual((yield* api.get(`/api/contacts/${EMMA}/opportunities`)).status, 401)
    }))
})

describe("Inactive Contact Roles on links", () => {
  const deactivate = (api: TestApi, id: string) =>
    Effect.map(
      api.request("PUT", `/api/contact-roles/${id}/active`, { as: "u-oliver", body: { active: false } }),
      (res) => assert.strictEqual(res.status, 200, JSON.stringify(res.body))
    )
  const setRole = (api: TestApi, opportunityId: string, contactId: string, contactRoleId: string) =>
    api.request("PUT", `/api/opportunities/${opportunityId}/contacts/${contactId}`, {
      as: "u-tom",
      body: { contactRoleId }
    })

  it.effect("refuses with 409 to link a Contact in an Inactive Contact Role, linking nothing", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const opportunityId = yield* createOpportunity(api)
      yield* deactivate(api, CHAMPION)

      const res = yield* link(api, opportunityId, { contactId: JAMES, contactRoleId: CHAMPION })
      assert.strictEqual(res.status, 409, JSON.stringify(res.body))
      assert.deepStrictEqual(res.body, { _tag: "ContactRoleInactive", contactRoleId: CHAMPION })
      assert.deepStrictEqual(yield* rolesOn(api, opportunityId), {})
    }))

  it.effect("refuses with 409 to give a link an Inactive Contact Role, keeping its role", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const opportunityId = yield* createOpportunity(api)
      assert.strictEqual((yield* link(api, opportunityId, { contactId: JAMES })).status, 201)
      yield* deactivate(api, END_USER)

      const res = yield* setRole(api, opportunityId, JAMES, END_USER)
      assert.strictEqual(res.status, 409, JSON.stringify(res.body))
      assert.deepStrictEqual(res.body, { _tag: "ContactRoleInactive", contactRoleId: END_USER })
      assert.deepStrictEqual(yield* rolesOn(api, opportunityId), { [JAMES]: STAKEHOLDER })
    }))

  it.effect("accepts a link's own Inactive Contact Role re-sent as a no-op", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const opportunityId = yield* createOpportunity(api)
      const linked = yield* link(api, opportunityId, { contactId: JAMES, contactRoleId: CHAMPION })
      assert.strictEqual(linked.status, 201)
      yield* deactivate(api, CHAMPION)

      const res = yield* setRole(api, opportunityId, JAMES, CHAMPION)
      assert.strictEqual(res.status, 200, JSON.stringify(res.body))
      assert.deepStrictEqual(res.body, linked.body)
      assert.deepStrictEqual(yield* rolesOn(api, opportunityId), { [JAMES]: CHAMPION })
    }))

  it.effect("keeps an Inactive Contact Role on existing links until changed, and allows it again once reactivated", () =>
    Effect.gen(function*() {
      const api = yield* Harness.make()
      const opportunityId = yield* createOpportunity(api)
      assert.strictEqual((yield* link(api, opportunityId, { contactId: JAMES, contactRoleId: CHAMPION })).status, 201)
      assert.strictEqual((yield* link(api, opportunityId, { contactId: SOPHIE, contactRoleId: CHAMPION })).status, 201)
      yield* deactivate(api, CHAMPION)

      assert.deepStrictEqual(yield* rolesOn(api, opportunityId), { [JAMES]: CHAMPION, [SOPHIE]: CHAMPION })
      assert.strictEqual((yield* setRole(api, opportunityId, JAMES, END_USER)).status, 200)
      assert.deepStrictEqual(yield* rolesOn(api, opportunityId), { [JAMES]: END_USER, [SOPHIE]: CHAMPION })
      assert.strictEqual((yield* setRole(api, opportunityId, JAMES, CHAMPION)).status, 409)

      const reactivated = yield* api.request("PUT", `/api/contact-roles/${CHAMPION}/active`, {
        as: "u-oliver",
        body: { active: true }
      })
      assert.strictEqual(reactivated.status, 200)
      assert.strictEqual((yield* setRole(api, opportunityId, JAMES, CHAMPION)).status, 200)
    }))
})

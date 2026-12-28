import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { TestApi } from "../support/TestApi.ts"

// Seeded Harbour records (see seed.ts): Company "Dover Freight", its Contact
// "Emma Walsh" and Opportunity "Dover depot scheduling", all by Tom.
const DOVER = "co-hp-dover-freight"
const EMMA = "ct-hp-emma-walsh"
const DOVER_DEPOT = "op-hp-dover-depot"
const BRISTOL = "co-hp-bristol-boatworks"
// Nordlicht records, invisible to Harbour's Users.
const ALPENBLICK = "co-nl-alpenblick"
const NORDLICHT_CONTACT = "ct-nl-katrin-huber"
const ELBTAL = "op-nl-elbtal-grid"

describe("notes", () => {
  it.effect("adds a Note to a Company, authored by the acting User, and lists it", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const created = yield* api.request("POST", `/api/companies/${DOVER}/notes`, {
        as: "u-grace",
        body: { text: "Called about the depot move." }
      })

      assert.strictEqual(created.status, 201)
      const { id, ...rest } = created.body
      assert.match(id, /^nt-/)
      assert.deepStrictEqual(rest, {
        workspaceId: "ws-harbour",
        text: "Called about the depot move.",
        authorId: "u-grace",
        parentType: "company",
        parentId: DOVER,
        createdAt: "2026-03-15T12:00:00.000Z"
      })

      const listed = yield* api.get(`/api/companies/${DOVER}/notes`, { as: "u-tom" })
      assert.strictEqual(listed.status, 200)
      assert.deepStrictEqual(listed.body[0], created.body)
    }))

  it.effect("lists a record's Notes newest first, and only that record's", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      for (const text of ["first", "second", "third"]) {
        yield* api.request("POST", `/api/companies/${DOVER}/notes`, { as: "u-tom", body: { text } })
      }
      yield* api.request("POST", `/api/companies/${BRISTOL}/notes`, { as: "u-tom", body: { text: "elsewhere" } })

      const listed = yield* api.get(`/api/companies/${DOVER}/notes`, { as: "u-tom" })
      assert.deepStrictEqual(listed.body.map((n: any) => n.text).slice(0, 3), ["third", "second", "first"])
      assert.notInclude(listed.body.map((n: any) => n.text), "elsewhere")
    }))

  it.effect("seeds Notes on records of both Workspaces", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const mersey = yield* api.get("/api/opportunities/op-hp-mersey-meters/notes", { as: "u-grace" })
      assert.deepStrictEqual(mersey.body.map((n: any) => [n.authorId, n.createdAt]), [
        ["u-oliver", "2026-02-24T17:05:00.000Z"],
        ["u-tom", "2026-02-02T09:30:00.000Z"]
      ])
      const alpenblick = yield* api.get(`/api/companies/${ALPENBLICK}/notes`, { as: "u-mia" })
      assert.lengthOf(alpenblick.body, 2)
    }))

  it.effect("adds and lists Notes on a Contact and on an Opportunity", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      for (const [path, parentType, parentId] of [
        ["contacts", "contact", EMMA],
        ["opportunities", "opportunity", DOVER_DEPOT]
      ] as const) {
        const created = yield* api.request("POST", `/api/${path}/${parentId}/notes`, {
          as: "u-grace",
          body: { text: `On the ${parentType}` }
        })
        assert.strictEqual(created.status, 201)
        assert.include(created.body, { parentType, parentId, authorId: "u-grace", text: `On the ${parentType}` })

        const listed = yield* api.get(`/api/${path}/${parentId}/notes`, { as: "u-oliver" })
        assert.strictEqual(listed.status, 200)
        assert.deepStrictEqual(listed.body[0], created.body)
      }
    }))

  it.effect("answers 404 for an unknown record or another Workspace's record, and stores nothing", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const cases = [
        ["companies", "Company", ALPENBLICK],
        ["companies", "Company", "co-nope"],
        ["contacts", "Contact", NORDLICHT_CONTACT],
        ["contacts", "Contact", "ct-nope"],
        ["opportunities", "Opportunity", ELBTAL],
        ["opportunities", "Opportunity", "op-nope"]
      ] as const
      for (const [path, entity, id] of cases) {
        const created = yield* api.request("POST", `/api/${path}/${id}/notes`, {
          as: "u-tom",
          body: { text: "Should not land" }
        })
        assert.strictEqual(created.status, 404, `POST ${path}/${id}`)
        assert.deepStrictEqual(created.body, { _tag: "NotFound", entity, id })
        const listed = yield* api.get(`/api/${path}/${id}/notes`, { as: "u-tom" })
        assert.strictEqual(listed.status, 404, `GET ${path}/${id}`)
        assert.deepStrictEqual(listed.body, { _tag: "NotFound", entity, id })
      }
      // The Nordlicht records' own Notes, seen from inside Nordlicht, gained nothing.
      for (const [path, , id] of cases.filter(([, , id]) => !id.endsWith("nope"))) {
        const own = yield* api.get(`/api/${path}/${id}/notes`, { as: "u-anna" })
        assert.notInclude(own.body.map((n: any) => n.text), "Should not land")
      }
    }))

  it.effect("rejects a Note without text with 400", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      for (const body of [{}, { text: "" }, { text: "   " }]) {
        const res = yield* api.request("POST", `/api/companies/${DOVER}/notes`, { as: "u-tom", body })
        assert.strictEqual(res.status, 400, JSON.stringify(body))
      }
    }))

  it.effect("has no way to edit or delete a Note", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const created = yield* api.request("POST", `/api/companies/${DOVER}/notes`, {
        as: "u-tom",
        body: { text: "Permanent" }
      })
      const noteId = created.body.id
      const attempts = [
        ["PUT", `/api/notes/${noteId}`],
        ["PATCH", `/api/notes/${noteId}`],
        ["DELETE", `/api/notes/${noteId}`],
        ["PUT", `/api/companies/${DOVER}/notes/${noteId}`],
        ["PATCH", `/api/companies/${DOVER}/notes/${noteId}`],
        ["DELETE", `/api/companies/${DOVER}/notes/${noteId}`],
        ["DELETE", `/api/companies/${DOVER}/notes`]
      ] as const
      for (const [method, path] of attempts) {
        // An Admin, who could delete the Company itself, can't touch the Note.
        const res = yield* api.request(method, path, { as: "u-oliver", body: { text: "Changed" } })
        assert.strictEqual(res.status, 404, `${method} ${path}`)
      }
      const listed = yield* api.get(`/api/companies/${DOVER}/notes`, { as: "u-tom" })
      assert.deepStrictEqual(listed.body[0], created.body)
    }))

  it.effect("deleting a Contact or an Opportunity deletes its Notes", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      for (const path of [`/api/contacts/${EMMA}`, `/api/opportunities/${DOVER_DEPOT}`]) {
        yield* api.request("POST", `${path}/notes`, { as: "u-tom", body: { text: "Goes with it" } })
        assert.strictEqual((yield* api.request("DELETE", path, { as: "u-tom" })).status, 204)
        assert.strictEqual((yield* api.get(`${path}/notes`, { as: "u-tom" })).status, 404)
      }
      // The Company's own Notes stay.
      yield* api.request("POST", `/api/companies/${DOVER}/notes`, { as: "u-tom", body: { text: "Stays" } })
      const companyNotes = yield* api.get(`/api/companies/${DOVER}/notes`, { as: "u-tom" })
      assert.include(companyNotes.body.map((n: any) => n.text), "Stays")
      assert.notInclude(companyNotes.body.map((n: any) => n.text), "Goes with it")
    }))

  it.effect("deleting a Company with Notes succeeds, and its Notes go with it", () =>
    Effect.gen(function*() {
      const api = yield* TestApi.make()
      const company = yield* api.request("POST", "/api/companies", { as: "u-tom", body: { name: "Shortlived Ltd" } })
      const path = `/api/companies/${company.body.id}`
      yield* api.request("POST", `${path}/notes`, { as: "u-tom", body: { text: "Goes with it" } })
      assert.strictEqual((yield* api.request("DELETE", path, { as: "u-tom" })).status, 204)
      assert.strictEqual((yield* api.get(`${path}/notes`, { as: "u-tom" })).status, 404)
    }))
})

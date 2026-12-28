// The demo seed, loaded through the Repository contract: the JSON-file
// Repository decodes it against the domain Schemas, and both implementations
// must show a demo-sized, internally consistent dataset relative to the day
// the seed is applied.
import type { NoteParentType } from "@crm/domain"
import { afterAll, assert, describe, it } from "@effect/vitest"
import { Effect, type Layer } from "effect"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { JsonFileRepository } from "../../src/repository/JsonFileRepository.ts"
import { Repository } from "../../src/repository/Repository.ts"
import { makeSeed } from "../../src/seed.ts"

const DAY_MS = 24 * 60 * 60 * 1000

/** The UTC calendar date `days` after `now`. */
const dayAfter = (now: Date, days: number) => new Date(now.getTime() + days * DAY_MS).toISOString().slice(0, 10)

/** Compares ISO dates or instants, which sort as strings. */
const assertOrdered = (a: string, op: "<" | "<=" | ">" | ">=", b: string, message: string) => {
  const holds = op === "<" ? a < b : op === "<=" ? a <= b : op === ">" ? a > b : a >= b
  assert.isTrue(holds, `${message}: expected ${a} ${op} ${b}`)
}

const tempDirs: Array<string> = []
afterAll(() => tempDirs.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })))

const implementations: ReadonlyArray<readonly [string, (now: Date) => Layer.Layer<Repository>]> = [
  ["in-memory", (now) => Repository.layerMemory(makeSeed(now))],
  [
    "JSON file",
    (now) => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "crm-seed-"))
      tempDirs.push(dir)
      const file = path.join(dir, "data.json")
      JsonFileRepository.writeDatasetSync(file, makeSeed(now))
      return JsonFileRepository.layer(file)
    }
  ]
]

// Two days the seed could be applied on: the API tests' fixed clock and a later one.
const appliedOn = [new Date("2026-03-15T12:00:00Z"), new Date("2031-07-01T08:30:00Z")]

for (const [name, layerOn] of implementations) {
  for (const now of appliedOn) {
    const today = now.toISOString().slice(0, 10)
    const run = <A, E>(f: (repo: Repository["Service"]) => Effect.Effect<A, E>) =>
      Effect.gen(function*() {
        return yield* f(yield* Repository)
      }).pipe(Effect.provide(layerOn(now)))

    const workspaceIds = run((repo) =>
      Effect.map(repo.listUsersWithWorkspace, (users) => [...new Set(users.map((u) => u.workspace.id))])
    )

    describe(`demo seed (${name}, applied on ${today})`, () => {
      it.effect("has two Workspaces, each with one Admin, two Users and demo-sized records", () =>
        run((repo) =>
          Effect.gen(function*() {
            const ids = yield* workspaceIds
            assert.lengthOf(ids, 2)
            for (const ws of ids) {
              const users = yield* repo.listUsers(ws)
              assert.deepStrictEqual(users.map((u) => u.isAdmin).sort(), [false, false, true], ws)
              assert.approximately((yield* repo.listCompanies(ws)).length, 10, 2, `${ws} Companies`)
              assert.approximately((yield* repo.listContacts(ws)).length, 25, 3, `${ws} Contacts`)
              assert.approximately((yield* repo.listOpportunities(ws)).length, 30, 3, `${ws} Opportunities`)
            }
          })
        ))

      it.effect("spreads Opportunities over every Stage, every Owner and the next six months, some Overdue", () =>
        run((repo) =>
          Effect.gen(function*() {
            for (const ws of yield* workspaceIds) {
              const stages = yield* repo.listStages(ws)
              const opportunities = yield* repo.listOpportunities(ws)
              for (const stage of stages) {
                assert.isTrue(opportunities.some((o) => o.stageId === stage.id), `${ws}: none in ${stage.name}`)
              }
              for (const user of yield* repo.listUsers(ws)) {
                assert.isAtLeast(opportunities.filter((o) => o.ownerId === user.id).length, 5, `${ws}: ${user.name}`)
              }
              const openIds = new Set(stages.filter((s) => s.kind === "open").map((s) => s.id))
              const open = opportunities.filter((o) => openIds.has(o.stageId))
              assert.isAtLeast(open.filter((o) => o.expectedCloseDate < today).length, 2, `${ws}: Overdue`)
              for (const o of open) {
                assertOrdered(o.expectedCloseDate, "<=", dayAfter(now, 183), o.name)
                assertOrdered(o.expectedCloseDate, ">=", dayAfter(now, -60), o.name)
              }
              // An Open Opportunity expected in each of this month and the next five.
              const months = new Set(open.map((o) => o.expectedCloseDate.slice(0, 7)))
              for (let i = 0; i < 6; i++) {
                const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1))
                assert.isTrue(months.has(month.toISOString().slice(0, 7)), `${ws}: none expected in month +${i}`)
              }
            }
          })
        ))

      it.effect("gives closed Opportunities Closed Dates in recent months, and open ones none", () =>
        run((repo) =>
          Effect.gen(function*() {
            for (const ws of yield* workspaceIds) {
              const stages = new Map((yield* repo.listStages(ws)).map((s) => [s.id, s]))
              const wonMonths = new Set<string>()
              for (const o of yield* repo.listOpportunities(ws)) {
                const kind = stages.get(o.stageId)!.kind
                if (kind === "open") {
                  assert.notProperty(o, "closedDate", o.name)
                  continue
                }
                assert.isString(o.closedDate, o.name)
                assertOrdered(o.closedDate!, "<=", today, o.name)
                assertOrdered(o.closedDate!, ">=", dayAfter(now, -180), o.name)
                if (kind === "won") wonMonths.add(o.closedDate!.slice(0, 7))
              }
              assert.isAtLeast(wonMonths.size, 3, `${ws}: Won in too few months`)
              // The forecast's current month always has a Won deal, so Won and Win Rate are never empty.
              assert.isTrue(wonMonths.has(today.slice(0, 7)), `${ws}: nothing Won this month`)
            }
          })
        ))

      it.effect("links Opportunities to Contacts at their own Company, in every Contact Role", () =>
        run((repo) =>
          Effect.gen(function*() {
            for (const ws of yield* workspaceIds) {
              const contacts = new Map((yield* repo.listContacts(ws)).map((c) => [c.id, c]))
              const opportunities = new Map((yield* repo.listOpportunities(ws)).map((o) => [o.id, o]))
              const roles = (yield* repo.listContactRoles(ws)).map((r) => r.id)
              const links = yield* repo.listOpportunityContacts(ws)
              for (const l of links) {
                assert.strictEqual(
                  contacts.get(l.contactId)?.companyId,
                  opportunities.get(l.opportunityId)?.companyId,
                  `${l.opportunityId} / ${l.contactId}`
                )
                assert.include(roles, l.contactRoleId)
                // Linked once both the Opportunity and the Contact existed, and before now.
                assertOrdered(l.createdAt, ">=", opportunities.get(l.opportunityId)!.createdAt, l.id)
                assertOrdered(l.createdAt, ">=", contacts.get(l.contactId)!.createdAt, l.id)
                assertOrdered(l.createdAt, "<", now.toISOString(), l.id)
                assert.strictEqual(l.updatedAt, l.createdAt, l.id)
              }
              assert.strictEqual(new Set(links.map((l) => l.id)).size, links.length, `${ws}: link ids unique`)
              assert.sameMembers([...new Set(links.map((l) => l.contactRoleId))], roles, `${ws}: roles used`)
              assert.isAtLeast(new Set(links.map((l) => l.opportunityId)).size, 20, `${ws}: linked Opportunities`)
            }
          })
        ))

      it.effect("has Notes on every kind of record from every User, written after the record and before today", () =>
        run((repo) =>
          Effect.gen(function*() {
            for (const ws of yield* workspaceIds) {
              const parents: Array<readonly [NoteParentType, { id: string; createdAt: string }]> = [
                ...(yield* repo.listCompanies(ws)).map((r) => ["company", r] as const),
                ...(yield* repo.listContacts(ws)).map((r) => ["contact", r] as const),
                ...(yield* repo.listOpportunities(ws)).map((r) => ["opportunity", r] as const)
              ]
              const authors = new Set<string>()
              const types = new Set<string>()
              let count = 0
              for (const [type, parent] of parents) {
                for (const n of yield* repo.listNotes(ws, type, parent.id)) {
                  assertOrdered(n.createdAt, ">=", parent.createdAt, n.id)
                  assertOrdered(n.createdAt, "<", now.toISOString(), n.id)
                  authors.add(n.authorId)
                  types.add(type)
                  count++
                }
              }
              assert.strictEqual(authors.size, 3, `${ws}: Note authors`)
              assert.strictEqual(types.size, 3, `${ws}: Note parent types`)
              assert.isAtLeast(count, 20, `${ws}: Notes`)
            }
          })
        ))

      it.effect("gives every Opportunity a Stage History from its creation to its current Stage and Closed Date", () =>
        run((repo) =>
          Effect.gen(function*() {
            for (const ws of yield* workspaceIds) {
              const stages = new Map((yield* repo.listStages(ws)).map((s) => [s.id, s]))
              for (const o of yield* repo.listOpportunities(ws)) {
                const history = [...(yield* repo.listStageHistory(ws, o.id))].reverse() // oldest first
                assert.isAbove(history.length, 0, o.name)
                const first = history[0]!
                const last = history[history.length - 1]!
                assert.notProperty(first, "fromStageId", o.name)
                assert.strictEqual(first.changedAt, o.createdAt, o.name)
                history.forEach((entry, i) => {
                  assert.strictEqual(entry.toStageName, stages.get(entry.toStageId!)?.name, entry.id)
                  if (i === 0) return
                  const previous = history[i - 1]!
                  assert.strictEqual(entry.fromStageId, previous.toStageId, entry.id)
                  assertOrdered(entry.changedAt, ">", previous.changedAt, entry.id)
                })
                assert.strictEqual(last.toStageId, o.stageId, o.name)
                assertOrdered(last.changedAt, "<", now.toISOString(), o.name)
                if (o.closedDate !== undefined) {
                  // Closed on the day of the last change, or backfilled: created already closed.
                  if (history.length > 1) assert.strictEqual(last.changedAt.slice(0, 10), o.closedDate, o.name)
                  else assertOrdered(o.closedDate, "<=", o.createdAt.slice(0, 10), o.name)
                }
              }
            }
          })
        ))
    })
  }
}

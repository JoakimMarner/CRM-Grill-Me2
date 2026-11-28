// The Repository contract: one suite every implementation must pass
// (in-memory, JSON file, and later Supabase). Each test gets a fresh
// Repository built from the seed by `makeLayer`.
import { UserId, WorkspaceId } from "@crm/domain"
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

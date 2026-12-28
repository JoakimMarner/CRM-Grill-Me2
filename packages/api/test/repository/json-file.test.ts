import { WorkspaceId } from "@crm/domain"
import { assert, describe, it } from "@effect/vitest"
import { Effect, Option } from "effect"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { JsonFileRepository } from "../../src/repository/JsonFileRepository.ts"
import { Repository } from "../../src/repository/Repository.ts"
import { makeSeed } from "../../src/seed.ts"
import { DEFAULT_NOW } from "../support/TestApi.ts"
import { repositoryContract } from "./contract.ts"

const nordlicht = WorkspaceId.make("ws-nordlicht")
const AT = "2026-03-15T12:00:00.000Z"

/** A seeded data file in a fresh temporary directory, removed when the test ends. */
const seededDataFile = Effect.acquireRelease(
  Effect.sync(() => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "crm-repo-"))
    const file = path.join(dir, "data.json")
    JsonFileRepository.writeDatasetSync(file, makeSeed(new Date(DEFAULT_NOW)))
    return file
  }),
  (file) => Effect.sync(() => fs.rmSync(path.dirname(file), { recursive: true, force: true }))
)

/** Runs `f` against a JSON-file Repository started on `file`, as a fresh API process would. */
const withRepositoryOn = <A, E>(file: string, f: (repo: Repository["Service"]) => Effect.Effect<A, E>) =>
  Effect.gen(function*() {
    return yield* f(yield* Repository)
  }).pipe(Effect.provide(JsonFileRepository.layer(file)))

const readFileJson = (file: string) => JSON.parse(fs.readFileSync(file, "utf8"))

repositoryContract("JSON file", () => Effect.map(seededDataFile, JsonFileRepository.layer))

describe("JSON-file Repository", () => {
  it.effect("writes every change to the data file", () =>
    Effect.gen(function*() {
      const file = yield* seededDataFile
      yield* withRepositoryOn(file, (repo) => repo.updateWorkspace(nordlicht, { name: "Nordlicht AG" }, AT))

      const onDisk = readFileJson(file)
      assert.strictEqual(onDisk.workspaces.find((w: any) => w.id === nordlicht).name, "Nordlicht AG")
    }))

  it.effect("reloads the data file after a restart", () =>
    Effect.gen(function*() {
      const file = yield* seededDataFile
      yield* withRepositoryOn(file, (repo) => repo.updateWorkspace(nordlicht, { currency: "SEK" }, AT))

      const reloaded = yield* withRepositoryOn(file, (repo) => repo.getWorkspace(nordlicht))
      assert.strictEqual(Option.getOrThrow(reloaded).currency, "SEK")
    }))

  it.effect("replaces the data file by renaming a fully written temp file over it", () =>
    Effect.gen(function*() {
      const file = yield* seededDataFile
      const identityBefore = fs.statSync(file).ino

      yield* withRepositoryOn(file, (repo) => repo.updateWorkspace(nordlicht, { name: "Renamed" }, AT))

      // An in-place rewrite keeps the file's identity; a rename swaps in a new file.
      assert.notStrictEqual(fs.statSync(file).ino, identityBefore)
      assert.deepStrictEqual(fs.readdirSync(path.dirname(file)), ["data.json"])
    }))

  it.effect("keeps the data file whole and leaves no temp files under concurrent changes", () =>
    Effect.gen(function*() {
      const file = yield* seededDataFile
      const names = Array.from({ length: 30 }, (_, i) => `Name ${i}`)

      yield* withRepositoryOn(file, (repo) =>
        Effect.forEach(names, (name) => repo.updateWorkspace(nordlicht, { name }, AT), { concurrency: "unbounded" }))

      const onDisk = readFileJson(file)
      assert.include(names, onDisk.workspaces.find((w: any) => w.id === nordlicht).name)
      assert.deepStrictEqual(fs.readdirSync(path.dirname(file)), ["data.json"])
    }))

  it.effect("fails a change with a typed error when the file can't be written, keeping the old data", () =>
    Effect.gen(function*() {
      const file = yield* seededDataFile
      yield* withRepositoryOn(file, (repo) =>
        Effect.gen(function*() {
          // The data file's directory disappears under the running API.
          fs.rmSync(path.dirname(file), { recursive: true, force: true })

          const error = yield* Effect.flip(repo.updateWorkspace(nordlicht, { name: "Lost change" }, AT))
          assert.strictEqual(error._tag, "StorageWriteFailed")
          assert.strictEqual(Option.getOrThrow(yield* repo.getWorkspace(nordlicht)).name, "Nordlicht GmbH")
        }))
    }))

  it.effect("ignores and removes a temp file left by a write that was cut short", () =>
    Effect.gen(function*() {
      const file = yield* seededDataFile
      fs.writeFileSync(`${file}.1234.tmp`, "{\"workspaces\": [")

      const workspace = yield* withRepositoryOn(file, (repo) => repo.getWorkspace(nordlicht))

      assert.strictEqual(Option.getOrThrow(workspace).name, "Nordlicht GmbH")
      assert.deepStrictEqual(fs.readdirSync(path.dirname(file)), ["data.json"])
    }))
})

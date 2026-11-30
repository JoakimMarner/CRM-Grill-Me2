// JSON-file Repository (the running app, ADR 0002): the Dataset lives in
// memory and the whole file is rewritten after every change, via a temp file
// renamed over the target so a crash mid-write can't leave it half written.
// Memory only takes a change once the file holds it. Single API process only.
import { StorageWriteFailed } from "@crm/domain"
import { Effect, Layer, Ref, Schema, Semaphore } from "effect"
import fs from "node:fs"
import fsp from "node:fs/promises"
import path from "node:path"
import { type Dataset, DatasetJson } from "./Dataset.ts"
import { makeRepository, Repository } from "./Repository.ts"

const encode = Schema.encodeSync(DatasetJson)
const decode = Schema.decodeUnknownSync(DatasetJson)

/** Loads `file` once at startup; it must exist (see `writeDatasetSync`). */
const layer = (file: string) =>
  Layer.effect(
    Repository,
    Effect.gen(function*() {
      removeStaleTempFiles(file)
      const ref = yield* Ref.make(decode(fs.readFileSync(file, "utf8")))
      // One change at a time: on Windows, overlapping renames onto one file fail.
      const lock = yield* Semaphore.make(1)

      return makeRepository({
        read: Ref.get(ref),
        modify: (f) =>
          Effect.gen(function*() {
            const [result, next] = f(yield* Ref.get(ref))
            yield* Effect.tryPromise({
              try: () => writeAtomic(file, encode(next)),
              catch: (cause) => new StorageWriteFailed({ message: `Could not save the data file: ${String(cause)}` })
            })
            yield* Ref.set(ref, next)
            return result
          }).pipe(lock.withPermits(1))
      })
    })
  )

/** Writes a whole Dataset to `file` (used by the reset command and on first start). */
const writeDatasetSync = (file: string, dataset: Dataset) => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = tempFileFor(file)
  fs.writeFileSync(tmp, encode(dataset), "utf8")
  fs.renameSync(tmp, file)
}

export const JsonFileRepository = { layer, writeDatasetSync }

// The temp file sits next to the target, so the rename stays on one volume.
const tempFileFor = (file: string) => `${file}.${process.pid}.tmp`

const isTempFileOf = (file: string) => {
  const base = path.basename(file)
  return (name: string) => name.startsWith(`${base}.`) && name.endsWith(".tmp")
}

/** Temp files left by a write that was cut short are never valid data. */
const removeStaleTempFiles = (file: string) => {
  const dir = path.dirname(file)
  for (const name of fs.readdirSync(dir).filter(isTempFileOf(file))) {
    fs.rmSync(path.join(dir, name), { force: true })
  }
}

// On Windows the rename fails with EPERM/EBUSY/EACCES while anything else
// (an editor, antivirus, the indexer) holds the target open, so retry briefly.
const RETRYABLE = new Set(["EPERM", "EBUSY", "EACCES"])
const MAX_RETRIES = 10

const writeAtomic = async (file: string, text: string) => {
  const tmp = tempFileFor(file)
  await fsp.writeFile(tmp, text, "utf8")
  for (let attempt = 0;; attempt++) {
    try {
      return await fsp.rename(tmp, file)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? ""
      if (!RETRYABLE.has(code) || attempt >= MAX_RETRIES) {
        await fsp.rm(tmp, { force: true })
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, 20 * (attempt + 1)))
    }
  }
}

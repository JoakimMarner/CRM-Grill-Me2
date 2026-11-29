// Starts the API on Node with the JSON-file Repository.
import { NodeHttpServer, NodeRuntime } from "@effect/platform-node"
import { Layer } from "effect"
import { HttpRouter } from "effect/http"
import fs from "node:fs"
import { createServer } from "node:http"
import { ApiLive } from "./ApiLive.ts"
import { dataFilePath } from "./dataFile.ts"
import { JsonFileRepository } from "./repository/JsonFileRepository.ts"
import { makeSeed } from "./seed.ts"

const port = Number(process.env.API_PORT ?? 3001)
const dataFile = dataFilePath()

if (!fs.existsSync(dataFile)) {
  JsonFileRepository.writeDatasetSync(dataFile, makeSeed(new Date()))
  console.log(`No data file yet; wrote the seed to ${dataFile}`)
}

const ServerLive = HttpRouter.serve(ApiLive).pipe(
  Layer.provide(JsonFileRepository.layer(dataFile)),
  Layer.provide(NodeHttpServer.layer(createServer, { port }))
)

Layer.launch(ServerLive).pipe(NodeRuntime.runMain)

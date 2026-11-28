// Writes the OpenAPI spec to a file (`pnpm gen:api` turns it into web client types).
import { OpenApi } from "effect/http-api"
import { writeFileSync } from "node:fs"
import { Api } from "./Api.ts"

writeFileSync(process.argv[2] ?? "openapi.json", JSON.stringify(OpenApi.fromApi(Api), null, 2) + "\n")

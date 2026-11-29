import { Effect } from "effect"
import { Repository } from "../../src/repository/Repository.ts"
import { makeSeed } from "../../src/seed.ts"
import { DEFAULT_NOW } from "../support/TestApi.ts"
import { repositoryContract } from "./contract.ts"

repositoryContract("in-memory", () => Effect.succeed(Repository.layerMemory(makeSeed(new Date(DEFAULT_NOW)))))

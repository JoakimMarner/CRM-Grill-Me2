import { Effect } from "effect"
import { Repository } from "../../src/repository/Repository.ts"
import { seed } from "../../src/seed.ts"
import { repositoryContract } from "./contract.ts"

repositoryContract("in-memory", () => Effect.succeed(Repository.layerMemory(seed)))

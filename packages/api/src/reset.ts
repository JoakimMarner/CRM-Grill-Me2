// `pnpm reset`: overwrites the data file with the seed. Stop the API first,
// or restart it afterwards: a running API keeps its data in memory.
import { dataFilePath } from "./dataFile.ts"
import { JsonFileRepository } from "./repository/JsonFileRepository.ts"
import { seed } from "./seed.ts"

const dataFile = dataFilePath()
JsonFileRepository.writeDatasetSync(dataFile, seed)
console.log(`Reset ${dataFile} to the seed`)

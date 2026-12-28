// `pnpm reset`: overwrites the data file with the seed, dated relative to today. Stop the API first,
// or restart it afterwards: a running API keeps its data in memory.
import { dataFilePath } from "./dataFile.ts"
import { JsonFileRepository } from "./repository/JsonFileRepository.ts"
import { makeSeed } from "./seed.ts"

const dataFile = dataFilePath()
JsonFileRepository.writeDatasetSync(dataFile, makeSeed(new Date()))
console.log(`Reset ${dataFile} to the seed`)

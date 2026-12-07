import { main } from './platform-evidence.js'

process.exitCode = main(process.argv.slice(2), line => process.stdout.write(`${line}\n`))

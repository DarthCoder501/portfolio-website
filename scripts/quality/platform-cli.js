import { main } from './platform-evidence.js'

export function cli(argv, write) {
  return main(argv.slice(1), line => write(`${line}\n`))
}

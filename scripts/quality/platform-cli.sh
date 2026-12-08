#!/bin/bash
cd "$(dirname "$0")/../.."
exec node --input-type=module -e 'import { cli } from "./scripts/quality/platform-cli.js"; process.exitCode = cli(process.argv, text => process.stdout.write(text))' -- "$@"

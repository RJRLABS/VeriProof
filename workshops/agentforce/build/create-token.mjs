import { randomBytes } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { isAbsolute } from 'node:path'

const file = process.argv[2]
if (!file || !isAbsolute(file)) throw Error('Supply an absolute path in a private directory outside this repository.')
await writeFile(file, 'vp_sf_case_' + randomBytes(32).toString('base64url'), { mode: 0o600, flag: 'wx' })
console.log('Adapter token saved. Use the file contents as the CasePilot principal’s AdapterToken.')

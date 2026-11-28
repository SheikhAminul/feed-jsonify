// Builds the ESM (lib/) and CommonJS (lib/cjs/) outputs with type declarations.
import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const tsPackageJson = createRequire(import.meta.url).resolve('typescript/package.json')
const tsc = join(dirname(tsPackageJson), JSON.parse(readFileSync(tsPackageJson, 'utf8')).bin.tsc)
const run = (project) => execFileSync(process.execPath, [tsc, '-p', project], { cwd: root, stdio: 'inherit' })

rmSync(join(root, 'lib'), { recursive: true, force: true })
run('tsconfig.json')
run('tsconfig.cjs.json')
// Mark lib/cjs as CommonJS, since the package root is "type": "module".
writeFileSync(join(root, 'lib', 'cjs', 'package.json'), JSON.stringify({ type: 'commonjs' }) + '\n')

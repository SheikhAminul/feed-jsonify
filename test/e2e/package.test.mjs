// End-to-end tests of the published artifact: `npm pack` the package, install the
// tarball into a fresh consumer project, and use it the way users do (ESM import,
// CommonJS require, TypeScript). Runs offline: the only other dependency installed
// into the consumer is the local copy of @xmldom/xmldom.

import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import * as expected from '../fixtures/expected.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const fixtures = join(root, 'test', 'fixtures')
const require = createRequire(import.meta.url)
// Under `npm run`, npm_execpath points at npm's JS entry point; running it with the current
// Node avoids spawning through a shell (needed for npm.cmd on Windows).
const npmCli = process.env.npm_execpath && /\.c?js$/.test(process.env.npm_execpath) ? process.env.npm_execpath : null
const npm = (args, cwd) => npmCli
	? execFileSync(process.execPath, [npmCli, ...args], { cwd, encoding: 'utf8' })
	: execFileSync('npm', args, { cwd, encoding: 'utf8', shell: process.platform === 'win32' })
const node = (args, cwd) => execFileSync(process.execPath, args, { cwd, encoding: 'utf8' })
const write = (dir, file, content) => writeFileSync(join(dir, file), content.trimStart())

let workDir
let consumer
let packed

before(() => {
	workDir = realpathSync(mkdtempSync(join(tmpdir(), 'feed-jsonify-e2e-')))
	consumer = join(workDir, 'consumer')
	// `npm run test:e2e` builds first, so skip the prepack build here.
	packed = JSON.parse(npm(['pack', '--json', '--ignore-scripts', '--pack-destination', workDir], root))[0]

	mkdirSync(consumer)
	write(consumer, 'package.json', JSON.stringify({ name: 'consumer', version: '1.0.0', private: true }))
	const xmldom = dirname(require.resolve('@xmldom/xmldom/package.json'))
	npm(['install', '--no-audit', '--no-fund', '--ignore-scripts', '--no-package-lock', join(workDir, packed.filename), xmldom], consumer)
})

after(() => {
	if (workDir) rmSync(workDir, { recursive: true, force: true })
})

describe('published package', () => {
	it('contains only the build output and documentation', () => {
		const files = packed.files.map((file) => file.path).sort()
		assert.deepStrictEqual(files, [
			'CHANGELOG.md',
			'LICENSE',
			'README.md',
			'lib/cjs/index.d.ts',
			'lib/cjs/index.js',
			'lib/cjs/package.json',
			'lib/index.d.ts',
			'lib/index.js',
			'llms.txt',
			'package.json'
		])
	})

	it('has no runtime dependencies', () => {
		const manifest = JSON.parse(readFileSync(join(consumer, 'node_modules', 'feed-jsonify', 'package.json'), 'utf8'))
		assert.equal(manifest.dependencies, undefined)
		assert.equal(manifest.license, 'MIT')
	})

	it('works with ESM import in Node.js', () => {
		write(consumer, 'esm.mjs', `
import { readFileSync } from 'node:fs'
import { DOMParser } from '@xmldom/xmldom'
import { feedJsonify } from 'feed-jsonify'
const xml = readFileSync(process.argv[2], 'utf8')
process.stdout.write(JSON.stringify(feedJsonify(xml, { DOMParser, attributes: process.argv[3] === 'attributes' })))
`)
		assert.deepStrictEqual(JSON.parse(node(['esm.mjs', join(fixtures, 'rss2.xml')], consumer)), expected.rss2)
		assert.deepStrictEqual(JSON.parse(node(['esm.mjs', join(fixtures, 'rss2.xml'), 'attributes'], consumer)), expected.rss2WithAttributes)
	})

	it('works with CommonJS require in Node.js', () => {
		write(consumer, 'cjs.cjs', `
const { readFileSync } = require('node:fs')
const { DOMParser } = require('@xmldom/xmldom')
const { feedJsonify, xmlJsonify } = require('feed-jsonify')
if (typeof xmlJsonify !== 'function') throw new Error('xmlJsonify missing')
process.stdout.write(JSON.stringify(feedJsonify(readFileSync(process.argv[2], 'utf8'), { DOMParser })))
`)
		assert.deepStrictEqual(JSON.parse(node(['cjs.cjs', join(fixtures, 'atom.xml')], consumer)), expected.atom)
	})

	it('keeps the v1.0 deep import path and package.json export working', () => {
		write(consumer, 'deep.mjs', `
import { createRequire } from 'node:module'
import { DOMParser } from '@xmldom/xmldom'
import { feedJsonify } from 'feed-jsonify/lib/index.js'
const { version } = createRequire(import.meta.url)('feed-jsonify/package.json')
process.stdout.write(JSON.stringify({ version, json: feedJsonify('<r>ok</r>', { DOMParser }) }))
`)
		const result = JSON.parse(node(['deep.mjs'], consumer))
		assert.deepStrictEqual(result.json, { r: 'ok' })
		assert.equal(result.version, JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version)
	})

	it('throws a helpful error in Node.js when no DOMParser is passed', () => {
		write(consumer, 'missing.mjs', `
import { feedJsonify } from 'feed-jsonify'
try { feedJsonify('<r/>') } catch (error) { process.stdout.write(error.name + ': ' + error.message) }
`)
		assert.match(node(['missing.mjs'], consumer), /^TypeError: feed-jsonify: no DOMParser available/)
	})

	describe('TypeScript consumers', () => {
		const tsc = (project) => {
			const tsPackageJson = require.resolve('typescript/package.json')
			const bin = join(dirname(tsPackageJson), JSON.parse(readFileSync(tsPackageJson, 'utf8')).bin.tsc)
			try {
				return execFileSync(process.execPath, [bin, '-p', project], { cwd: consumer, encoding: 'utf8' })
			} catch (error) {
				assert.fail(`tsc -p ${project} failed:\n${error.stdout}${error.stderr}`)
			}
		}

		it('type-checks a Node.js project (nodenext, ESM + CJS, no DOM lib)', () => {
			write(consumer, 'node-esm.mts', `
import { DOMParser } from '@xmldom/xmldom'
import { feedJsonify, xmlJsonify, type FeedJsonifyOptions, type JsonifiedFeed, type JsonifiedValue } from 'feed-jsonify'

const options: FeedJsonifyOptions = { DOMParser, attributes: true }
const json: JsonifiedFeed = feedJsonify('<rss><channel><title>t</title></channel></rss>', options)
const channel = (json.rss as JsonifiedFeed).channel as JsonifiedFeed
const title: JsonifiedValue = channel.title
const items = ([] as Array<string | JsonifiedFeed>).concat(channel.item ?? [])

const document = new DOMParser().parseFromString('<a/>', 'text/xml')
xmlJsonify(document.documentElement!)
export { title, items }
`)
			write(consumer, 'node-cjs.cts', `
import feedJsonifyModule = require('feed-jsonify')
import xmldom = require('@xmldom/xmldom')
export const json = feedJsonifyModule.feedJsonify('<r/>', { DOMParser: xmldom.DOMParser })
`)
			write(consumer, 'tsconfig.node.json', JSON.stringify({
				compilerOptions: { module: 'nodenext', moduleResolution: 'nodenext', target: 'es2022', lib: ['es2022'], types: [], strict: true, noEmit: true, skipLibCheck: false },
				files: ['node-esm.mts', 'node-cjs.cts']
			}))
			tsc('tsconfig.node.json')
		})

		it('type-checks a browser project (bundler resolution, DOM lib)', () => {
			write(consumer, 'browser.ts', `
import { feedJsonify, xmlJsonify, type JsonifiedFeed } from 'feed-jsonify'

export async function load(url: string): Promise<JsonifiedFeed> {
	const xml = await fetch(url).then((response) => response.text())
	return feedJsonify(xml, { DOMParser })
}

const document: Document = new DOMParser().parseFromString('<a><b/></a>', 'text/xml')
const element: Element = document.documentElement
xmlJsonify(element)
xmlJsonify(document, { attributes: true })

// v1.0-style type usage still compiles.
const legacy = feedJsonify('<r/>')
const value = legacy.r as string | JsonifiedFeed[]
export { value }
`)
			write(consumer, 'tsconfig.browser.json', JSON.stringify({
				compilerOptions: { module: 'esnext', moduleResolution: 'bundler', target: 'es2022', lib: ['es2022', 'dom'], types: [], strict: true, noEmit: true, skipLibCheck: false },
				files: ['browser.ts']
			}))
			tsc('tsconfig.browser.json')
		})
	})
})

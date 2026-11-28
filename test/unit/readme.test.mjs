// Keeps the README honest: every `<!-- doctest:input NAME -->` code block is converted
// and compared with the `<!-- doctest:output NAME [options-json] -->` block that documents it.

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DOMParser as XmldomParser } from '@xmldom/xmldom'
import { DOMParser as LinkedomParser } from 'linkedom'
import { JSDOM } from 'jsdom'

import { feedJsonify } from '../../lib/index.js'

const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const block = /<!-- doctest:(input|output) (\S+)(?: (\{.*?\}))? -->\n```\w+\n([\s\S]*?)\n```/g

const examples = new Map()
for (const [, kind, name, options, code] of readme.matchAll(block)) {
	const example = examples.get(name) || {}
	if (kind === 'input') example.input = code
	else Object.assign(example, { output: JSON.parse(code), options: options ? JSON.parse(options) : {} })
	examples.set(name, example)
}

const parsers = { '@xmldom/xmldom': XmldomParser, linkedom: LinkedomParser, jsdom: new JSDOM().window.DOMParser }

describe('README examples', () => {
	it('contains doctest examples', () => {
		assert.ok(examples.size >= 3, `found only ${examples.size} examples`)
	})

	for (const [name, { input, output, options }] of examples) {
		for (const [parserName, DOMParser] of Object.entries(parsers)) {
			it(`"${name}" output matches the documentation (${parserName})`, () => {
				assert.ok(input && output, `example "${name}" needs both an input and an output block`)
				assert.deepStrictEqual(feedJsonify(input, { DOMParser, ...options }), output)
			})
		}
	}
})

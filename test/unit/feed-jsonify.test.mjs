import { describe, it, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { DOMParser as XmldomParser } from '@xmldom/xmldom'
import { DOMParser as LinkedomParser } from 'linkedom'
import { JSDOM } from 'jsdom'

import { feedJsonify, xmlJsonify } from '../../lib/index.js'
import * as expected from '../fixtures/expected.mjs'

const fixture = (name) => readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8')

const parsers = {
	'@xmldom/xmldom': XmldomParser,
	linkedom: LinkedomParser,
	jsdom: new JSDOM().window.DOMParser
}

for (const [parserName, DOMParser] of Object.entries(parsers)) {
	describe(`feedJsonify with ${parserName}`, () => {
		const jsonify = (xml, options = {}) => feedJsonify(xml, { DOMParser, ...options })

		it('converts an RSS 2.0 feed', () => {
			assert.deepStrictEqual(jsonify(fixture('rss2.xml')), expected.rss2)
		})

		it('converts an Atom 1.0 feed', () => {
			assert.deepStrictEqual(jsonify(fixture('atom.xml')), expected.atom)
		})

		it('converts an RSS 1.0 (RDF) feed', () => {
			assert.deepStrictEqual(jsonify(fixture('rdf.xml')), expected.rdf)
		})

		it('includes attributes when `attributes: true`', () => {
			assert.deepStrictEqual(jsonify(fixture('rss2.xml'), { attributes: true }), expected.rss2WithAttributes)
		})

		it('returns a single element as a value and repeated elements as an array', () => {
			const one = jsonify('<rss><channel><item><title>A</title></item></channel></rss>')
			const two = jsonify('<rss><channel><item><title>A</title></item><item><title>B</title></item></channel></rss>')
			assert.deepStrictEqual(one.rss.channel.item, { title: 'A' })
			assert.deepStrictEqual(two.rss.channel.item, [{ title: 'A' }, { title: 'B' }])
		})

		it('decodes XML entities and character references', () => {
			const json = jsonify('<r><t>a &amp; b &lt;c&gt; &quot;d&quot; &#169; &#x2603;</t></r>')
			assert.equal(json.r.t, 'a & b <c> "d" © ☃')
		})

		it('unwraps CDATA sections, including ones surrounded by whitespace', () => {
			const json = jsonify('<r><a><![CDATA[<b>x</b>]]></a><b>\n  <![CDATA[<i>y</i>]]>\n</b></r>')
			assert.equal(json.r.a, '<b>x</b>')
			assert.equal(json.r.b, '\n  <i>y</i>\n')
		})

		it('normalizes CRLF and CR line endings to LF', () => {
			const crlf = fixture('rss2.xml').replace(/\r?\n/g, '\r\n')
			assert.deepStrictEqual(jsonify(crlf), expected.rss2)
			assert.equal(jsonify('<r><a>1\r\n2\r3</a></r>').r.a, '1\n2\n3')
			assert.equal(jsonify('<r><a>keep&#13;this</a></r>').r.a, 'keep\rthis')
		})

		it('returns Atom type="html" content as decoded markup', () => {
			const json = jsonify('<feed><content type="html">&lt;p&gt;Hi&lt;/p&gt;</content></feed>')
			assert.equal(json.feed.content, '<p>Hi</p>')
		})

		it('keeps unescaped markup inside type="html" as a string', () => {
			const json = jsonify('<feed><content type="html"><p>Hi <b>there</b></p></content></feed>')
			// @xmldom/xmldom has no innerHTML, so only the text can be recovered there.
			assert.equal(json.feed.content, parserName === '@xmldom/xmldom' ? 'Hi there' : '<p>Hi <b>there</b></p>')
		})

		it('uses the href of empty <link> and <atom:link> elements', () => {
			const json = jsonify('<r xmlns:atom="http://www.w3.org/2005/Atom"><link href="/a"/><atom:link href="/b"/><link>/c</link></r>')
			assert.deepStrictEqual(json.r, { link: ['/a', '/c'], 'atom:link': '/b' })
		})

		it('returns an empty string for empty elements', () => {
			assert.deepStrictEqual(jsonify('<r><a/><b></b></r>'), { r: { a: '', b: '' } })
		})

		it('lowercases tag names and keeps namespace prefixes', () => {
			const json = jsonify('<RSS><Channel><pubDate>x</pubDate><DC:Creator xmlns:DC="urn:dc">y</DC:Creator></Channel></RSS>')
			assert.deepStrictEqual(json, { rss: { channel: { pubdate: 'x', 'dc:creator': 'y' } } })
		})

		it('ignores comments and processing instructions', () => {
			const json = jsonify('<?xml version="1.0"?><?pi x?><!-- c --><r><!-- c --><a>1</a></r>')
			assert.deepStrictEqual(json, { r: { a: '1' } })
		})

		it('handles tag names that collide with Object.prototype members safely', () => {
			const json = jsonify('<r><constructor>a</constructor><toString>b</toString><__proto__>c</__proto__><__proto__>d</__proto__></r>')
			assert.equal(json.r.constructor, 'a')
			assert.equal(json.r.tostring, 'b')
			assert.ok(Object.prototype.hasOwnProperty.call(json.r, '__proto__'))
			assert.deepStrictEqual(Object.getOwnPropertyDescriptor(json.r, '__proto__').value, ['c', 'd'])
			assert.equal(Object.getPrototypeOf(json.r), Object.prototype)
			assert.equal({}.polluted, undefined)
		})

		it('produces output that survives a JSON round trip', () => {
			const json = jsonify(fixture('rss2.xml'), { attributes: true })
			assert.deepStrictEqual(JSON.parse(JSON.stringify(json)), json)
		})

		it('handles deeply nested and large documents', () => {
			const depth = 200
			const nested = jsonify('<a>'.repeat(depth) + 'leaf' + '</a>'.repeat(depth))
			let node = nested
			for (let i = 0; i < depth; i++) node = node.a
			assert.equal(node, 'leaf')

			const items = Array.from({ length: 5000 }, (_, i) => `<item><title>${i}</title></item>`).join('')
			const large = jsonify(`<rss><channel>${items}</channel></rss>`)
			assert.equal(large.rss.channel.item.length, 5000)
			assert.deepStrictEqual(large.rss.channel.item[4999], { title: '4999' })
		})
	})

	describe(`xmlJsonify with ${parserName}`, () => {
		it('converts a single element', () => {
			const document = new DOMParser().parseFromString(fixture('atom.xml'), 'text/xml')
			const entry = document.getElementsByTagName('entry')[0]
			assert.deepStrictEqual(xmlJsonify(entry), expected.atom.feed.entry)
		})

		it('supports the attributes option', () => {
			const document = new DOMParser().parseFromString('<a x="1"><b y="2">t</b></a>', 'text/xml')
			assert.deepStrictEqual(xmlJsonify(document.documentElement, { attributes: true }), { '@x': '1', b: { '@y': '2', '#text': 't' } })
		})

		it('returns the text of a leaf element', () => {
			const document = new DOMParser().parseFromString('<a>text</a>', 'text/xml')
			assert.equal(xmlJsonify(document.documentElement), 'text')
		})
	})
}

describe('DOMParser resolution', () => {
	const original = Object.getOwnPropertyDescriptor(globalThis, 'DOMParser')
	afterEach(() => {
		if (original) Object.defineProperty(globalThis, 'DOMParser', original)
		else delete globalThis.DOMParser
	})

	it('throws a helpful TypeError when no DOMParser is available', () => {
		delete globalThis.DOMParser
		assert.throws(() => feedJsonify('<r/>'), { name: 'TypeError', message: /no DOMParser available/ })
	})

	it('uses the global DOMParser by default', () => {
		globalThis.DOMParser = XmldomParser
		assert.deepStrictEqual(feedJsonify(fixture('rss2.xml')), expected.rss2)
	})

	it('prefers options.DOMParser over the global one', () => {
		globalThis.DOMParser = class { parseFromString() { throw new Error('global parser used') } }
		assert.deepStrictEqual(feedJsonify('<r>x</r>', { DOMParser: XmldomParser }), { r: 'x' })
	})
})

describe('CommonJS build', () => {
	const require = createRequire(import.meta.url)
	const cjs = require('../../lib/cjs/index.js')

	it('exposes the same API', () => {
		assert.equal(typeof cjs.feedJsonify, 'function')
		assert.equal(typeof cjs.xmlJsonify, 'function')
	})

	it('produces the same output as the ESM build', () => {
		assert.deepStrictEqual(cjs.feedJsonify(fixture('atom.xml'), { DOMParser: XmldomParser }), expected.atom)
	})
})

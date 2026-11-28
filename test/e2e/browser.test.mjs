// End-to-end tests in real browsers (Chromium, Firefox, WebKit) using their native DOMParser.
// The built ESM bundle and the XML fixtures are served over HTTP, and each test
// fetches a feed and converts it the way an application would.
//
// Select browsers with E2E_BROWSERS (comma-separated). Default: chromium,firefox,webkit.

import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as playwright from 'playwright'

import * as expected from '../fixtures/expected.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const browsers = (process.env.E2E_BROWSERS || 'chromium,firefox,webkit').split(',').map((name) => name.trim()).filter(Boolean)
const contentTypes = { '.js': 'text/javascript', '.xml': 'application/xml', '.html': 'text/html' }

const page = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>feed-jsonify e2e</title></head>
<body>
	<ul id="episodes"></ul>
	<script type="module">
		import { feedJsonify } from '/lib/index.js'
		const xml = await fetch('/test/fixtures/rss2.xml').then((response) => response.text())
		const { rss } = feedJsonify(xml, { attributes: true })
		const items = [].concat(rss.channel.item)
		for (const item of items) {
			const li = document.createElement('li')
			const a = document.createElement('a')
			a.href = item.enclosure['@url']
			a.textContent = item.title
			li.append(a)
			document.getElementById('episodes').append(li)
		}
		document.body.dataset.ready = 'true'
	</script>
</body>
</html>`

let server
let baseUrl

before(async () => {
	server = createServer(async (request, response) => {
		const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname))
		if (path === '/' || path === '\\') {
			response.writeHead(200, { 'content-type': 'text/html' }).end(page)
			return
		}
		// Only expose the build output and the fixtures.
		if (!/^[\\/](lib|test[\\/]fixtures)[\\/]/.test(path)) {
			response.writeHead(404).end()
			return
		}
		try {
			const body = await readFile(join(root, path))
			response.writeHead(200, { 'content-type': contentTypes[extname(path)] || 'application/octet-stream' }).end(body)
		} catch {
			response.writeHead(404).end()
		}
	})
	await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
	baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(() => new Promise((resolve) => server.close(resolve)))

/** Fetch a fixture inside the page and convert it with the browser's own DOMParser. */
const convertInPage = (page, fixture, options) =>
	page.evaluate(async ({ fixture, options }) => {
		const { feedJsonify } = await import('/lib/index.js')
		const xml = await fetch(`/test/fixtures/${fixture}`).then((response) => response.text())
		return feedJsonify(xml, options)
	}, { fixture, options })

for (const browserName of browsers) {
	describe(`browser: ${browserName}`, () => {
		let browser
		let context

		before(async () => {
			browser = await playwright[browserName].launch()
			context = await browser.newContext()
		})

		after(async () => {
			await browser?.close()
		})

		const withPage = async (fn) => {
			const page = await context.newPage()
			const errors = []
			page.on('pageerror', (error) => errors.push(error))
			try {
				await page.goto(baseUrl)
				await fn(page)
				assert.deepStrictEqual(errors, [])
			} finally {
				await page.close()
			}
		}

		it('converts a fetched RSS 2.0 feed with the native DOMParser', () => withPage(async (page) => {
			assert.deepStrictEqual(await convertInPage(page, 'rss2.xml'), expected.rss2)
		}))

		it('converts a fetched Atom 1.0 feed', () => withPage(async (page) => {
			assert.deepStrictEqual(await convertInPage(page, 'atom.xml'), expected.atom)
		}))

		it('converts a fetched RSS 1.0 (RDF) feed', () => withPage(async (page) => {
			assert.deepStrictEqual(await convertInPage(page, 'rdf.xml'), expected.rdf)
		}))

		it('includes attributes such as podcast enclosures when requested', () => withPage(async (page) => {
			assert.deepStrictEqual(await convertInPage(page, 'rss2.xml', { attributes: true }), expected.rss2WithAttributes)
		}))

		it('renders feed items into the page from a <script type="module">', () => withPage(async (page) => {
			await page.waitForSelector('body[data-ready="true"]')
			const links = await page.$$eval('#episodes a', (anchors) => anchors.map((a) => ({ text: a.textContent, href: a.href })))
			assert.deepStrictEqual(links, [
				{ text: 'Episode 2: <Chase> & Escape', href: 'https://example.com/ep2.mp3' },
				{ text: 'Episode 1', href: 'https://example.com/ep1.mp3' }
			])
		}))

		it('does not throw on malformed XML', () => withPage(async (page) => {
			const result = await page.evaluate(async () => {
				const { feedJsonify } = await import('/lib/index.js')
				return typeof feedJsonify('<rss><channel><title>oops</channel></rss>')
			})
			assert.equal(result, 'object')
		}))
	})
}

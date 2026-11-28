# feed-jsonify

[![NPM Version](https://img.shields.io/npm/v/feed-jsonify.svg)](https://www.npmjs.com/package/feed-jsonify)
[![CI](https://github.com/SheikhAminul/feed-jsonify/actions/workflows/ci.yml/badge.svg)](https://github.com/SheikhAminul/feed-jsonify/actions/workflows/ci.yml)
[![Install Size](https://badgen.net/packagephobia/install/feed-jsonify)](https://packagephobia.com/result?p=feed-jsonify)
[![Downloads](https://img.shields.io/npm/dt/feed-jsonify)](https://www.npmjs.com/package/feed-jsonify)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://github.com/SheikhAminul/feed-jsonify/blob/master/LICENSE)

**feed-jsonify** converts RSS 2.0, RSS 1.0 (RDF), Atom 1.0 and other XML feeds into plain JavaScript objects that you can use directly or serialize as JSON. It is a small TypeScript library with no dependencies. In browsers it uses the built-in `DOMParser`. In Node.js, Bun and Deno you pass in any compatible `DOMParser`, such as [`@xmldom/xmldom`](https://www.npmjs.com/package/@xmldom/xmldom) or [`linkedom`](https://www.npmjs.com/package/linkedom).

```js
import { feedJsonify } from 'feed-jsonify'

const xml = await fetch('/feed.xml').then((response) => response.text())
const json = feedJsonify(xml)
// { rss: { channel: { title: '...', item: [{ title: '...', link: '...' }, ...] } } }
```

## Table of Contents

- [Features](#features)
- [Install](#install)
- [Usage](#usage)
  - [Browser](#browser)
  - [Node.js, Bun and Deno](#nodejs-bun-and-deno)
  - [Reading attributes (podcast enclosures, Atom categories)](#reading-attributes-podcast-enclosures-atom-categories)
- [Output format](#output-format)
- [API reference](#api-reference)
- [Compatibility](#compatibility)
- [Security](#security)
- [Limitations](#limitations)
- [FAQ](#faq)
- [Contributing](#contributing)
- [License](#license)

## Features

- Converts **RSS 2.0, RSS 1.0 (RDF), Atom 1.0** and any other well-formed XML document to JSON.
- Handles nesting at any depth: elements become objects, and repeated elements become arrays.
- Decodes XML entities (`&amp;`, `&#8212;`) and unwraps `<![CDATA[ ... ]]>` sections.
- Returns Atom `type="html"` content as an HTML string.
- Reads `href` from Atom-style `<link href="..."/>` and `<atom:link href="..."/>` elements.
- Can include attributes (`attributes: true`), for example podcast `<enclosure url="...">` elements.
- Runs anywhere a `DOMParser` exists: browsers natively, and Node.js, Bun, Deno and web workers with a parser you provide.
- No dependencies, under 2 kB gzipped, with ESM and CommonJS builds and bundled TypeScript types.

## Install

```sh
npm install feed-jsonify
```

Using a different package manager: `yarn add feed-jsonify`, `pnpm add feed-jsonify` or `bun add feed-jsonify`.

Without a bundler, import the ES module from a CDN:

```html
<script type="module">
	import { feedJsonify } from 'https://cdn.jsdelivr.net/npm/feed-jsonify@1/lib/index.js'
</script>
```

## Usage

### Browser

```js
import { feedJsonify } from 'feed-jsonify'

const xml = await fetch('https://example.com/feed.xml').then((response) => response.text())
const { rss } = feedJsonify(xml)

console.log(rss.channel.title)
```

A browser can only fetch feeds from other origins if the server allows it with CORS headers. If it doesn't, fetch the feed through your own server.

### Node.js, Bun and Deno

These runtimes have no built-in `DOMParser`. Install one and pass it in with the `DOMParser` option:

```sh
npm install feed-jsonify @xmldom/xmldom
```

```js
import { DOMParser } from '@xmldom/xmldom'
import { feedJsonify } from 'feed-jsonify'

const xml = await fetch('https://example.com/feed.xml').then((response) => response.text())
const json = feedJsonify(xml, { DOMParser })
```

CommonJS works as well:

```js
const { DOMParser } = require('@xmldom/xmldom')
const { feedJsonify } = require('feed-jsonify')
```

[`linkedom`](https://www.npmjs.com/package/linkedom) (`import { DOMParser } from 'linkedom'`) and the `DOMParser` from a [`jsdom`](https://www.npmjs.com/package/jsdom) window also work. If no `DOMParser` is available, `feedJsonify` throws a `TypeError` that explains how to provide one.

### Reading attributes (podcast enclosures, Atom categories)

By default, attributes are ignored. The one exception is the `href` of an empty `<link>` element. Pass `attributes: true` to include them:

<!-- doctest:input attributes -->
```xml
<item>
	<guid isPermaLink="false">episode-1</guid>
	<enclosure url="https://example.com/episode-1.mp3" length="1024" type="audio/mpeg"/>
</item>
```

```js
feedJsonify(xml, { attributes: true })
```

<!-- doctest:output attributes {"attributes":true} -->
```json
{
	"item": {
		"guid": { "@ispermalink": "false", "#text": "episode-1" },
		"enclosure": { "@url": "https://example.com/episode-1.mp3", "@length": "1024", "@type": "audio/mpeg" }
	}
}
```

Attribute names get an `@` prefix and are lowercased. When an element has attributes, its text is stored under `#text`.

## Output format

### RSS 2.0

<!-- doctest:input rss -->
```xml
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
	<channel>
		<title>Example News</title>
		<link>https://example.com/</link>
		<description>Latest stories from Example News</description>
		<item>
			<title>Hello &amp; welcome</title>
			<link>https://example.com/hello</link>
			<description><![CDATA[<p>The <b>first</b> post.</p>]]></description>
			<category>News</category>
			<category>Updates</category>
		</item>
		<item>
			<title>Second post</title>
			<link>https://example.com/second</link>
			<pubDate>Tue, 10 Mar 2026 09:00:00 GMT</pubDate>
		</item>
	</channel>
</rss>
```

`feedJsonify(xml)` returns:

<!-- doctest:output rss -->
```json
{
	"rss": {
		"channel": {
			"title": "Example News",
			"link": "https://example.com/",
			"description": "Latest stories from Example News",
			"item": [
				{
					"title": "Hello & welcome",
					"link": "https://example.com/hello",
					"description": "<p>The <b>first</b> post.</p>",
					"category": ["News", "Updates"]
				},
				{
					"title": "Second post",
					"link": "https://example.com/second",
					"pubdate": "Tue, 10 Mar 2026 09:00:00 GMT"
				}
			]
		}
	}
}
```

### Atom 1.0

<!-- doctest:input atom -->
```xml
<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
	<title>Example Blog</title>
	<link href="https://example.org/"/>
	<entry>
		<title>First entry</title>
		<link href="https://example.org/first"/>
		<updated>2026-03-10T09:00:00Z</updated>
		<content type="html">&lt;p&gt;Hello &lt;em&gt;Atom&lt;/em&gt;&lt;/p&gt;</content>
	</entry>
</feed>
```

`feedJsonify(xml)` returns:

<!-- doctest:output atom -->
```json
{
	"feed": {
		"title": "Example Blog",
		"link": "https://example.org/",
		"entry": {
			"title": "First entry",
			"link": "https://example.org/first",
			"updated": "2026-03-10T09:00:00Z",
			"content": "<p>Hello <em>Atom</em></p>"
		}
	}
}
```

### Conversion rules

| XML | JSON |
| --- | --- |
| Root element `<rss>`, `<feed>`, `<rdf:RDF>` | Single top-level key: `rss`, `feed`, `rdf:rdf` |
| Element with child elements | Object keyed by child tag name |
| Element with text only | String (entities decoded, CDATA unwrapped, whitespace kept) |
| Empty element `<a/>` | `""` |
| Empty `<link href="x"/>` or `<atom:link href="x"/>` | `"x"` |
| One child element with a given name | Value (string or object) |
| Several child elements with the same name | Array, in document order |
| Tag names | Lowercased, namespace prefix kept (`pubDate` → `pubdate`, `dc:creator`) |
| `<content type="html">` | HTML string |
| Attributes | Ignored by default; `@name` keys with `attributes: true` |
| Comments, processing instructions | Ignored |

### Working with the output

An element that appears once comes back as a value, and one that appears several times comes back as an array. A feed with a single `<item>` therefore gives you an object, not an array. Normalize it before you iterate:

```js
const { rss } = feedJsonify(xml)
const items = [].concat(rss.channel.item ?? [])

for (const item of items) {
	console.log(item.title, item.link)
}
```

The output follows the feed's own structure: RSS uses `rss.channel.item`, Atom uses `feed.entry`, and RSS 1.0 uses `rdf:rdf.item`. Dates and other values are returned exactly as they appear in the feed.

## API reference

### `feedJsonify(feedData, options?)`

Parses an XML string and converts the whole document to JSON.

- `feedData` (`string`, required): the RSS, Atom or other XML document.
- `options.DOMParser` (`new () => DOMParserLike`, optional): the `DOMParser` constructor to use. Defaults to the global `DOMParser`. You need it in Node.js, Bun, Deno and web workers.
- `options.attributes` (`boolean`, optional, default `false`): include attributes as `@name` keys.

**Returns** `JsonifiedFeed`: an object whose only key is the root tag name.
**Throws** `TypeError` if no `DOMParser` is available.

### `xmlJsonify(element, options?)`

Converts a DOM node you have already parsed (an `Element` or `Document`) to JSON. Use it to convert part of a document:

```js
const document = new DOMParser().parseFromString(xml, 'text/xml')
const firstItem = xmlJsonify(document.querySelector('item'))
```

- `element` (`Element | Document`, required): the node to convert.
- `options.attributes` (`boolean`, optional, default `false`): include attributes.

**Returns** an object for elements with child elements, or a string for elements that contain only text.

### TypeScript

The package ships its own type declarations:

```ts
import { feedJsonify, type JsonifiedFeed } from 'feed-jsonify'

const json = feedJsonify(xml)
const channel = (json.rss as JsonifiedFeed).channel as JsonifiedFeed
```

Exported types:

```ts
type JsonifiedValue = string | JsonifiedFeed | Array<string | JsonifiedFeed>
interface JsonifiedFeed { [key: string]: JsonifiedValue }
interface XmlJsonifyOptions { attributes?: boolean }
interface FeedJsonifyOptions extends XmlJsonifyOptions { DOMParser?: new () => DOMParserLike }
```

The types don't depend on the DOM type definitions, so they also type-check in Node.js projects that don't include `lib: ["dom"]`.

## Compatibility

| Environment | Support |
| --- | --- |
| Browsers (Chrome, Edge, Firefox, Safari) | Built-in `DOMParser`; tested in Chromium, Firefox and WebKit |
| Node.js | With `@xmldom/xmldom`, `linkedom` or `jsdom` (all three tested); CI runs Node.js 22, 24 and 26 |
| Bun, Deno, web workers | With a `DOMParser` implementation passed in `options.DOMParser` (not covered by CI) |
| Module formats | ES modules (`import`) and CommonJS (`require`) |
| Bundlers | Any bundler that supports ES modules or CommonJS; `sideEffects: false` allows tree-shaking |

The build targets ES2018.

## Security

Feed fields such as `description` and `content` often contain HTML written by the feed's publisher. feed-jsonify returns that HTML as plain strings and doesn't sanitize them. Sanitize them (for example with [DOMPurify](https://www.npmjs.com/package/dompurify)) before you insert them into a page with `innerHTML`. Tag names such as `__proto__` and `constructor` are stored as ordinary keys and can't modify object prototypes.

## Limitations

- **feed-jsonify doesn't fetch feeds.** Download the XML yourself, for example with `fetch`.
- **feed-jsonify doesn't validate XML; how malformed input is handled depends on the `DOMParser`.** Browsers return whatever they could parse, plus a `parsererror` element that shows up in the output. `@xmldom/xmldom` throws a `ParseError`. `linkedom` parses leniently.
- **The output isn't normalized.** RSS and Atom keep their own structure, dates aren't parsed, and whitespace around text is kept. Call `.trim()` where you need it.
- **Mixed content is simplified.** When an element contains both text and child elements, only the child elements are kept. Atom `type="html"` is the exception.

## FAQ

**Does feed-jsonify work in Node.js?**
Yes, if you pass a `DOMParser` implementation: `feedJsonify(xml, { DOMParser })` with `DOMParser` from `@xmldom/xmldom` or `linkedom`. Browsers need no extra package.

**Why is `item` sometimes an object instead of an array?**
Single elements come back as values and repeated elements as arrays. Use `[].concat(channel.item ?? [])` to always get an array.

**How do I get a podcast episode's audio URL?**
Use `attributes: true`, then read `item.enclosure['@url']`.

**Where is the `href` of an Atom `<link>`?**
For an empty `<link href="..."/>` element, the value is the `href` string itself. If you need `rel` and `type` as well, use `attributes: true`.

**Does it work with RSS 0.9x, RSS 1.0 or other XML formats?**
Yes. feed-jsonify converts any well-formed XML document generically, without assuming a particular feed format.

**Can I convert JSON back to XML?**
No. feed-jsonify only converts from XML to JSON.

## Contributing

Bug reports and pull requests are welcome on [GitHub](https://github.com/SheikhAminul/feed-jsonify/).

```sh
npm install
npm test               # build and run unit tests (Node.js, @xmldom/xmldom and linkedom)
npx playwright install # one-time browser download for the E2E tests
npm run test:e2e       # E2E tests: installed package and real browsers
npm run lint:package   # check package.json exports and types (publint, arethetypeswrong)
```

See [CHANGELOG.md](https://github.com/SheikhAminul/feed-jsonify/blob/master/CHANGELOG.md) for release notes.

## License

[MIT](https://github.com/SheikhAminul/feed-jsonify/blob/master/LICENSE) © [Sheikh Aminul](https://github.com/SheikhAminul)

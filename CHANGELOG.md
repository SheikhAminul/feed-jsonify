# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/).

## [1.1.0] - Unreleased

### Added

- Node.js, Bun and Deno support: pass any compatible `DOMParser` (such as `@xmldom/xmldom`, `linkedom` or `jsdom`) with `feedJsonify(xml, { DOMParser })`.
- `attributes` option to include XML attributes as `@name` keys, with element text under `#text`. This exposes podcast `<enclosure url="...">`, Atom `<category term="...">` and similar values.
- CommonJS build. `require('feed-jsonify')` now works alongside `import`.
- `exports` map, `sideEffects: false`, and TypeScript declarations for both module formats.
- Exported types `JsonifiedValue`, `FeedJsonifyOptions`, `XmlJsonifyOptions`, `DOMParserLike` and `XmlNodeLike`.
- A clear `TypeError` when no `DOMParser` is available.

### Fixed

- XML entities and character references are now decoded (`Tom &amp; Jerry` → `Tom & Jerry`).
- CDATA sections surrounded by whitespace are now unwrapped. Previously the raw `<![CDATA[...]]>` markup was returned.
- Entity-escaped HTML in Atom `type="html"` content and RSS descriptions is now returned as HTML (`<p>…</p>`). Previously it was returned still escaped (`&lt;p&gt;…`). Sanitize HTML before you insert it into a page.
- Namespaced `<atom:link href="..."/>` elements now return their `href`, like `<link>`.
- CRLF and CR line endings are now normalized to LF (XML 1.0 §2.11), so output is the same with every `DOMParser`. `linkedom` previously kept `\r`.
- Elements named after `Object.prototype` members (`constructor`, `toString`, `__proto__`, ...) no longer throw.
- The `JsonifiedFeed` type now matches the actual output. Values can be strings, nested objects, or arrays.
- `xmlJsonify` accepts any DOM node (`Element` or `Document`), and its types no longer depend on the DOM type definitions (`lib.dom`).
- `package.json` now declares the MIT license, matching `LICENSE`.

### Unchanged

- The API (`feedJsonify`, `xmlJsonify`), the output structure, and the `feed-jsonify/lib/index.js` import path stay the same.

## [1.0.1] - 2023-02-21

## [1.0.0] - 2023-02-21

- Initial release.

[1.1.0]: https://github.com/SheikhAminul/feed-jsonify/commits/master
[1.0.1]: https://www.npmjs.com/package/feed-jsonify/v/1.0.1
[1.0.0]: https://www.npmjs.com/package/feed-jsonify/v/1.0.0

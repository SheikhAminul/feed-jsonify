/**
 * feed-jsonify: convert RSS, Atom and other XML feeds into plain JSON objects.
 *
 * Uses the browser's built-in `DOMParser`, or any compatible implementation passed
 * via `options.DOMParser` (e.g. `@xmldom/xmldom` or `linkedom` in Node.js, Bun, Deno
 * or web workers).
 *
 * @packageDocumentation
 */

/** A value produced from one XML element: text, a nested object, or a list of repeated elements. */
export type JsonifiedValue = string | JsonifiedFeed | Array<string | JsonifiedFeed>

/** A JSON object produced from XML. Keys are lowercased tag names (`"item"`, `"dc:creator"`). */
export interface JsonifiedFeed {
    [key: string]: JsonifiedValue
}

/** Minimal shape of a W3C-compatible `DOMParser` instance. */
export interface DOMParserLike {
    parseFromString(source: string, mimeType: string): unknown
}

/** Options for {@link xmlJsonify}. */
export interface XmlJsonifyOptions {
    /**
     * Include XML attributes in the output (default `false`).
     *
     * When enabled, an element that has attributes becomes an object: each attribute is
     * stored under an `@`-prefixed lowercase key (`"@url"`), and the element's text, if any,
     * under `"#text"`.
     */
    attributes?: boolean
}

/** Options for {@link feedJsonify}. */
export interface FeedJsonifyOptions extends XmlJsonifyOptions {
    /**
     * `DOMParser` constructor to use. Defaults to the global `DOMParser`.
     * Required in environments without one, such as Node.js.
     */
    DOMParser?: new () => DOMParserLike
}

/**
 * The subset of the DOM `Node` API this package reads. Browser `Element` and `Document`
 * objects match it, as do nodes from `@xmldom/xmldom`, `linkedom` and `jsdom`.
 */
export interface XmlNodeLike {
    nodeType: number
    childNodes: ArrayLike<XmlNodeLike>
    textContent: string | null
    innerHTML?: string
    tagName?: string
    attributes?: ArrayLike<{ name: string, value: string }> | null
    getAttribute?(name: string): string | null
}

const ELEMENT_NODE = 1

/** Assign a key without triggering the `__proto__` setter. */
const setKey = (target: JsonifiedFeed, key: string, value: JsonifiedValue): void => {
    if (key === '__proto__') {
        Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true })
    } else {
        target[key] = value
    }
}

/** Attributes as `@name` keys (lowercased). */
const attributesToJson = (attributes: ArrayLike<{ name: string, value: string }>): JsonifiedFeed => {
    const json: JsonifiedFeed = {}
    for (let i = 0; i < attributes.length; i++) {
        setKey(json, '@' + attributes[i].name.toLowerCase(), attributes[i].value)
    }
    return json
}

const convert = (node: XmlNodeLike, includeAttributes: boolean): JsonifiedValue => {
    const getAttribute = typeof node.getAttribute === 'function' ? (name: string) => node.getAttribute!(name) : () => null
    const attributes = includeAttributes && node.attributes ? node.attributes : []

    const children: XmlNodeLike[] = []
    const { childNodes } = node
    for (let i = 0; i < childNodes.length; i++) {
        if (childNodes[i].nodeType === ELEMENT_NODE) children.push(childNodes[i])
    }

    // Atom `type="html"` content is escaped markup: always return it as a string.
    if (children.length && getAttribute('type') !== 'html') {
        const json = attributesToJson(attributes)
        const groups = new Map<string, Array<string | JsonifiedFeed>>()
        for (const child of children) {
            const key = String(child.tagName).toLowerCase()
            const value = convert(child, includeAttributes) as string | JsonifiedFeed
            const group = groups.get(key)
            if (group) group.push(value)
            else groups.set(key, [value])
        }
        groups.forEach((values, key) => setKey(json, key, values.length === 1 ? values[0] : values))
        return json
    }

    // `textContent` decodes entities and unwraps CDATA sections. Unescaped markup inside
    // `type="html"` (seen in malformed feeds) is kept as markup where the DOM can serialize it.
    const text = (children.length && typeof node.innerHTML === 'string' ? node.innerHTML : node.textContent) || ''

    if (attributes.length) {
        const json = attributesToJson(attributes)
        if (text) json['#text'] = text
        return json
    }

    // Atom-style `<link href="..."/>` (including namespaced `<atom:link>`): use the href.
    if (!text && node.tagName) {
        const key = node.tagName.toLowerCase()
        if (key.slice(key.indexOf(':') + 1) === 'link') return getAttribute('href') || ''
    }

    return text
}

/**
 * Convert a parsed XML DOM node (an `Element` or a `Document`) into JSON.
 *
 * Leaf elements return their text content as a string; elements with child elements
 * return an object keyed by lowercase tag name, where repeated tags become arrays.
 *
 * @param element - DOM node to convert.
 * @param options - Conversion options.
 */
const xmlJsonify = (element: XmlNodeLike, options: XmlJsonifyOptions = {}): { [key: string]: string | any[] } =>
    convert(element, !!options.attributes) as any

/**
 * Parse an RSS, Atom, RDF or other XML feed string and convert it into a JSON object.
 *
 * @example
 * ```ts
 * import { feedJsonify } from 'feed-jsonify'
 *
 * const xml = await fetch('/feed.xml').then(response => response.text())
 * const json = feedJsonify(xml) // { rss: { channel: { title: '...', item: [...] } } }
 * ```
 *
 * @param feedData - The XML document as a string.
 * @param options - Parser and conversion options.
 * @returns An object whose single top-level key is the root tag name (`rss`, `feed`, `rdf:rdf`, ...).
 * @throws {TypeError} If no `DOMParser` is available and none was passed in `options.DOMParser`.
 */
const feedJsonify = (feedData: string, options: FeedJsonifyOptions = {}): JsonifiedFeed => {
    const Parser = options.DOMParser || (typeof DOMParser === 'undefined' ? undefined : DOMParser)
    if (typeof Parser !== 'function') {
        throw new TypeError(
            'feed-jsonify: no DOMParser available. In Node.js, pass one via options, ' +
            'e.g. feedJsonify(xml, { DOMParser }) with DOMParser from "@xmldom/xmldom" or "linkedom".'
        )
    }
    // Normalize line endings as XML 1.0 §2.11 requires; not every DOMParser (e.g. linkedom) does.
    const xml = typeof feedData === 'string' ? feedData.replace(/\r\n?/g, '\n') : feedData
    const document = new Parser().parseFromString(xml, 'text/xml')
    return convert(document as XmlNodeLike, !!options.attributes) as JsonifiedFeed
}

export { feedJsonify, xmlJsonify }

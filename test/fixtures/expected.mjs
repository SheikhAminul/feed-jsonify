// Expected feedJsonify() output for the XML fixtures in this directory.
// Shared by the Node.js unit tests and the browser E2E tests so every environment
// is held to exactly the same result.

const episode2 = {
	title: 'Episode 2: <Chase> & Escape',
	link: 'https://example.com/episodes/2',
	description: '\n\t\t\t\t<p>The <b>second</b> episode.</p>\n\t\t\t',
	'dc:creator': 'Jerry',
	category: ['Comedy', 'Animation'],
	pubdate: 'Tue, 10 Mar 2026 09:00:00 GMT'
}

const episode1 = {
	title: 'Episode 1',
	link: 'https://example.com/episodes/1',
	description: '<p>The first episode.</p>',
	category: 'Comedy',
	pubdate: 'Tue, 03 Mar 2026 09:00:00 GMT'
}

const channel = {
	title: "Tom & Jerry's Podcast",
	link: 'https://example.com/',
	description: 'Weekly episodes — cats, mice & more.',
	language: 'en-us'
}

export const rss2 = {
	rss: {
		channel: {
			...channel,
			'atom:link': 'https://example.com/feed.xml',
			'itunes:image': '',
			item: [
				{ ...episode2, guid: 'ep-2', enclosure: '' },
				{ ...episode1, guid: 'ep-1', enclosure: '' }
			]
		}
	}
}

export const rss2WithAttributes = {
	rss: {
		'@version': '2.0',
		'@xmlns:atom': 'http://www.w3.org/2005/Atom',
		'@xmlns:dc': 'http://purl.org/dc/elements/1.1/',
		'@xmlns:itunes': 'http://www.itunes.com/dtds/podcast-1.0.dtd',
		channel: {
			...channel,
			'atom:link': { '@href': 'https://example.com/feed.xml', '@rel': 'self', '@type': 'application/rss+xml' },
			'itunes:image': { '@href': 'https://example.com/cover.jpg' },
			item: [
				{
					...episode2,
					guid: { '@ispermalink': 'false', '#text': 'ep-2' },
					enclosure: { '@url': 'https://example.com/ep2.mp3', '@length': '2048', '@type': 'audio/mpeg' }
				},
				{
					...episode1,
					guid: { '@ispermalink': 'false', '#text': 'ep-1' },
					enclosure: { '@url': 'https://example.com/ep1.mp3', '@length': '1024', '@type': 'audio/mpeg' }
				}
			]
		}
	}
}

export const atom = {
	feed: {
		title: 'Example Blog',
		link: ['https://example.org/', 'https://example.org/atom.xml'],
		updated: '2026-03-10T09:00:00Z',
		id: 'urn:uuid:60a76c80-d399-11d9-b93C-0003939e0af6',
		author: { name: 'Ada Lovelace' },
		entry: {
			title: 'Atom-Powered Robots Run Amok',
			link: 'https://example.org/2026/03/10/robots',
			id: 'urn:uuid:1225c695-cfb8-4ebb-aaaa-80da344efa6a',
			updated: '2026-03-10T09:00:00Z',
			summary: 'Some text.',
			content: '<p>Robots &amp; <em>more</em></p>',
			category: ''
		}
	}
}

export const rdf = {
	'rdf:rdf': {
		channel: {
			title: 'RSS 1.0 Example',
			link: 'https://example.net/',
			description: 'An RDF Site Summary feed.'
		},
		item: {
			title: 'Item A',
			link: 'https://example.net/a'
		}
	}
}

import { decodePendingFile, EMPTY_PENDING, encodePendingFile, pendingFileFrom } from './pendingFileCodec'
import type { PendingFile } from './types'

const at = new Date('2026-12-21T12:00:00.000Z')

const file: PendingFile = {
  readFrom: new Date('2026-12-20T09:00:00.000Z'),
  readUntil: at,
  lastRun: { at, slackError: null, crossError: 'falló' },
  requests: [
    {
      permalink: 'https://acme.slack.com/archives/C1/p1',
      place: { kind: 'canal', channel: 'soporte-web' },
      author: 'Ana',
      at,
      quote: 'Hay un bug en el login',
      title: 'Arreglar el login',
      kind: 'bug',
      forMe: 'seguro',
      firstSeen: at,
      doneAt: new Date('2026-12-21T15:00:00.000Z'),
      links: [
        {
          id: 'l1',
          certainty: 'seguro',
          question: null,
          target: {
            kind: 'tema',
            day: '2026-12-21',
            topicId: 't1',
            repo: 'web',
            branch: 'fix/login',
            name: 'Login',
            start: at,
            end: new Date('2026-12-21T13:00:00.000Z'),
          },
        },
        { id: 'l2', certainty: 'dudoso', question: '¿Es este?', target: { kind: 'commit', sha: 'abc', repo: 'web', branch: null, headline: 'fix login', at } },
        {
          id: 'l3',
          certainty: 'seguro',
          question: null,
          target: {
            kind: 'pr',
            repo: 'web',
            number: 7,
            title: 'Fix login',
            url: 'https://github.test/pr/7',
            state: 'MERGED',
            isDraft: false,
            createdAt: at,
            mergedAt: new Date('2026-12-21T14:00:00.000Z'),
            lastCommitAt: at,
          },
        },
        {
          id: 'l4',
          certainty: 'seguro',
          question: null,
          target: { kind: 'monday', itemId: '9', name: 'Login', status: 'Hecho', url: 'https://monday.test/9' },
        },
      ],
    },
  ],
}

describe('pendingFileCodec', () => {
  it('round-trips a file reviving every date', () => {
    expect(decodePendingFile(encodePendingFile(file))).toEqual(file)
  })

  it('indents with two spaces and ends with a newline', () => {
    const encoded = encodePendingFile(EMPTY_PENDING)
    expect(encoded).toBe(`${JSON.stringify(EMPTY_PENDING, null, 2)}\n`)
  })

  it.each(['no es json', '{"requests": 3}', '[]'])('falls back to the empty file for %s', (json) => {
    expect(decodePendingFile(json)).toEqual(EMPTY_PENDING)
  })

  it('returns null for a null value', () => {
    expect(pendingFileFrom(null)).toBeNull()
  })

  const [stored] = file.requests
  const withRequests = (requests: unknown[]): string => JSON.stringify({ ...file, requests })

  it('keeps the file but drops a request without its fields', () => {
    expect(decodePendingFile('{"requests":[{}]}')).toEqual(EMPTY_PENDING)
  })

  it.each([
    ['a date that is not a date', { at: 'ayer' }],
    ['a place without its channel', { place: { kind: 'canal' } }],
    ['an unknown place', { place: { kind: 'mail', channel: 'x' } }],
    ['an unknown kind', { kind: 'idea' }],
    ['an unknown certainty', { forMe: 'quizás' }],
    ['a quote that is not text', { quote: 3 }],
    ['links that are not a list', { links: 'x' }],
    ['a doneAt that is not a date', { doneAt: 'pronto' }],
  ])('drops a request with %s and keeps the valid ones', (_label, broken) => {
    const decoded = decodePendingFile(withRequests([{ ...stored, permalink: 'https://acme.slack.com/archives/C1/p2', ...broken }, stored]))
    expect(decoded.requests.map((request) => request.permalink)).toEqual([stored?.permalink])
  })

  it.each(['javascript:alert(1)', 'http://x.slack.com/archives/C1/p1', 'https://evil.com/slack.com'])(
    'drops a stored request whose permalink is %s',
    (permalink) => {
      expect(decodePendingFile(withRequests([{ ...stored, permalink }])).requests).toEqual([])
    },
  )

  it('keeps a request without its broken links', () => {
    const brokenLinks = [
      { id: 'l5' },
      { id: 'l6', certainty: 'seguro', question: null, target: { kind: 'pr', repo: 'web' } },
      { id: 'l7', certainty: 'tal vez', question: null, target: stored?.links[0]?.target },
    ]
    const decoded = decodePendingFile(withRequests([{ ...stored, links: [...(stored?.links ?? []), ...brokenLinks] }]))
    expect(decoded.requests[0]?.links.map((link) => link.id)).toEqual(['l1', 'l2', 'l3', 'l4'])
  })

  it('reads invalid read dates and last run as null', () => {
    expect(
      decodePendingFile(JSON.stringify({ readFrom: 'ayer', readUntil: 3, lastRun: { at: 'nunca', slackError: null, crossError: null }, requests: [] })),
    ).toEqual(EMPTY_PENDING)
    expect(decodePendingFile(JSON.stringify({ ...file, lastRun: { at, slackError: { kind: 'otra' }, crossError: null } })).lastRun).toBeNull()
  })
})

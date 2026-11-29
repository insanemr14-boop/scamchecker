// Guards the verdicts users act on. Run with: npm test
// If a weight or threshold change makes either assertion fail, the change
// would tell users something wrong about a real phishing or real established site.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scoreScan } from './scoring.js'

const scan = (evidence) => Object.entries(evidence).map(([id, e]) => ({ id, evidence: e }))

test('a 3-day-old domain on the phishing feed is High Risk', () => {
  const r = scoreScan(scan({
    dns: { hasA: true, nsCount: 2 },
    domain: { resolved: true, ageDays: 3 },
    ssl: { hasValidCert: true, httpsReachable: true, ctLookupOk: true, certFirstSeenDays: 2, validCertCount: 1 },
    reputation: {
      openPhish: { available: true, flagged: true, matchKind: 'exact-host' },
      cloudflare: { checked: true, blocked: false },
      quad9: { checked: true, blocked: false },
    },
  }))
  assert.equal(r.band, 'HIGH_RISK')
  assert.ok(r.score <= 30, `score ${r.score}`)
})

test('a long-established clean domain is Established & Clean', () => {
  const r = scoreScan(scan({
    dns: { hasA: true, nsCount: 4, hasSPF: true, hasDMARC: true, dmarcPolicy: 'reject', hasCAA: true },
    domain: { resolved: true, ageDays: 5000, registrationTermDays: 1000 },
    ssl: { hasValidCert: true, httpsReachable: true, ctLookupOk: true, certFirstSeenDays: 3000, validCertCount: 3, daysUntilExpiry: 60 },
    reputation: {
      openPhish: { available: true, flagged: false },
      cloudflare: { checked: true, blocked: false },
      quad9: { checked: true, blocked: false },
      virusTotal: { checked: true, malicious: 0, suspicious: 0, total: 70 },
    },
    google: { searched: true, totalResults: 10, scamWarningsFiltered: 0 },
    reddit: { searched: true, totalDiscussions: 8, scamWarnings: 0 },
  }))
  assert.equal(r.band, 'CLEAN')
  assert.ok(r.score >= 90, `score ${r.score}`)
})

test('a domain with no DNS at all is Unresolved, not scored', () => {
  const r = scoreScan(scan({ dns: { hasA: false, hasAAAA: false, nsCount: 0 } }))
  assert.equal(r.band, 'UNRESOLVED')
  assert.equal(r.score, null)
})

import { createHmac } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { verifyWebhook } from './docuseal'

describe('DocuSeal webhook HMAC', () => {
  const secret = 'synthetic-test-secret'
  const body = '{"event_type":"submission.completed"}'
  const now = 1800000000
  const sign = (t: number, p = body, k = secret) =>
    `${t}.${createHmac('sha256', k).update(`${t}.${p}`).digest('hex')}`
  const legacy = createHmac('sha256', secret).update(body).digest('hex')
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })
  it.each([
    ['no secret', undefined, sign(now), body, false],
    ['no header', secret, null, body, false],
    ['valid', secret, sign(now), body, true],
    ['wrong key', secret, sign(now, body, 'other'), body, false],
    ['altered', secret, sign(now), body + ' ', false],
    ['stale', secret, sign(now - 301), body, false],
    ['future', secret, sign(now + 301), body, false],
    ['legacy', secret, legacy, body, false],
    ['extra fields', secret, sign(now) + '.x', body, false],
    ['malformed', secret, 'NaN.' + 'a'.repeat(64), body, false],
    ['blank secret', ' ', sign(now), body, false],
  ] as const)('%s', async (_name, key, header, payload, expected) => {
    vi.spyOn(Date, 'now').mockReturnValue(now * 1000)
    vi.stubEnv('DOCUSEAL_WEBHOOK_SECRET', key)
    expect(await verifyWebhook(payload, header)).toBe(expected)
  })
})

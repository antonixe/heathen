import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../../api/market-page.js'

// lives here because Vercel would deploy any file in api/ as a function
const ask = (path, site = 'same-origin') => GET(new Request(`https://app.test/api/market-page?path=${encodeURIComponent(path)}`, { headers: { 'sec-fetch-site': site, cookie: 'secret=1' } }))

describe('market-page function', () => {
  afterEach(() => vi.unstubAllGlobals())
  const upstream = response => { const fetch = vi.fn(async () => response); vi.stubGlobal('fetch', fetch); return fetch }

  it('returns allowed pages as inert text and forwards no cookies', async () => {
    const fetch = upstream(new Response('<script>x</script>', { headers: { 'content-type': 'text/html', 'set-cookie': 'a=b' } }))
    const response = await ask('ke/v2/market/one-1')
    expect([response.status, await response.text()]).toEqual([200, '<script>x</script>'])
    expect(response.headers.get('content-type')).toContain('text/plain')
    expect(response.headers.get('set-cookie')).toBeNull()
    expect(fetch.mock.calls[0][0]).toBe('https://5050markets.com/ke/v2/market/one-1')
    expect(JSON.stringify(fetch.mock.calls[0][1].headers)).not.toContain('secret')
  })
  it('refuses other sites and other pages without contacting 5050', async () => {
    const fetch = upstream(new Response('x'))
    expect((await ask('ke/v2/c/youtube', 'cross-site')).status).toBe(403)
    expect((await ask('ke/v2/c/youtube', 'none')).status).toBe(403)
    for (const path of ['ke/v2/terms', 'api/rates', 'ke/v2/market/../../api', 'ke/v2/c/youtube?x=1', '']) expect((await ask(path)).status).toBe(404)
    expect(fetch).not.toHaveBeenCalled()
  })
  it('reports a refusal from 5050 instead of passing it off as a page', async () => {
    upstream(new Response('challenge', { status: 403 }))
    expect((await ask('ke/v2/c/youtube')).status).toBe(502)
  })
})

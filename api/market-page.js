// The hosted counterpart of the /5050 proxy in vite.config.js: reads one 5050 page for the import
// dialog. This site is public, so it answers only requests its own pages make, and only for the
// YouTube list and single markets; anything else would make it an open relay to 5050.
const PAGE = /^[a-z]{2}\/v2\/(?:c\/youtube|market\/[a-z0-9-]+)$/

const reply = (status, body) => new Response(body, {
  status,
  // plain text, so 5050's markup and scripts can never run on this origin, where the API key is kept
  headers: { 'content-type': 'text/plain; charset=utf-8', 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store' },
})

export async function GET(request) {
  if (request.headers.get('sec-fetch-site') !== 'same-origin') return reply(403, 'Forbidden')
  const url = new URL(request.url, 'http://localhost')
  // the rewrite passes the path as a parameter; the original address is the fallback
  const path = url.searchParams.get('path') ?? url.pathname.replace(/^\/5050\//, '')
  if (!PAGE.test(path)) return reply(404, 'Not found')
  try {
    const response = await fetch(`https://5050markets.com/${path}`, {
      headers: { accept: 'text/html', 'user-agent': request.headers.get('user-agent') ?? '' },
      redirect: 'manual', signal: AbortSignal.timeout(10000),
    })
    return response.ok ? reply(200, await response.text()) : reply(502, `5050 answered ${response.status}`)
  } catch { return reply(502, '5050 could not be reached') }
}

import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('astro:middleware', () => ({
  defineMiddleware: <T>(handler: T): T => handler,
}))

const { isHtmlResponse, onRequest, shouldApplyDefaultCache } = await import('./middleware')
afterEach(() => vi.unstubAllEnvs())

describe('middleware response header helpers', () => {
  it('keeps channel and tag in feed links and legacy search rewrites', async () => {
    vi.stubEnv('CHANNEL', 'alpha,beta')
    const rewrite = vi.fn(async (_path: string) => new Response('<html></html>'))
    const context = { locals: {}, request: new Request('https://site.example/'), url: new URL('https://site.example/search/%23tag?channel=beta'), params: {}, rewrite } as unknown as Parameters<typeof onRequest>[0]
    await onRequest(context, async () => new Response(''))
    const feed = new URL(context.locals.RSS_URL, context.url.origin)
    expect(feed.searchParams.get('channel')).toBe('beta')
    expect(feed.searchParams.get('tag')).toBe('tag')
    const atom = new URL(context.locals.ATOM_URL, context.url.origin)
    expect(atom.pathname).toBe('/atom.xml')
    expect(atom.searchParams.get('channel')).toBe('beta')
    expect(atom.searchParams.get('tag')).toBe('tag')
    const target = new URL(rewrite.mock.calls[0][0], context.url.origin)
    expect(target.searchParams.get('channel')).toBe('beta')
    expect(target.searchParams.get('q')).toBe('#tag')
  })

  it('rejects unknown channels before the route runs', async () => {
    vi.stubEnv('CHANNEL', 'alpha,beta')
    const next = vi.fn(async () => new Response(''))
    const context = { locals: {}, url: new URL('https://site.example/rss.xml?channel=unknown'), params: {} } as Parameters<typeof onRequest>[0]
    const response = await onRequest(context, next) as Response
    expect(response.status).toBe(404)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(next).not.toHaveBeenCalled()
  })

  it('adds nosniff without replacing proxy isolation or error cache policy', async () => {
    const upstream = new Response('Failed', {
      status: 502,
      headers: { 'Cache-Control': 'no-store', 'Content-Security-Policy': 'default-src \'none\'; sandbox' },
    })
    const context = { locals: {}, url: new URL('https://site.example/static/asset'), params: {} } as Parameters<typeof onRequest>[0]
    const response = await onRequest(context, async () => upstream) as Response
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('content-security-policy')).toContain('sandbox')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.has('speculation-rules')).toBe(false)
  })

  it('applies default cache to successful responses without cache headers', () => {
    expect(shouldApplyDefaultCache(new Response('', { status: 200 }))).toBe(true)
  })

  it.each(['Cookie', 'Authorization'])('marks requests carrying %s as private', async (header) => {
    const context = {
      locals: {},
      params: {},
      url: new URL('https://site.example/'),
      request: new Request('https://site.example/', { headers: { [header]: 'private' } }),
    } as unknown as Parameters<typeof onRequest>[0]
    const response = await onRequest(context, async () => new Response('page')) as Response
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
  })

  it('applies default cache to redirects without cache headers', () => {
    expect(shouldApplyDefaultCache(new Response('', { status: 302 }))).toBe(true)
  })

  it('does not apply default cache to not found responses', () => {
    expect(shouldApplyDefaultCache(new Response('', { status: 404 }))).toBe(false)
  })

  it('does not apply default cache to upstream error responses', () => {
    expect(shouldApplyDefaultCache(new Response('', { status: 502 }))).toBe(false)
  })

  it('does not replace existing cache headers', () => {
    expect(shouldApplyDefaultCache(new Response('', {
      headers: {
        'Cache-Control': 'private, max-age=0',
      },
      status: 200,
    }))).toBe(false)
  })

  it('detects HTML responses with charset parameters', () => {
    expect(isHtmlResponse(new Response('', {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
      },
    }))).toBe(true)
  })

  it.each([
    '/rss.xml',
    '/rss.json',
    '/atom.xml',
    '/atom.xml?tag=astro',
    '/sitemap.xml',
    '/rules/prefetch.json',
  ])('enables CORS and CORP on data endpoint %s', async (path) => {
    const context = {
      locals: {},
      params: {},
      url: new URL(path, 'https://site.example'),
      request: new Request(new URL(path, 'https://site.example'), { method: 'GET' }),
    } as unknown as Parameters<typeof onRequest>[0]
    const response = await onRequest(context, async () => new Response('feed', {
      headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=3600' },
    })) as Response
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*')
    expect(response.headers.get('Cross-Origin-Resource-Policy')).toBe('cross-origin')
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
  })

  it('answers OPTIONS preflight on data endpoints without calling next', async () => {
    const next = vi.fn(async () => new Response(null, { status: 405 }))
    const context = {
      locals: {},
      params: {},
      url: new URL('https://site.example/atom.xml'),
      request: new Request('https://site.example/atom.xml', { method: 'OPTIONS' }),
    } as unknown as Parameters<typeof onRequest>[0]
    const response = await onRequest(context, next) as Response
    expect(response.status).toBe(204)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*')
    expect(response.headers.get('Access-Control-Allow-Methods')).toBe('GET, HEAD, OPTIONS')
    expect(next).not.toHaveBeenCalled()
  })

  it('adds security headers to HTML responses and handles immutable redirect responses', async () => {
    const htmlContext = {
      locals: {},
      params: {},
      url: new URL('https://site.example/'),
      request: new Request('https://site.example/'),
    } as unknown as Parameters<typeof onRequest>[0]
    const htmlResponse = await onRequest(htmlContext, async () => new Response('<html></html>', {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    })) as Response
    expect(htmlResponse.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin')
    expect(htmlResponse.headers.get('Permissions-Policy')).toBe('camera=(), geolocation=(), microphone=()')
    expect(htmlResponse.headers.get('Cross-Origin-Opener-Policy')).toBe('same-origin-allow-popups')
    expect(htmlResponse.headers.get('Cross-Origin-Resource-Policy')).toBe('same-origin')
    expect(htmlResponse.headers.get('X-Frame-Options')).toBe('DENY')
    expect(htmlResponse.headers.get('Content-Security-Policy')).toBe('frame-ancestors \'none\'; object-src \'none\'; base-uri \'none\'')

    const redirectContext = {
      locals: {},
      params: {},
      url: new URL('https://site.example/before/bad'),
      request: new Request('https://site.example/before/bad'),
    } as unknown as Parameters<typeof onRequest>[0]
    const redirectResponse = await onRequest(redirectContext, async () => Response.redirect('https://site.example/', 302)) as Response
    expect(redirectResponse.status).toBe(302)
    expect(redirectResponse.headers.get('X-Content-Type-Options')).toBe('nosniff')
  })
})

import { describe, expect, it } from 'vitest'
import { hasLeadContentImage, sanitizeContentHtml, sanitizeFeedHtml } from './sanitize'

describe('sanitizeContentHtml', () => {
  it('preserves allowed images, including images with the modal-img class', () => {
    const result = sanitizeContentHtml(`
      <p>
        <img src="ordinary.jpg" alt="Ordinary image" class="photo">
        <img src="modal.jpg" alt="Modal image" class="photo modal-img">
      </p>
    `)

    expect(result).toContain('src="ordinary.jpg"')
    expect(result).toContain('alt="Ordinary image"')
    expect(result).toContain('src="modal.jpg"')
    expect(result).toContain('class="photo modal-img"')
  })

  it('promotes lead images and detail media while preserving channel-scoped links', () => {
    const html = `
      <a href="/search/result?q=%23news">#news</a>
      <img src="emoji.webp" class="tg-emoji" loading="lazy" />
      <img src="lead.jpg" alt="Lead" loading="lazy" />
      <img src="modal.jpg" class="modal-img" loading="lazy" fetchpriority="low" />
      <video src="clip.mp4" preload="none" loading="lazy" controls></video>
    `
    const listResult = sanitizeContentHtml(html, 'beta', { promoteLeadImage: true })
    expect(listResult).toContain('href="/search/result?q=%23news&amp;channel=beta"')
    expect(listResult).toContain('<img src="lead.jpg" alt="Lead" fetchpriority="high" />')
    expect(listResult).toContain('<img src="modal.jpg" class="modal-img" loading="lazy" fetchpriority="low" />')
    expect(listResult).toContain('<video src="clip.mp4" preload="none" loading="lazy" controls></video>')

    const detailResult = sanitizeContentHtml(html, 'beta', { isDetail: true, promoteLeadImage: true })
    expect(detailResult).toContain('<video src="clip.mp4" preload="metadata" controls></video>')
  })

  it('preserves 0-JS multi-image dialog radio attributes and strips the dialog from feeds', () => {
    const html = `
      <dialog class="modal" id="modal-1-0" popover="auto" aria-label="Image preview">
        <div class="modal__slide">
          <input type="radio" name="modal-1-0-slide" id="modal-1-0-slide-0" class="modal__radio" aria-label="Image 1 of 2" checked autofocus />
          <label for="modal-1-0-slide-1" class="modal__nav modal__nav--next"><span class="sr-only">Next image (2 of 2)</span><span aria-hidden="true">&#8250;</span></label>
          <div class="modal__surface"><img class="modal-img" src="a.jpg" alt="A" loading="lazy" fetchpriority="low" /></div>
        </div>
      </dialog>
    `

    const content = sanitizeContentHtml(html, '', { isDetail: true, promoteLeadImage: true })
    expect(content).toContain('name="modal-1-0-slide"')
    expect(content).toContain('checked')
    expect(content).toContain('autofocus')
    expect(content).toContain('for="modal-1-0-slide-1"')

    const feed = sanitizeFeedHtml(html)
    expect(feed).not.toContain('modal-1-0')
    expect(feed).not.toContain('modal__radio')
  })
})

describe('hasLeadContentImage', () => {
  it('ignores modal images and emoji icons', () => {
    expect(hasLeadContentImage('<img class="tg-emoji" src="a.webp" /><img class="modal-img" src="b.jpg" />')).toBe(false)
    expect(hasLeadContentImage('<img class="photo" src="c.jpg" />')).toBe(true)
  })
})

describe('sanitizeFeedHtml', () => {
  it('removes modal images while preserving other allowed content', () => {
    const result = sanitizeFeedHtml(`
      <p>
        <strong>Allowed text</strong>
        <img src="ordinary.jpg" alt="Ordinary image" class="photo">
        <img src="modal.jpg" alt="Modal image" class="photo modal-img">
      </p>
    `)

    expect(result).toContain('<strong>Allowed text</strong>')
    expect(result).toContain('src="ordinary.jpg"')
    expect(result).not.toContain('src="modal.jpg"')
    expect(result).not.toContain('modal-img')
  })
})

describe.each([
  ['sanitizeContentHtml', sanitizeContentHtml],
  ['sanitizeFeedHtml', sanitizeFeedHtml],
])('%s safety', (_name, sanitize) => {
  it('scopes inline local tags without changing external links or weakening sanitization', () => {
    const html = '<a href="/search/result?q=%23AI">#AI</a><a href="https://example.com/search/result?q=test">External</a><a href="javascript:alert(1)" onclick="alert(1)">Unsafe</a>'
    const selected = sanitize(html, 'beta')
    expect(selected).toContain('href="/search/result?q=%23AI&amp;channel=beta"')
    expect(selected).toContain('href="https://example.com/search/result?q=test"')
    expect(selected).not.toContain('javascript:')
    expect(selected).not.toContain('onclick')
    expect(sanitize(html)).not.toContain('channel=')
  })

  it('removes scripts and dangerous attributes', () => {
    const result = sanitize(`
      <p onclick="alert('click')">
        <strong>Allowed text</strong>
        <a href="javascript:alert('link')">Link</a>
        <img src="ordinary.jpg" onerror="alert('image')">
        <script>alert('script')</script>
      </p>
    `)

    expect(result).toContain('<strong>Allowed text</strong>')
    expect(result).toContain('src="ordinary.jpg"')
    expect(result).not.toContain('<script')
    expect(result).not.toContain('javascript:')
    expect(result).not.toContain('onclick=')
    expect(result).not.toContain('onerror=')
    expect(result).not.toContain('alert(\'script\')')
  })

  it('preserves the semantic sticker fallback', () => {
    const result = sanitize('<span class="sticker-fallback" role="img" aria-label="Sticker unavailable">Sticker unavailable</span>')

    expect(result).toBe('<span class="sticker-fallback" role="img" aria-label="Sticker unavailable">Sticker unavailable</span>')
  })
})

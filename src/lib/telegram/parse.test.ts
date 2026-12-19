import * as cheerio from 'cheerio'
import { describe, expect, it } from 'vitest'
import { extractPost } from './parse'

const options = { channel: 'beta', telegramHost: 'telegram.me', staticProxy: '', isMultiChannel: true, isPrimaryChannel: false }

function message(dataPost: string) {
  return cheerio.load(`<div class="tgme_widget_message" data-post="${dataPost}">
    <div class="tgme_widget_message_text">Hello <a href="?q=%23tag">#tag</a></div>
    <a class="tgme_widget_message_date"><time datetime="2026-01-01T00:00:00Z"></time></a>
  </div>`)
}

describe('telegram post IDs', () => {
  it('prefixes secondary channel IDs and rewrites tags', async () => {
    const post = await extractPost(message('Beta/123'), null, options)
    expect(post.id).toBe('beta-123')
    expect(post.tags).toEqual(['tag'])
    expect(post.content).toContain('/search/result?q=%23tag')
  })

  it('keeps primary and single-channel IDs compatible', async () => {
    expect((await extractPost(message('beta/123'), null, { ...options, isPrimaryChannel: true })).id).toBe('123')
    expect((await extractPost(message('beta/123'), null, { ...options, isMultiChannel: false })).id).toBe('123')
  })

  it.each(['', 'other/beta/123', 'other/123'])('does not manufacture IDs from missing or mismatched data-post: %s', async (dataPost) => {
    expect((await extractPost(message(dataPost), null, options)).id).toBe('')
  })

  it('renders 0-JS multi-image preview dialogs with prev/next navigation and counter', async () => {
    const $ = cheerio.load(`<div class="tgme_widget_message" data-post="beta/42">
      <a class="tgme_widget_message_photo_wrap" style="width:800px;background-image:url('https://cdn.example/1.jpg')"><i style="padding-top:75%"></i></a>
      <a class="tgme_widget_message_photo_wrap" style="width:600px;background-image:url('https://cdn.example/2.jpg')"><i style="padding-top:100%"></i></a>
      <div class="tgme_widget_message_text">Album post</div>
      <a class="tgme_widget_message_date"><time datetime="2026-01-01T00:00:00Z"></time></a>
    </div>`)
    const post = await extractPost($, null, { ...options, index: 0, staticProxy: '/static/' })
    const rendered = cheerio.load(post.content)

    expect(rendered('dialog.modal')).toHaveLength(2)
    expect(rendered('#modal-beta-42-0 input.modal__radio')).toHaveLength(2)
    expect(rendered('#modal-beta-42-0-slide-0').attr('checked')).toBeDefined()
    expect(rendered('#modal-beta-42-1-slide-1').attr('checked')).toBeDefined()
    expect(rendered('#modal-beta-42-0 .modal__nav--prev').first().attr('for')).toBe('modal-beta-42-0-slide-1')
    expect(rendered('#modal-beta-42-0 .modal__nav--next').first().attr('for')).toBe('modal-beta-42-0-slide-1')
    expect(rendered('#modal-beta-42-0 .modal__counter').first().text()).toBe('1 / 2')
    expect(rendered('.image-preview-button img').first().attr('fetchpriority')).toBe('high')
  })

  it('sets video poster, dimensions, lazy preload and strips empty forwarded-from and empty link-preview images', async () => {
    const $ = cheerio.load(`<div class="tgme_widget_message" data-post="beta/43">
      <div class="tgme_widget_message_forwarded_from">Forwarded from </div>
      <div class="tgme_widget_message_video_wrap" style="width:640px">
        <i class="tgme_widget_message_video_thumb" style="padding-top:56.25%;background-image:url('https://cdn.example/thumb.jpg')"></i>
        <video src="https://cdn.example/video.mp4"></video>
      </div>
      <audio class="tgme_widget_message_voice" src="https://cdn.example/voice.ogg"></audio>
      <a class="tgme_widget_message_link_preview" href="https://example.com">
        <i class="link_preview_image"></i>
        <div class="link_preview_site_name">Example</div>
      </a>
      <div class="tgme_widget_message_text">Media post</div>
      <a class="tgme_widget_message_date"><time datetime="2026-01-01T00:00:00Z"></time></a>
    </div>`)
    const post = await extractPost($, null, { ...options, index: 2, staticProxy: '/static/' })
    const rendered = cheerio.load(post.content)

    expect(rendered('.tgme_widget_message_forwarded_from')).toHaveLength(0)
    expect(rendered('video').attr('poster')).toBe('/static/https://cdn.example/thumb.jpg')
    expect(rendered('video').attr('width')).toBe('640')
    expect(rendered('video').attr('height')).toBe('360')
    expect(rendered('video').attr('preload')).toBe('none')
    expect(rendered('video').attr('loading')).toBe('lazy')
    expect(rendered('audio').attr('preload')).toBe('none')
    expect(rendered('audio').attr('loading')).toBe('lazy')
    expect(rendered('.link_preview_image')).toHaveLength(0)
    expect(rendered('.tgme_widget_message_link_preview').attr('rel')).toBe('noopener noreferrer')
  })
})

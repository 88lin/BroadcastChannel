import type { AnyNode, CheerioAPI } from 'cheerio'
import type { Post, Reaction } from '../../types'
import type { ExtractPostOptions, MessageSelection } from './types'
import { modifyHTMLContent } from './content'
import { getCustomEmojiImage, normalizeEmoji } from './emoji'
import { getAudio, getForwardedFrom, getImages, getImageStickers, getLinkPreview, getReply, getTgsStickers, getVideo, getVideoStickers } from './media'
import { renderRawContent } from './renderers/raw'
import { normalizeUrlAttributes } from './url'

const TITLE_PREVIEW_REGEX = /^.*?(?=[。\n]|http\S)/

function isNonEmptyString(value: string | null | undefined): value is string {
  return Boolean(value)
}

function collectTags($: CheerioAPI, content: MessageSelection): string[] {
  const tags: string[] = []

  for (const tagNode of content.find('a[href^="?q="]').toArray()) {
    const tagLink = $(tagNode)
    const tagText = tagLink.text()

    tagLink.attr('href', `/search/result?q=${encodeURIComponent(tagText)}`)

    const normalizedTag = tagText.replace('#', '')
    if (normalizedTag) {
      tags.push(normalizedTag)
    }
  }

  return tags
}

function renderPostContent(
  $: CheerioAPI,
  message: MessageSelection,
  content: MessageSelection,
  options: ExtractPostOptions & { id: string, title: string },
): string {
  const { channel, staticProxy, index = 0, id, title, isMultiChannel, allChannels } = options

  return [
    getForwardedFrom($, message),
    getReply($, message, { channel, isMultiChannel, channels: allChannels }),
    getImages($, message, { staticProxy, id, index, title }),
    getVideo($, message, { staticProxy, index }),
    getAudio($, message, { staticProxy, index }),
    content.html(),
    getImageStickers($, message, { staticProxy, index }),
    getTgsStickers($, message, { staticProxy, index }),
    getVideoStickers($, message, { staticProxy, index }),
    ...renderRawContent($, message, { staticProxy }),
    getLinkPreview($, message, { staticProxy, index }),
  ]
    .filter(isNonEmptyString)
    .join('')
}

function getReactions($: CheerioAPI, message: MessageSelection, telegramHost: string, staticProxy: string): Reaction[] {
  const reactions: Reaction[] = []

  for (const reactionNode of message.find('.tgme_widget_message_reactions .tgme_reaction').toArray()) {
    const reaction = $(reactionNode)
    const isPaid = reaction.hasClass('tgme_reaction_paid')
    let emoji = ''
    let emojiId: string | undefined
    let emojiImage: string | undefined

    const standardEmoji = reaction.find('.emoji b')
    if (standardEmoji.length) {
      emoji = normalizeEmoji(standardEmoji.text().trim())
    }

    const tgEmoji = reaction.find('tg-emoji')
    if (tgEmoji.length && !emoji) {
      emojiId = tgEmoji.attr('emoji-id')
      const customEmojiImage = getCustomEmojiImage(emojiId, { telegramHost, staticProxy })
      if (customEmojiImage) {
        emojiImage = customEmojiImage
      }
    }

    if (isPaid && !emoji && !emojiImage) {
      emoji = '\u2B50'
    }

    const clone = reaction.clone()
    clone.find('.emoji, tg-emoji, i').remove()
    const count = clone.text().trim()

    if (count) {
      reactions.push({
        emoji,
        emojiId,
        emojiImage,
        count,
        isPaid,
      })
    }
  }

  return reactions
}

export async function extractPost($: CheerioAPI, item: AnyNode | null, options: ExtractPostOptions): Promise<Post> {
  const { channel, telegramHost, staticProxy, index = 0, reactionsEnabled, isMultiChannel, isPrimaryChannel = true } = options
  const message = item ? $(item).find('.tgme_widget_message') : $('.tgme_widget_message')
  normalizeUrlAttributes($, message)
  const hasReplyText = message.find('.js-message_reply_text').length > 0
  const content = await modifyHTMLContent(
    $,
    message.find(hasReplyText ? '.tgme_widget_message_text.js-message_text' : '.tgme_widget_message_text'),
    { index, telegramHost, staticProxy, normalizeUrls: false },
  )
  const contentText = content.text()
  const title = contentText.match(TITLE_PREVIEW_REGEX)?.[0] ?? contentText
  const dataPost = message.attr('data-post') ?? ''
  const prefix = `${channel}/`
  const rawId = dataPost.toLowerCase().startsWith(prefix.toLowerCase()) ? dataPost.slice(prefix.length) : ''
  const id = rawId && isMultiChannel && !isPrimaryChannel ? `${channel}-${rawId}` : rawId
  const tags = collectTags($, content)
  const contentHtml = renderPostContent($, message, content, {
    channel,
    telegramHost,
    staticProxy,
    index,
    reactionsEnabled,
    isMultiChannel,
    allChannels: options.allChannels,
    id,
    title,
  })
  const hasFile = message.find('.tgme_widget_message_document_wrap').length > 0
  const hasImage = message.find('.tgme_widget_message_photo_wrap').length > 0
    || message.find('.tgme_widget_message_video_wrap').length > 0
    || message.find('.tgme_widget_message_roundvideo_wrap').length > 0
    || message.find('.link_preview_image').length > 0

  return {
    id,
    title,
    type: message.attr('class')?.includes('service_message') ? 'service' : 'text',
    datetime: message.find('.tgme_widget_message_date time').attr('datetime') ?? '',
    tags,
    text: contentText,
    content: contentHtml,
    hasImage,
    hasFile,
    reactions: reactionsEnabled ? getReactions($, message, telegramHost, staticProxy) : [],
  }
}

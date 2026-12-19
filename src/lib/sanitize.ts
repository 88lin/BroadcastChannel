import sanitizeHtml from 'sanitize-html'
import { withChannel } from './channels'

const mediaTags = ['img', 'video', 'audio', 'source']
const interactiveTags = ['button', 'dialog', 'input', 'label']
const telegramTags = ['tg-spoiler']
const contentSanitizeOptions = {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat(mediaTags, interactiveTags, telegramTags),
  allowedAttributes: {
    ...sanitizeHtml.defaults.allowedAttributes,
    '*': [
      'aria-controls',
      'aria-hidden',
      'aria-label',
      'class',
      'id',
      'popover',
      'role',
      'style',
      'tabindex',
      'title',
    ],
    'a': ['href', 'name', 'target', 'rel', 'title', 'class'],
    'audio': ['src', 'controls', 'preload', 'loading'],
    'button': ['type', 'class', 'popovertarget', 'popovertargetaction', 'aria-label'],
    'img': ['src', 'srcset', 'alt', 'title', 'width', 'height', 'loading', 'fetchpriority', 'class'],
    'input': ['type', 'id', 'name', 'checked', 'autofocus', 'class', 'aria-label', 'aria-controls'],
    'label': ['for', 'class'],
    'source': ['src', 'srcset', 'type'],
    'th': ['scope'],
    'video': [
      'src',
      'width',
      'height',
      'poster',
      'controls',
      'preload',
      'loading',
      'muted',
      'autoplay',
      'loop',
      'playsinline',
      'webkit-playsinline',
      'disablepictureinpicture',
      'aria-label',
    ],
  },
  allowedStyles: {
    '*': {
      'background': [/^(?!.*javascript:)[^;]+$/i],
      'background-image': [/^url\((?!.*javascript:)[^)]+\)$/i],
      'background-position': [/^[\w\s.%+-]+$/],
      'background-size': [/^[\w\s.%+/-]+$/],
      'height': [/^\d+(?:\.\d+)?(?:px|%)$/],
      'padding-top': [/^\d+(?:\.\d+)?%$/],
      'width': [/^\d+(?:\.\d+)?(?:px|%)$/],
    },
  },
}

export interface SanitizeContentOptions {
  isDetail?: boolean
  promoteLeadImage?: boolean
}

const IMG_TAG_REGEX = /<img\b[^>]*>/gi
const CLASS_ATTR_REGEX = /\bclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i
const NON_LEAD_IMAGE_CLASSES = new Set(['modal-img', 'emoji', 'tg-emoji'])

function getClassTokens(className?: string): string[] {
  return (className ?? '').split(/\s+/).filter(Boolean)
}

function isLeadImageClassList(className?: string): boolean {
  return !getClassTokens(className).some(token => NON_LEAD_IMAGE_CLASSES.has(token))
}

export function hasLeadContentImage(content: string): boolean {
  for (const match of content.matchAll(IMG_TAG_REGEX)) {
    const classMatch = match[0].match(CLASS_ATTR_REGEX)
    const className = classMatch?.[1] ?? classMatch?.[2] ?? classMatch?.[3]
    if (isLeadImageClassList(className)) {
      return true
    }
  }
  return false
}

function createChannelLinkTransform(channel: string) {
  return (tagName: string, attribs: Record<string, string>) => ({
    tagName,
    attribs: channel && attribs.href?.startsWith('/search/result?')
      ? { ...attribs, href: withChannel(attribs.href, channel) }
      : attribs,
  })
}

export function sanitizeContentHtml(
  content: string,
  channel = '',
  options: SanitizeContentOptions = {},
): string {
  const { isDetail = false, promoteLeadImage = false } = options
  const linkTransform = createChannelLinkTransform(channel)

  if (!isDetail && !promoteLeadImage) {
    return sanitizeHtml(content, {
      ...contentSanitizeOptions,
      transformTags: {
        a: linkTransform,
      },
    })
  }

  let hasPromotedLeadImage = false
  const promoteMedia = (tagName: string, attribs: Record<string, string>) => {
    const nextAttribs = { ...attribs }
    delete nextAttribs.loading
    if (nextAttribs.preload === 'none') {
      nextAttribs.preload = 'metadata'
    }
    return { tagName, attribs: nextAttribs }
  }

  return sanitizeHtml(content, {
    ...contentSanitizeOptions,
    transformTags: {
      a: linkTransform,
      img(tagName, attribs) {
        const classes = getClassTokens(attribs.class)
        if (classes.includes('modal-img')) {
          return { tagName, attribs }
        }

        const nextAttribs = { ...attribs }
        if (isDetail) {
          delete nextAttribs.loading
        }
        if (!hasPromotedLeadImage && isLeadImageClassList(attribs.class)) {
          delete nextAttribs.loading
          nextAttribs.fetchpriority = 'high'
          hasPromotedLeadImage = true
        }
        return { tagName, attribs: nextAttribs }
      },
      ...(isDetail ? { video: promoteMedia, audio: promoteMedia } : {}),
    },
  })
}

export function sanitizeFeedHtml(content: string, channel = ''): string {
  return sanitizeHtml(content, {
    ...contentSanitizeOptions,
    transformTags: {
      a: createChannelLinkTransform(channel),
    },
    exclusiveFilter(frame) {
      return (frame.tag === 'img' && Boolean(frame.attribs.class?.includes('modal-img')))
        || (frame.tag === 'dialog' && Boolean(frame.attribs.class?.includes('modal')))
    },
  })
}

import type { APIContext } from 'astro'
import type { ChannelInfo, Post } from '../types'
import { getSelectedChannel, withChannel } from './channels'
import { sanitizeFeedHtml } from './sanitize'
import { getChannelInfo } from './telegram'
import { getChannelTitle } from './telegram/channel-titles'

// eslint-disable-next-line no-control-regex
const INVALID_XML_CONTROL_CHAR_REGEX = /[\u0000-\u0008\v\f\u000E-\u001F\u007F]/g

export interface FeedData {
  channel: ChannelInfo
  posts: readonly Post[]
  siteUrl: URL
  tag: string | null
  title: string
  channelFilter?: string
}

export interface JsonFeedData {
  version: string
  title: string
  description: string
  home_page_url: string
  feed_url: string
  items: {
    id: string
    url: string
    title: string | undefined
    summary: string | undefined
    date_published: string
    tags: readonly string[]
    content_html: string
  }[]
}

function escapeXml(value: string): string {
  return value
    .replace(INVALID_XML_CONTROL_CHAR_REGEX, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&apos;')
}

function toIsoDate(value: string | undefined): string | null {
  if (!value) {
    return null
  }
  const timestamp = Date.parse(value)
  return Number.isNaN(timestamp) ? null : new Date(timestamp).toISOString()
}

function getFeedUrl(siteUrl: URL, filename: string, tag: string | null, channelFilter = ''): string {
  const url = new URL(filename, siteUrl)
  if (tag) {
    url.searchParams.set('tag', tag)
  }
  return withChannel(url.toString(), channelFilter)
}

export function buildJsonFeed({ channel, posts, siteUrl, title, tag, channelFilter = '' }: FeedData): JsonFeedData {
  return {
    version: 'https://jsonfeed.org/version/1.1',
    title,
    description: channel.description,
    home_page_url: withChannel(siteUrl.toString(), channelFilter),
    feed_url: getFeedUrl(siteUrl, 'rss.json', tag, channelFilter),
    items: posts.map((item) => {
      const itemUrl = new URL(`posts/${item.id}`, siteUrl).toString()

      return {
        id: itemUrl,
        url: itemUrl,
        title: item.title || undefined,
        summary: item.description,
        date_published: toIsoDate(item.datetime) ?? new Date().toISOString(),
        tags: item.tags,
        content_html: sanitizeFeedHtml(item.content, channelFilter),
      }
    }),
  }
}

export function buildAtomFeed({ channel, posts, siteUrl, title, tag, channelFilter = '' }: FeedData): string {
  const homeUrl = withChannel(siteUrl.toString(), channelFilter)
  const feedUrl = getFeedUrl(siteUrl, 'atom.xml', tag, channelFilter)
  const postDates = posts
    .map(post => toIsoDate(post.datetime))
    .filter((value): value is string => Boolean(value))
  const feedUpdated = postDates.reduce(
    (latest, current) => (current > latest ? current : latest),
    postDates[0] ?? new Date().toISOString(),
  )
  const authorName = channel.title.trim() || siteUrl.hostname

  const entries = posts.map((item) => {
    const itemUrl = new URL(`posts/${item.id}`, siteUrl).toString()
    const itemDate = toIsoDate(item.datetime) ?? feedUpdated
    const itemTitle = item.title.trim() || `Post #${item.id}`
    const categories = item.tags
      .map(itemTag => `    <category term="${escapeXml(itemTag)}" />`)
      .join('\n')
    const summary = item.description
      ? `    <summary>${escapeXml(item.description)}</summary>`
      : null
    const contentHtml = sanitizeFeedHtml(item.content, channelFilter)

    return [
      '  <entry>',
      `    <id>${escapeXml(itemUrl)}</id>`,
      `    <title>${escapeXml(itemTitle)}</title>`,
      `    <link href="${escapeXml(itemUrl)}" rel="alternate" type="text/html" />`,
      `    <published>${itemDate}</published>`,
      `    <updated>${itemDate}</updated>`,
      categories || null,
      summary,
      `    <content type="html">${escapeXml(contentHtml)}</content>`,
      '  </entry>',
    ].filter(Boolean).join('\n')
  }).join('\n')

  const subtitle = channel.description
    ? `  <subtitle>${escapeXml(channel.description)}</subtitle>`
    : null

  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `  <id>${escapeXml(feedUrl)}</id>`,
    `  <title>${escapeXml(title)}</title>`,
    subtitle,
    `  <updated>${feedUpdated}</updated>`,
    `  <link href="${escapeXml(homeUrl)}" rel="alternate" type="text/html" />`,
    `  <link href="${escapeXml(feedUrl)}" rel="self" type="application/atom+xml" />`,
    '  <author>',
    `    <name>${escapeXml(authorName)}</name>`,
    '  </author>',
    entries || null,
    '</feed>',
  ].filter(Boolean).join('\n')
}

export async function getFeedData(context: APIContext): Promise<FeedData> {
  const tag = context.url.searchParams.get('tag')
  const channelFilter = getSelectedChannel(context)
  const channel = await getChannelInfo(context, {
    q: tag ? `#${tag}` : '',
    channel: channelFilter,
  })
  const siteUrl = new URL(context.locals.SITE_URL, context.url.origin)
  siteUrl.search = ''
  const selectedTitle = channelFilter ? await getChannelTitle(context, channelFilter) : ''

  return {
    channel,
    posts: channel.posts ?? [],
    siteUrl,
    tag,
    channelFilter,
    title: `${tag ? `${tag} | ` : ''}${selectedTitle ? `${selectedTitle} | ` : ''}${channel.title}`,
  }
}

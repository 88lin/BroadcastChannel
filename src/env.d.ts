/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

// These browser-only side-effect imports register grammars on the shared Prism instance.
declare module 'prismjs-components-importer/cjs/*' {}

declare namespace App {
  interface Locals {
    SITE_URL: string
    RSS_URL: string
    ATOM_URL: string
    RSS_PREFIX: string
  }
}

declare module 'sanitize-html' {
  export interface SanitizeHtmlFrame {
    tag: string
    attribs: Record<string, string>
  }

  export interface SanitizeHtmlTag {
    tagName: string
    attribs: Record<string, string>
  }

  export type SanitizeHtmlTransformer = (
    tagName: string,
    attribs: Record<string, string>,
  ) => SanitizeHtmlTag

  export interface SanitizeHtmlOptions {
    allowedTags?: string[]
    allowedAttributes?: Record<string, string[]>
    allowedStyles?: Record<string, Record<string, RegExp[]>>
    exclusiveFilter?: (frame: SanitizeHtmlFrame) => boolean
    transformTags?: Record<string, string | SanitizeHtmlTransformer>
  }

  interface SanitizeHtml {
    (dirty: string, options?: SanitizeHtmlOptions): string
    defaults: {
      allowedTags: string[]
      allowedAttributes: Record<string, string[]>
    }
  }

  const sanitizeHtml: SanitizeHtml

  export default sanitizeHtml
}

import { Marked } from 'marked'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const slug = (s: string) => s.toLowerCase().replace(/<[^>]+>|&#?\w+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Renders admin-written Markdown. Raw HTML is shown as text and only safe link targets survive. */
const md = new Marked({
  renderer: {
    html: ({ text }) => esc(text),
    image: ({ text }) => esc(text),
    link({ href, tokens }) {
      const label = this.parser.parseInline(tokens)
      if (!/^(https:\/\/|\/(?!\/)|#)/.test(href)) return label
      return `<a href="${esc(href)}"${href.startsWith('https') ? ' rel="noopener" target="_blank"' : ''}>${label}</a>`
    },
    heading({ tokens, depth }) {
      const text = this.parser.parseInline(tokens)
      const level = Math.min(Math.max(depth, 2), 4)
      return `<h${level} id="${slug(text)}">${text}</h${level}>`
    },
  },
})
export const renderMarkdown = (body: string) => md.parse(body, { async: false })

import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { serializeJsonLd } from '../../utils/structuredData'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const DIST_DIR = path.resolve(__dirname, '../../../dist')

export const resolveSiteUrl = (): string => {
  const fromEnv = process.env.VITE_SITE_URL
  if (fromEnv) return fromEnv.replace(/\/$/, '')
  return 'https://ranking.fedv.es'
}

export const escapeXml = (text: string): string =>
  text.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      case "'":
        return '&apos;'
      default:
        return ch
    }
  })

export const escapeHtml = escapeXml
export const escapeHtmlAttr = escapeXml

export const isSafePathSegment = (id: string): boolean => {
  if (!id || id.includes('/') || id.includes('\\') || id.includes('..')) return false
  for (let i = 0; i < id.length; i++) {
    const code = id.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f) return false
  }
  return true
}

const replaceMetaContent = (html: string, pattern: RegExp, newContent: string): string =>
  html.replace(pattern, (_match, prefix: string, suffix: string) => `${prefix}${escapeHtmlAttr(newContent)}${suffix}`)

export const buildEntityHtml = (
  template: string,
  {
    title,
    description,
    canonicalUrl,
    omitBrandSuffix = false,
    robots,
    ogImage,
  }: {
    title: string
    description: string
    canonicalUrl: string
    omitBrandSuffix?: boolean
    robots?: string
    ogImage?: string
  }
): string => {
  const fullTitle = omitBrandSuffix ? title : `${title} · Ranking FEDV`
  let html = template

  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtmlAttr(fullTitle)}</title>`)

  html = replaceMetaContent(html, /(<meta\s+name="description"\s+content=")[^"]*(")/, description)
  html = replaceMetaContent(html, /(<meta\s+property="og:title"\s+content=")[^"]*(")/, fullTitle)
  html = replaceMetaContent(html, /(<meta\s+property="og:description"\s+content=")[^"]*(")/, description)
  html = replaceMetaContent(html, /(<meta\s+property="og:url"\s+content=")[^"]*(")/, canonicalUrl)
  if (ogImage) {
    html = replaceMetaContent(html, /(<meta\s+property="og:image"\s+content=")[^"]*(")/, ogImage)
    html = replaceMetaContent(html, /(<meta\s+name="twitter:image"\s+content=")[^"]*(")/, ogImage)
  }
  html = replaceMetaContent(html, /(<meta\s+name="twitter:title"\s+content=")[^"]*(")/, fullTitle)
  html = replaceMetaContent(html, /(<meta\s+name="twitter:description"\s+content=")[^"]*(")/, description)

  html = html.replace(
    /(<link\s+rel="canonical"\s+href=")[^"]*(")/,
    (_match, prefix: string, suffix: string) => `${prefix}${escapeHtmlAttr(canonicalUrl)}${suffix}`
  )

  if (robots) {
    if (/<meta\s+name="robots"/.test(html)) {
      html = replaceMetaContent(html, /(<meta\s+name="robots"\s+content=")[^"]*(")/, robots)
    } else {
      html = html.replace('</head>', `  <meta name="robots" content="${escapeHtmlAttr(robots)}">\n</head>`)
    }
  }

  return html
}

/** Navegación principal en el HTML crudo: enlaza las secciones desde cualquier página prerenderizada. */
export const buildSiteNav = (siteUrl: string): string => {
  const items: Array<[string, string]> = [
    ['Inicio', '/'],
    ['Ranking general', '/ranking/general'],
    ['Equipos', '/equipos'],
    ['Regiones', '/regiones'],
    ['Campeonatos', '/campeonatos'],
    ['Cómo funciona', '/como-funciona'],
    ['Glosario', '/glosario'],
  ]
  const links = items
    .map(([label, path]) => `<li><a href="${escapeHtmlAttr(`${siteUrl}${path}`)}">${escapeHtml(label)}</a></li>`)
    .join('')
  return `<nav aria-label="Navegación principal"><ul>${links}</ul></nav>`
}

/** Migas de pan; el último elemento (sin path) es la página actual. */
export const buildBreadcrumbNav = (
  items: Array<{ name: string; path?: string }>,
  siteUrl: string
): string => {
  const parts = [`<a href="${escapeHtmlAttr(`${siteUrl}/`)}">Inicio</a>`]
  for (const item of items) {
    parts.push(
      item.path
        ? `<a href="${escapeHtmlAttr(`${siteUrl}${item.path}`)}">${escapeHtml(item.name)}</a>`
        : `<span>${escapeHtml(item.name)}</span>`
    )
  }
  return `<nav aria-label="Migas de pan"><p>${parts.join(' › ')}</p></nav>`
}

export const buildEntityHtmlWithBody = (
  template: string,
  {
    title,
    description,
    canonicalUrl,
    omitBrandSuffix = false,
    robots,
    ogImage,
    jsonLd,
    staticBody,
  }: {
    title: string
    description: string
    canonicalUrl: string
    omitBrandSuffix?: boolean
    robots?: string
    ogImage?: string
    jsonLd?: Record<string, unknown>[]
    staticBody?: string
  }
): string => {
  let html = buildEntityHtml(template, {
    title,
    description,
    canonicalUrl,
    omitBrandSuffix,
    robots,
    ogImage,
  })

  if (jsonLd && jsonLd.length > 0) {
    const script = `<script type="application/ld+json">${serializeJsonLd(jsonLd)}</script>`
    html = html.replace('</head>', `${script}\n</head>`)
  }

  if (staticBody) {
    const siteUrl = new URL(canonicalUrl).origin
    const section = `<section id="seo-static" class="seo-static" aria-label="Resumen para buscadores">\n${buildSiteNav(siteUrl)}\n${staticBody}\n</section>\n`
    html = html.replace('<div id="root">', `${section}<div id="root">`)
  }

  return html
}

export const writeEntityHtml = async (
  relativePath: string,
  html: string,
  seenPaths: Set<string>,
  distDir = DIST_DIR
) => {
  const normalizedKey = relativePath.toLowerCase()
  if (seenPaths.has(normalizedKey)) {
    console.warn(`⚠️  Colisión de ruta (case-insensitive): ${relativePath}`)
    return
  }
  seenPaths.add(normalizedKey)

  const filePath = path.join(distDir, relativePath, 'index.html')
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, html, 'utf8')
}

export const writeRootHtml = async (html: string, distDir = DIST_DIR) => {
  await writeFile(path.join(distDir, 'index.html'), html, 'utf8')
}

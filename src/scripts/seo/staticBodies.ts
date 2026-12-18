import { SURFACES, SURFACE_LABELS, type SurfaceSlug } from '../../constants/surfaces'
import {
  AGGREGATE_SURFACE_REPRESENTATIVE,
  RANKING_SURFACE_DB,
  type TeamSeasonRankingRow,
} from '../../constants/rankingSurfaces'
import { ABOUT_FAQ_ITEMS } from '../../constants/aboutFaq'
import { GLOSSARY_TERMS } from '../../constants/glossary'
import {
  getRegionPublicUrl,
  getTeamPublicUrl,
  getTournamentPublicUrl,
} from '../../utils/publicUrls'
import {
  buildTournamentPageTitle,
} from '../../utils/seoTitles'
import { buildBreadcrumbNav, escapeHtml, escapeHtmlAttr } from './html'
import type {
  PositionRow,
  RankingListItem,
  RegionRow,
  RegionTeamRow,
  SeoBuildContext,
  TeamRow,
  TournamentRow,
} from './types'

const MODALITY_ROWS = [
  { label: 'General', rankKey: 'global_rank', pointsKey: 'global_points' },
  { label: 'Playa mixto', rankKey: 'beach_mixed_rank', pointsKey: 'beach_mixed_points' },
  { label: 'Playa open', rankKey: 'beach_open_rank', pointsKey: 'beach_open_points' },
  { label: 'Playa women', rankKey: 'beach_women_rank', pointsKey: 'beach_women_points' },
  { label: 'Césped mixto', rankKey: 'grass_mixed_rank', pointsKey: 'grass_mixed_points' },
  { label: 'Césped open', rankKey: 'grass_open_rank', pointsKey: 'grass_open_points' },
  { label: 'Césped women', rankKey: 'grass_women_rank', pointsKey: 'grass_women_points' },
] as const

/** Clasificación completa en el prerender (el ranking tiene decenas de equipos, no miles). */
export const RANKING_PRERENDER_LIMIT = 500

export type TeamResult = { tournament: TournamentRow; position: number; points: number | null }

export type TeamStaticExtras = {
  results?: TeamResult[]
  regionPath?: string
  regionTeams?: RegionTeamRow[]
}

export type TournamentStaticExtras = {
  regionPath?: string
  sameYear?: TournamentRow[]
}

export type RegionStaticExtras = {
  tournaments?: TournamentRow[]
}

const unwrap = <T,>(value: T | T[] | null | undefined): T | null => {
  if (!value) return null
  return Array.isArray(value) ? value[0] ?? null : value
}

const seoOf = (t: TournamentRow): Parameters<typeof buildTournamentPageTitle>[0] => ({
  type: t.type,
  year: t.year,
  surface: t.surface,
  category: t.category,
  region: unwrap(t.region),
})

const tournamentTitleOf = (t: TournamentRow): string => buildTournamentPageTitle(seoOf(t))

const tournamentLink = (t: TournamentRow, siteUrl: string): string =>
  `<a href="${escapeHtmlAttr(`${siteUrl}${getTournamentPublicUrl(t)}`)}">${escapeHtml(tournamentTitleOf(t))}</a>`

/** Resultados de cada equipo (campeonato, puesto, puntos), del más reciente al más antiguo. */
export const buildResultsByTeamId = (
  tournaments: TournamentRow[],
  positionsByTournament: Map<string, PositionRow[]>
): Map<string, TeamResult[]> => {
  const byTeam = new Map<string, TeamResult[]>()
  for (const tournament of tournaments) {
    for (const row of positionsByTournament.get(tournament.id) ?? []) {
      const team = unwrap(row.teams)
      if (!team?.id) continue
      const list = byTeam.get(team.id) ?? []
      list.push({ tournament, position: row.position, points: row.points })
      byTeam.set(team.id, list)
    }
  }
  for (const list of byTeam.values()) {
    list.sort(
      (a, b) =>
        b.tournament.year - a.tournament.year ||
        tournamentTitleOf(a.tournament).localeCompare(tournamentTitleOf(b.tournament), 'es')
    )
  }
  return byTeam
}

const rankingSlugOf = (t: TournamentRow): SurfaceSlug | null => {
  const slug = `${t.surface}-${t.category}`.toLowerCase()
  return (SURFACES as readonly string[]).includes(slug) ? (slug as SurfaceSlug) : null
}

export const getRankingItems = (
  surface: string,
  ctx: SeoBuildContext,
  limit: number
): RankingListItem[] => {
  const mapping = RANKING_SURFACE_DB[surface]
  if (!mapping || mapping === 'aggregate') {
    const representative = AGGREGATE_SURFACE_REPRESENTATIVE[surface]
    if (!representative) return []
    return sortRankingByKeys(representative.rankKey, representative.pointsKey, ctx, limit)
  }
  return sortRankingByKeys(mapping.rankKey, mapping.pointsKey, ctx, limit)
}

const sortRankingByKeys = (
  rankKey: keyof TeamSeasonRankingRow,
  pointsKey: keyof TeamSeasonRankingRow,
  ctx: SeoBuildContext,
  limit: number
): RankingListItem[] => {
  const items: RankingListItem[] = []
  for (const [teamId, ranking] of ctx.rankingsByTeamId.entries()) {
    const rank = ranking[rankKey]
    if (rank == null || typeof rank !== 'number') continue
    const team = ctx.teamById.get(teamId)
    if (!team) continue
    const points = Number(ranking[pointsKey] ?? 0)
    items.push({
      rank,
      team: team.name,
      slug: team.slug || team.id,
      points,
    })
  }
  return items
    .sort((a, b) => a.rank - b.rank || b.points - a.points || a.team.localeCompare(b.team, 'es'))
    .slice(0, limit)
}

const buildRankingTableBody = (title: string, items: RankingListItem[], siteUrl: string): string => {
  const lines = [`<h1>${escapeHtml(title)}</h1>`]
  if (items.length === 0) {
    lines.push('<p>Clasificación no disponible en este momento.</p>')
    return lines.join('\n')
  }
  lines.push('<table><thead><tr><th>Posición</th><th>Equipo</th><th>Puntos</th></tr></thead><tbody>')
  for (const item of items) {
    const teamPath = `/equipos/${item.slug}`
    lines.push(
      `<tr><td>${escapeHtml(String(item.rank))}</td><td><a href="${escapeHtmlAttr(`${siteUrl}${teamPath}`)}">${escapeHtml(item.team)}</a></td><td>${escapeHtml(String(item.points))}</td></tr>`
    )
  }
  lines.push('</tbody></table>')
  return lines.join('\n')
}

export const buildTeamStaticBody = (
  team: TeamRow,
  regionName: string | undefined,
  ranking: TeamSeasonRankingRow | undefined,
  siteUrl: string,
  extras: TeamStaticExtras = {}
): string => {
  const publicPath = getTeamPublicUrl(team)
  const place = team.location?.trim() || regionName || 'España'
  const regionLink =
    regionName && extras.regionPath
      ? `<a href="${escapeHtmlAttr(`${siteUrl}${extras.regionPath}`)}">${escapeHtml(regionName)}</a>`
      : regionName
        ? escapeHtml(regionName)
        : ''
  const lines = [
    buildBreadcrumbNav([{ name: 'Equipos', path: '/equipos' }, { name: team.name }], siteUrl),
    `<h1>${escapeHtml(team.name)}</h1>`,
    `<p>${escapeHtml(team.name)} es un equipo de Ultimate Frisbee en ${escapeHtml(place)}.${regionLink ? ` Región: ${regionLink}.` : ''}</p>`,
  ]

  const results = extras.results ?? []
  if (results.length > 0) {
    const years = results.map((r) => r.tournament.year)
    const best = results.reduce((a, b) => (b.position < a.position ? b : a))
    const first = Math.min(...years)
    const last = Math.max(...years)
    const span = first === last ? `en ${first}` : `entre ${first} y ${last}`
    lines.push(
      `<p>${escapeHtml(team.name)} ha disputado ${results.length} ${results.length === 1 ? 'campeonato' : 'campeonatos'} del ranking FEDV ${span}. Su mejor puesto es el ${escapeHtml(String(best.position))}.º en ${tournamentLink(best.tournament, siteUrl)}.</p>`
    )
  }

  if (ranking) {
    const rows = MODALITY_ROWS.map(({ label, rankKey, pointsKey }) => {
      const rank = ranking[rankKey as keyof TeamSeasonRankingRow]
      const points = ranking[pointsKey as keyof TeamSeasonRankingRow]
      if (rank == null) return ''
      return `<tr><td>${escapeHtml(label)}</td><td>#${escapeHtml(String(rank))}</td><td>${escapeHtml(String(points ?? 0))}</td></tr>`
    }).filter(Boolean)

    if (rows.length > 0) {
      lines.push(`<h2>Posiciones temporada ${escapeHtml(ranking.season)}</h2>`)
      lines.push(
        '<table><thead><tr><th>Modalidad</th><th>Posición</th><th>Puntos</th></tr></thead><tbody>',
        ...rows,
        '</tbody></table>'
      )
    }
  }

  if (results.length > 0) {
    lines.push('<h2>Resultados en campeonatos</h2>')
    lines.push('<table><thead><tr><th>Campeonato</th><th>Año</th><th>Puesto</th><th>Puntos</th></tr></thead><tbody>')
    for (const result of results) {
      lines.push(
        `<tr><td>${tournamentLink(result.tournament, siteUrl)}</td><td>${escapeHtml(String(result.tournament.year))}</td><td>${escapeHtml(String(result.position))}</td><td>${escapeHtml(String(result.points ?? 0))}</td></tr>`
      )
    }
    lines.push('</tbody></table>')
  }

  const others = (extras.regionTeams ?? []).filter((other) => other.id !== team.id)
  if (others.length > 0 && regionName) {
    lines.push(`<h2>Otros equipos de ${escapeHtml(regionName)}</h2><ul>`)
    for (const other of others) {
      lines.push(
        `<li><a href="${escapeHtmlAttr(`${siteUrl}${getTeamPublicUrl(other)}`)}">${escapeHtml(other.name)}</a></li>`
      )
    }
    lines.push('</ul>')
  }

  lines.push(`<p><a href="${escapeHtmlAttr(`${siteUrl}${publicPath}`)}">Ver ficha completa de ${escapeHtml(team.name)}</a></p>`)
  return lines.join('\n')
}

export const buildTournamentStaticBody = (
  tournament: TournamentRow,
  tournamentSeo: Parameters<typeof buildTournamentPageTitle>[0],
  positions: PositionRow[],
  siteUrl: string,
  extras: TournamentStaticExtras = {}
): string => {
  const title = buildTournamentPageTitle(tournamentSeo)
  const publicPath = getTournamentPublicUrl(tournament)
  const lines = [
    buildBreadcrumbNav([{ name: 'Campeonatos', path: '/campeonatos' }, { name: title }], siteUrl),
    `<h1>${escapeHtml(title)}</h1>`,
  ]

  const regionName = unwrap(tournament.region)?.name
  const meta: string[] = []
  if (regionName) {
    meta.push(
      extras.regionPath
        ? `Región: <a href="${escapeHtmlAttr(`${siteUrl}${extras.regionPath}`)}">${escapeHtml(regionName)}</a>`
        : `Región: ${escapeHtml(regionName)}`
    )
  }
  if (tournament.location?.trim()) meta.push(`Lugar: ${escapeHtml(tournament.location.trim())}`)
  if (tournament.startDate) meta.push(`Inicio: ${escapeHtml(tournament.startDate)}`)
  if (tournament.endDate) meta.push(`Fin: ${escapeHtml(tournament.endDate)}`)
  if (meta.length > 0) lines.push(`<p>${meta.join(' · ')}</p>`)

  if (positions.length > 0) {
    const winner = unwrap(positions[0].teams)
    lines.push(
      `<p>Participaron ${positions.length} equipos${winner ? `; ${escapeHtml(winner.name)} quedó en ${escapeHtml(String(positions[0].position))}.ª posición` : ''}. Los puntos de cada puesto cuentan para el ranking FEDV.</p>`
    )
    lines.push('<h2>Clasificación</h2>')
    lines.push('<table><thead><tr><th>Puesto</th><th>Equipo</th><th>Puntos</th></tr></thead><tbody>')
    for (const pos of positions) {
      const team = unwrap(pos.teams)
      const teamPath = team?.slug ? `/equipos/${team.slug}` : team?.id ? `/equipos/${team.id}` : null
      const teamCell = teamPath
        ? `<a href="${escapeHtmlAttr(`${siteUrl}${teamPath}`)}">${escapeHtml(team?.name ?? 'Equipo')}</a>`
        : escapeHtml(team?.name ?? 'Equipo')
      lines.push(
        `<tr><td>${escapeHtml(String(pos.position))}</td><td>${teamCell}</td><td>${escapeHtml(String(pos.points ?? 0))}</td></tr>`
      )
    }
    lines.push('</tbody></table>')
  }

  const rankingSlug = rankingSlugOf(tournament)
  if (rankingSlug) {
    const label = SURFACE_LABELS[rankingSlug] ?? rankingSlug
    lines.push(
      `<p>Consulta el <a href="${escapeHtmlAttr(`${siteUrl}/ranking/${rankingSlug}`)}">ranking de ${escapeHtml(label)}</a> con todos los equipos.</p>`
    )
  }

  const sameYear = (extras.sameYear ?? []).filter((other) => other.id !== tournament.id)
  if (sameYear.length > 0) {
    lines.push(`<h2>Otros campeonatos de ${escapeHtml(String(tournament.year))}</h2><ul>`)
    for (const other of sameYear) {
      lines.push(`<li>${tournamentLink(other, siteUrl)}</li>`)
    }
    lines.push('</ul>')
  }

  lines.push(`<p><a href="${escapeHtmlAttr(`${siteUrl}${publicPath}`)}">Ver campeonato completo</a></p>`)
  return lines.join('\n')
}

export const buildRegionStaticBody = (
  region: RegionRow,
  publicPath: string,
  teams: Array<RegionTeamRow & { points: number }>,
  siteUrl: string,
  extras: RegionStaticExtras = {}
): string => {
  const lines = [
    buildBreadcrumbNav([{ name: 'Regiones', path: '/regiones' }, { name: region.name }], siteUrl),
    `<h1>${escapeHtml(region.name)}</h1>`,
    `<p>Equipos, campeonatos y coeficiente regional de ${escapeHtml(region.name)} en el ranking de Ultimate Frisbee FEDV.</p>`,
  ]

  if (teams.length > 0) {
    lines.push('<h2>Equipos</h2><ul>')
    for (const team of teams) {
      const teamPath = getTeamPublicUrl(team)
      lines.push(
        `<li><a href="${escapeHtmlAttr(`${siteUrl}${teamPath}`)}">${escapeHtml(team.name)}</a>${team.points > 0 ? ` — ${escapeHtml(String(team.points))} pts` : ''}</li>`
      )
    }
    lines.push('</ul>')
  }

  const tournaments = extras.tournaments ?? []
  if (tournaments.length > 0) {
    lines.push(`<h2>Campeonatos de ${escapeHtml(region.name)}</h2><ul>`)
    for (const tournament of tournaments) {
      lines.push(`<li>${tournamentLink(tournament, siteUrl)}</li>`)
    }
    lines.push('</ul>')
  }

  lines.push(`<p><a href="${escapeHtmlAttr(`${siteUrl}${publicPath}`)}">Ver región completa</a></p>`)
  return lines.join('\n')
}

export const buildHomeStaticBody = (ctx: SeoBuildContext): string => {
  const season = ctx.latestSeason ? ` Temporada ${escapeHtml(ctx.latestSeason)}.` : ''
  const links = [
    `<a href="${escapeHtmlAttr(`${ctx.siteUrl}/ranking/general`)}">Ranking general</a>`,
    `<a href="${escapeHtmlAttr(`${ctx.siteUrl}/equipos`)}">Equipos</a>`,
    `<a href="${escapeHtmlAttr(`${ctx.siteUrl}/campeonatos`)}">Campeonatos</a>`,
  ].join(' · ')
  return [
    '<h1>Ranking FEDV — Ultimate Frisbee España</h1>',
    `<p>Ranking oficial de Ultimate Frisbee en España con ${escapeHtml(String(ctx.teamCount))} equipos y ${escapeHtml(String(ctx.tournamentCount))} campeonatos registrados.${season}</p>`,
    `<p>${links}</p>`,
  ].join('\n')
}

export const buildTeamsListStaticBody = (ctx: SeoBuildContext): string => {
  const sorted = [...ctx.teams].sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const lines = [
    '<h1>Equipos de Ultimate Frisbee en España</h1>',
    '<table><thead><tr><th>Equipo</th><th>Región</th></tr></thead><tbody>',
  ]
  for (const team of sorted) {
    const regionName = Array.isArray(team.region) ? team.region[0]?.name : team.region?.name
    const teamPath = getTeamPublicUrl(team)
    lines.push(
      `<tr><td><a href="${escapeHtmlAttr(`${ctx.siteUrl}${teamPath}`)}">${escapeHtml(team.name)}</a></td><td>${escapeHtml(regionName ?? '—')}</td></tr>`
    )
  }
  lines.push('</tbody></table>')
  return lines.join('\n')
}

export const buildRegionsListStaticBody = (ctx: SeoBuildContext): string => {
  const lines = ['<h1>Regiones del ranking FEDV</h1>', '<ul>']
  for (const region of [...ctx.regions].sort((a, b) => a.name.localeCompare(b.name, 'es'))) {
    const regionPath = getRegionPublicUrl(region, ctx.regionSlugById)
    lines.push(`<li><a href="${escapeHtmlAttr(`${ctx.siteUrl}${regionPath}`)}">${escapeHtml(region.name)}</a></li>`)
  }
  lines.push('</ul>')
  return lines.join('\n')
}

export const buildTournamentsListStaticBody = (ctx: SeoBuildContext): string => {
  const sorted = [...ctx.tournaments]
    .sort((a, b) => b.year - a.year || (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))

  const lines = [
    '<h1>Campeonatos de Ultimate Frisbee en España</h1>',
    '<table><thead><tr><th>Año</th><th>Campeonato</th><th>Tipo</th></tr></thead><tbody>',
  ]
  for (const tournament of sorted) {
    const region = Array.isArray(tournament.region) ? tournament.region[0] : tournament.region
    const seo = {
      type: tournament.type,
      year: tournament.year,
      surface: tournament.surface,
      category: tournament.category,
      region,
    }
    const title = buildTournamentPageTitle(seo)
    const publicPath = getTournamentPublicUrl(tournament)
    lines.push(
      `<tr><td>${escapeHtml(String(tournament.year))}</td><td><a href="${escapeHtmlAttr(`${ctx.siteUrl}${publicPath}`)}">${escapeHtml(title)}</a></td><td>${escapeHtml(tournament.type)}</td></tr>`
    )
  }
  lines.push('</tbody></table>')
  return lines.join('\n')
}

export const buildAboutStaticBody = (siteUrl: string): string => {
  const faqLines = ABOUT_FAQ_ITEMS.flatMap(({ question, answer }) => [
    `<dt>${escapeHtml(question)}</dt>`,
    `<dd>${escapeHtml(answer)}</dd>`,
  ])

  return [
    '<h1>Cómo funciona el ranking FEDV</h1>',
    '<p>El ranking oficial de Ultimate Frisbee en España suma puntos por puesto en campeonatos CE1, CE2 y regionales, con coeficiente regional y ponderación por temporada.</p>',
    `<p><a href="${escapeHtmlAttr(`${siteUrl}/como-funciona`)}">Ver explicación completa</a></p>`,
    '<h2>Preguntas frecuentes</h2>',
    '<dl>',
    ...faqLines,
    '</dl>',
  ].join('\n')
}

export const buildGlosarioStaticBody = (): string => {
  const lines = ['<h1>Glosario de Ultimate Frisbee</h1>', '<dl>']
  for (const { term, definition } of GLOSSARY_TERMS) {
    lines.push(`<dt>${escapeHtml(term)}</dt><dd>${escapeHtml(definition)}</dd>`)
  }
  lines.push('</dl>')
  return lines.join('\n')
}

export const buildRankingStaticBody = (surface: string, title: string, ctx: SeoBuildContext): string | undefined => {
  if (surface === 'resumen') {
    const links = SURFACES.filter((s) => s !== 'resumen')
      .map((s) => {
        const label = SURFACE_LABELS[s] ?? s
        return `<a href="${escapeHtmlAttr(`${ctx.siteUrl}/ranking/${s}`)}">${escapeHtml(label)}</a>`
      })
      .join(' · ')
    return [
      `<h1>${escapeHtml(title)}</h1>`,
      '<p>Resumen del ranking de Ultimate Frisbee en España: clasificación general, modalidades y evolución de equipos.</p>',
      `<p>${links}</p>`,
    ].join('\n')
  }

  const items = getRankingItems(surface, ctx, RANKING_PRERENDER_LIMIT)
  return buildRankingTableBody(title, items, ctx.siteUrl)
}

export const buildFaqItemsForStatic = () => ABOUT_FAQ_ITEMS

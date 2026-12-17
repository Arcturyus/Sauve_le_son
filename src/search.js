// Search only playable catalogue entries, including the expanded selections.
export function normalizeSearch(value) {
  return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr').trim()
}

const artistAliases = {joke:['ateyaba'], ateyaba:['joke']}

export function buildSearchIndex(catalogues) {
  const entries = []
  for (const [theme, formats] of Object.entries(catalogues)) {
    for (const [format, years] of Object.entries(formats)) {
      for (const [year, tracks] of Object.entries(years)) {
        tracks.forEach((track, position) => entries.push({
          theme, format, year:Number(year), track, expandedOnly:position >= 10,
          artistKey:normalizeSearch(track.artist), aliases:artistAliases[normalizeSearch(track.artist)] || [], titleKey:normalizeSearch(track.title),
        }))
      }
    }
  }
  return entries
}

export function searchCatalogue(index, query, currentTheme, currentFormat) {
  const term = normalizeSearch(query)
  if (!term) return []
  return index.filter(item => item.artistKey.includes(term) || item.aliases.some(alias => alias.includes(term)) || item.titleKey.includes(term))
    .sort((a,b) => Number(b.theme === currentTheme) - Number(a.theme === currentTheme) ||
      a.theme.localeCompare(b.theme, 'fr') ||
      Number(b.format === currentFormat) - Number(a.format === currentFormat) ||
      a.format.localeCompare(b.format, 'fr') || b.year - a.year ||
      a.track.artist.localeCompare(b.track.artist, 'fr') || a.track.title.localeCompare(b.track.title, 'fr'))
}

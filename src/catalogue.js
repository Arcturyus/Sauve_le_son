// Preserve the familiar ten choices and add available extended selections afterwards.
export function expandedCatalogue(base, extended = {}, additions = {}) {
  const result = {}
  for (const year of new Set([...Object.keys(base), ...Object.keys(extended), ...Object.keys(additions)])) {
    const seen = new Set(), seenNames = new Set()
    result[year] = []
    for (const item of [...(base[year] || []), ...(extended[year] || []), ...(additions[year] || [])]) {
      const cleanTitle = item.title.replace(/\s*[\[(](?:feat\.?|featuring|remaster|version|radio|single|edit|explicit)[^\])]*[\])]/gi,'')
      const name = `${item.artist}|${cleanTitle}`.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')
      if (seen.has(String(item.id)) || seenNames.has(name)) continue
      seen.add(String(item.id)); seenNames.add(name); result[year].push(item)
    }
  }
  return result
}

// Randomize the ten selected choices and the remainder independently.
export function mixCatalogue(catalogue, random = Math.random) {
  function shuffle(items) {
    const result = [...items]
    for (let i=result.length-1;i>0;i--) {
      const j = Math.floor(random()*(i+1))
      ;[result[i],result[j]] = [result[j],result[i]]
    }
    return result
  }
  return Object.fromEntries(Object.entries(catalogue).map(([year,items]) =>
    [year,[...shuffle(items.slice(0,10)),...shuffle(items.slice(10))]]))
}

export function availableFormat(theme, preferred) {
  return ['original', 'kpop'].includes(theme) ? 'songs' : preferred === 'albums' ? 'albums' : 'songs'
}

export function closestAvailableYear(current, years) {
  if (!years.length) return null
  if (!Number.isFinite(current)) return years[0]
  return years.reduce((best, candidate) =>
    Math.abs(candidate - current) < Math.abs(best - current) ||
    (Math.abs(candidate - current) === Math.abs(best - current) && candidate < best) ? candidate : best)
}

// One playable category for the 1960s; each record retains its original release date.
export function groupSixties(catalogue) {
  const result = {}, earlier = []
  for (const [year, items] of Object.entries(catalogue)) {
    if (Number(year) >= 1960 && Number(year) < 1970) earlier.push(...items)
    else result[year] = items
  }
  if (earlier.length) result['1960'] = expandedCatalogue({'1960':earlier})['1960']
  return result
}

export function yearLabel(year) { return Number(year) === 1960 ? 'Années 60' : String(year) }

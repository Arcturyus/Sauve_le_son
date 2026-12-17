export const firstYear = 1960
export const lastYear = 2026

export function loadChoices(raw, catalogue, legacy = {}) {
  try {
    const ids = JSON.parse(raw)
    const choices = {}
    for (const [storedYear,id] of Object.entries(ids)) {
      const year = Number(storedYear) >= 1960 && Number(storedYear) < 1970 && catalogue['1960'] ? '1960' : storedYear
      if (Number(year) >= firstYear && Number(year) <= lastYear && choices[year] == null &&
          (catalogue[year]?.some(track => track.id === id) || legacy[year]?.some(track => track.id === id))) choices[year] = id
    }
    return choices
  } catch {
    return {}
  }
}

export function remainingYear(current, choices, years = Array.from({length:lastYear-firstYear+1},(_,i)=>firstYear+i)) {
  for (let i=1; i<=years.length; i++) {
    const year = years[(years.indexOf(current)+i) % years.length]
    if (!choices[year]) return year
  }
  return null
}

export function shuffled(tracks) {
  const order = [...tracks]
  for (let i=order.length-1;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1))
    ;[order[i],order[j]] = [order[j],order[i]]
  }
  return order
}

// A winner stays for the next challenger, until only one track remains.
export function takeDuel(tracks, winner) {
  if (!tracks.slice(0, 2).some(t => t.id === winner)) throw new Error('Choix inconnu')
  return [tracks.find(t => t.id === winner), ...tracks.slice(2)]
}

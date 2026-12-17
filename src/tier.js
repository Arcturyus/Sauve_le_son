export const tierLevels = ['s', 'a', 'b', 'c', 'd']

export function loadTierChoices(raw, tracks) {
  try {
    const saved = JSON.parse(raw)
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {}
    const ids = new Set(tracks.map(track => String(track.id)))
    return Object.fromEntries(Object.entries(saved).filter(([id, tier]) => ids.has(id) && tierLevels.includes(tier)))
  } catch { return {} }
}

export function assignTier(choices, tracks, id, tier) {
  if (!tracks.some(track => String(track.id) === String(id)) || (tier && !tierLevels.includes(tier))) return choices
  const updated = {...choices}
  if (tier) updated[id] = tier
  else delete updated[id]
  return updated
}

export function loadTierOrder(raw, tracks, choices) {
  let saved = {}
  try { saved = JSON.parse(raw) || {} } catch { /* start in catalogue order */ }
  const byId = new Map(tracks.map(track => [String(track.id),track]))
  const order = Object.fromEntries(['',...tierLevels].map(tier => [tier,[]]))
  const used = new Set()
  for (const tier of Object.keys(order)) {
    for (const value of Array.isArray(saved[tier]) ? saved[tier] : []) {
      const id = String(value)
      if (byId.has(id) && !used.has(id) && (choices[id] || '') === tier) {
        order[tier].push(id); used.add(id)
      }
    }
  }
  for (const track of tracks) {
    const id = String(track.id), tier = choices[id] || ''
    if (!used.has(id) && order[tier]) { order[tier].push(id); used.add(id) }
  }
  return order
}

export function moveTierItem(choices, order, tracks, id, tier, beforeId = null) {
  id = String(id)
  if (!tracks.some(track => String(track.id) === id) || (tier && !tierLevels.includes(tier))) return {choices,order}
  const updatedChoices = assignTier(choices,tracks,id,tier)
  const updatedOrder = Object.fromEntries(Object.entries(order).map(([key,ids]) => [key,ids.filter(item => item !== id)]))
  const destination = updatedOrder[tier] || (updatedOrder[tier] = [])
  const position = beforeId == null ? -1 : destination.indexOf(String(beforeId))
  destination.splice(position < 0 ? destination.length : position,0,id)
  return {choices:updatedChoices,order:updatedOrder}
}

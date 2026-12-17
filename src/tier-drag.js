// Pointer-based dragging works for both mouse and touch, including while the page scrolls.
export function edgeScrollSpeed(y, height, footer = 0) {
  const edge = Math.min(120, height * .2)
  const bottom = height - Math.max(0, footer)
  if (y < edge) return -Math.min(24, Math.max(0, (edge - y) / edge) * 24)
  if (y > bottom - edge) return Math.min(24, Math.max(0, (y - (bottom - edge)) / edge) * 24)
  return 0
}

export function enableTierDragging(grid, moveTier) {
  let drag = null, frame = 0, suppressClickUntil = 0, keyboard = null
  const zones = () => [...grid.querySelectorAll('[data-tier-zone]')]
  const status = text => { const el = grid.querySelector('#tier-status'); if (el) el.textContent = text }
  const highlight = zone => {
    for (const row of zones()) row.classList.toggle('tier-target', row === zone)
  }
  const zoneAt = (x, y) => document.elementFromPoint(x,y)?.closest('[data-tier-zone]')
  function insertion(zone, x, y, id) {
    if (!zone) return {before:null, marker:null, after:false}
    const underPointer = document.elementFromPoint(x,y)?.closest('[data-tier-id]')
    if (underPointer?.dataset.tierId === id && underPointer.closest('[data-tier-zone]') === zone) {
      const next = underPointer.nextElementSibling?.closest('[data-tier-id]')
      return {before:next?.dataset.tierId || null, marker:null, after:false}
    }
    const cards = [...zone.querySelectorAll('[data-tier-id]')].filter(card => card.dataset.tierId !== id)
    if (!cards.length) return {before:null, marker:null, after:false}
    const distance = card => {
      const r = card.getBoundingClientRect()
      const dx = Math.max(r.left-x,0,x-r.right), dy = Math.max(r.top-y,0,y-r.bottom)
      return dx*dx + dy*dy
    }
    const marker = cards.reduce((best,card) => distance(card) < distance(best) ? card : best)
    const rect = marker.getBoundingClientRect()
    const after = y > rect.bottom || (y >= rect.top && x >= (rect.left+rect.right)/2)
    const index = cards.indexOf(marker)
    return {before: after ? cards[index+1]?.dataset.tierId || null : marker.dataset.tierId, marker, after}
  }
  function showInsertion(zone, x, y, id) {
    grid.querySelectorAll('.tier-before,.tier-after').forEach(el => el.classList.remove('tier-before','tier-after'))
    const result = insertion(zone,x,y,id)
    result.marker?.classList.add(result.after ? 'tier-after' : 'tier-before')
    return result.before
  }
  function updateDrag() {
    if (!drag?.active) return
    const footer = document.querySelector('.player')?.getBoundingClientRect()
    const footerHeight = footer && footer.top < innerHeight ? innerHeight - footer.top : 0
    const speed = edgeScrollSpeed(drag.y, innerHeight, footerHeight)
    if (speed) window.scrollBy(0,speed)
    const zone = zoneAt(drag.x,drag.y)
    highlight(zone)
    showInsertion(zone,drag.x,drag.y,drag.id)
    frame = requestAnimationFrame(updateDrag)
  }
  function finish(cancelled = false) {
    if (!drag) return
    cancelAnimationFrame(frame)
    const {card, id, active, x, y, ghost} = drag
    const zone = active && !cancelled ? zoneAt(x,y) : null
    const before = zone ? insertion(zone,x,y,id).before : null
    ghost?.remove()
    card.classList.remove('dragging')
    highlight(null)
    grid.querySelectorAll('.tier-before,.tier-after').forEach(el => el.classList.remove('tier-before','tier-after'))
    drag = null
    if (active) suppressClickUntil = Date.now() + 400
    if (zone) {
      const name = zone.getAttribute('aria-label')
      moveTier(id,zone.dataset.tierZone,before)
      status('Déposé dans ' + name)
    }
  }
  grid.addEventListener('pointerdown', e => {
    const card = e.target.closest('[data-tier-id]')
    if (!card || (e.pointerType === 'mouse' && e.button !== 0)) return
    drag = {id:card.dataset.tierId, card, pointer:e.pointerId, startX:e.clientX, startY:e.clientY, x:e.clientX, y:e.clientY, active:false}
  })
  window.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pointer) return
    drag.x = e.clientX; drag.y = e.clientY
    if (!drag.active && Math.hypot(drag.x-drag.startX, drag.y-drag.startY) > 7) {
      drag.active = true
      drag.card.classList.add('dragging')
      const ghost = drag.card.cloneNode(true)
      ghost.classList.remove('dragging')
      ghost.classList.add('tier-ghost')
      ghost.removeAttribute('tabindex')
      ghost.setAttribute('aria-hidden','true')
      document.body.append(ghost)
      drag.ghost = ghost
      try { grid.setPointerCapture(e.pointerId) } catch { /* Pointer may already be released. */ }
      frame = requestAnimationFrame(updateDrag)
    }
    if (drag.active) {
      e.preventDefault()
      drag.ghost.style.left = `${drag.x}px`
      drag.ghost.style.top = `${drag.y}px`
      const zone = zoneAt(drag.x,drag.y)
      highlight(zone)
      showInsertion(zone,drag.x,drag.y,drag.id)
    }
  }, {passive:false})
  window.addEventListener('pointerup', e => { if (drag?.pointer === e.pointerId) finish() })
  window.addEventListener('pointercancel', e => { if (drag?.pointer === e.pointerId) finish(true) })
  window.addEventListener('blur', () => finish(true))
  grid.addEventListener('dragstart', e => e.preventDefault())
  grid.addEventListener('click', e => {
    if (Date.now() < suppressClickUntil) { e.preventDefault(); e.stopPropagation() }
  }, true)
  grid.addEventListener('keydown', e => {
    const card = e.target.closest('[data-tier-id]')
    if (!card || e.target !== card) return
    if (!keyboard && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault(); e.stopPropagation()
      keyboard = {id:card.dataset.tierId, index:zones().indexOf(card.closest('[data-tier-zone]'))}
      card.classList.add('dragging')
      highlight(zones()[keyboard.index])
      status('Titre saisi. Flèches haut et bas pour la catégorie, gauche et droite pour l’ordre ; Entrée pour déposer.')
    } else if (keyboard && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' ','Escape'].includes(e.key)) {
      e.preventDefault(); e.stopPropagation()
      if (e.key === 'Escape') { keyboard = null; card.classList.remove('dragging'); highlight(null); status('Déplacement annulé.'); return }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const zone = zones()[keyboard.index]
        if (card.closest('[data-tier-zone]') !== zone) { status('Dépose d’abord dans cette catégorie.'); return }
        const cards = [...zone.querySelectorAll('[data-tier-id]')]
        const index = cards.indexOf(card)
        if (e.key === 'ArrowLeft' && index > 0) moveTier(keyboard.id,zone.dataset.tierZone,cards[index-1].dataset.tierId)
        else if (e.key === 'ArrowRight' && index < cards.length-1) moveTier(keyboard.id,zone.dataset.tierZone,cards[index+2]?.dataset.tierId || null)
        const moved = grid.querySelector(`[data-tier-id="${keyboard.id}"]`)
        moved?.focus({preventScroll:true}); moved?.classList.add('dragging')
        highlight(zones()[keyboard.index]); status('Position modifiée.')
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        keyboard.index = Math.max(0,Math.min(zones().length - 1,keyboard.index + (e.key === 'ArrowUp' ? -1 : 1)))
        const zone = zones()[keyboard.index]
        highlight(zone); zone.scrollIntoView({block:'nearest'}); status('Destination : ' + zone.getAttribute('aria-label'))
      } else {
        const zone = zones()[keyboard.index], id = keyboard.id, name = zone.getAttribute('aria-label')
        keyboard = null; highlight(null)
        if (card.closest('[data-tier-zone]') !== zone) moveTier(id,zone.dataset.tierZone)
        else card.classList.remove('dragging')
        grid.querySelector(`[data-tier-id="${id}"]`)?.focus({preventScroll:true})
        status('Déposé dans ' + name)
      }
    }
  })
}

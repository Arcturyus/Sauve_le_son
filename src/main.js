import './style.css'
const datasets = import.meta.glob(['../data/*.json', '!../data/revue_*.json', '!../data/rap_candidates.json'], {eager:true, import:'default'})
import { firstYear, lastYear, loadChoices, remainingYear, shuffled, takeDuel } from './game.js'
import { createPlayer } from './player.js'
import { icon } from './icons.js'
import { ribbons } from './illustration.js'
import { fullView, bindVideo } from './video.js'
import { loadTierChoices, loadTierOrder, moveTierItem } from './tier.js'
import { enableTierDragging } from './tier-drag.js'
import { expandedCatalogue, mixCatalogue, availableFormat, closestAvailableYear, groupSixties, yearLabel } from './catalogue.js'
import { buildSearchIndex, searchCatalogue } from './search.js'

const $ = selector => document.querySelector(selector)
const grid = $('#grid')
const modal = $('#modal')
const body = $('#modalBody')
const storage = {
  read(key) { try { return localStorage.getItem('son:'+key) } catch { return null } },
  write(key, value) { try { localStorage.setItem('son:'+key, value) } catch { notify('Stockage indisponible sur cet appareil.') } },
}
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
let theme = storage.read('theme')
if (!['fr_pop','fr_rap','world_pop','world_rap','kpop'].includes(theme)) theme = 'fr_pop'
let preferredFormat = storage.read('format') === 'albums' ? 'albums' : 'songs'
let format = availableFormat(theme,preferredFormat)
let size = storage.read('size') === '50' ? '50' : '10'
let mode = storage.read('mode') === 'tier' ? 'tier' : 'classic'
const tiers = [['s','Classique'],['a','Bon'],['b','Sympathique'],['c','Mid'],['d','Mauvais']]
const tierKey = () => `tier:${theme}:${format}:${size}:${year}`
let tierChoices = {}
let tierOrder = {}
const catalogueFor = (selectedTheme, selectedFormat) => {
  const base = datasets[`../data/${selectedTheme}.json`]?.[selectedFormat] || {}
  const extended = datasets[`../data/${selectedTheme}_50.json`]?.[selectedFormat] || {}
  const additions = datasets['../data/extra.json']?.[selectedTheme]?.[selectedFormat] || {}
  const older = datasets['../data/anciens.json']?.[selectedTheme]?.[selectedFormat] || {}
  // Group first so new 1960s songs do not displace the previously selected ten.
  const previous = groupSixties(expandedCatalogue(base,extended,additions))
  return expandedCatalogue(previous,{},groupSixties(older))
}
const getAllData = () => mixCatalogue(catalogueFor(theme,format))
const getData = all => size === '50' ? all : Object.fromEntries(Object.entries(all).map(([year,items]) => [year,items.slice(0,10)]))
const getLegacy = () => {
  const legacy = groupSixties(datasets['../data/legacy.json']?.[theme + (size === '50' ? '_50' : '')]?.[format] || {})
  // Earlier yearly favourites can fall outside the grouped short selection.
  if (allCatalogue?.['1960']) legacy['1960'] = [...(legacy['1960'] || []), ...allCatalogue['1960']]
  return legacy
}
let allCatalogue = getAllData()
let catalogue = getData(allCatalogue)
let available = Object.keys(catalogue).filter(y => catalogue[y]?.length >= 1).map(Number).sort((a,b)=>a-b)
let yearCount = available.length
const storageKey = () => `choix:${theme}:${format}${size === '50' ? ':50' : ''}`
const yearKey = () => `annee:${theme}:${format}${size === '50' ? ':50' : ''}`
let choices = loadChoices(storage.read(storageKey()),catalogue,getLegacy())
const initial = Number(new URLSearchParams(location.search).get('annee')) || Number(storage.read('annee-courante')) || Number(storage.read(yearKey())) || Number(storage.read('annee'))
let year = closestAvailableYear(initial >= 1960 && initial < 1970 ? 1960 : initial || 1970, available) ?? firstYear
let duel = null
let tracks
let dismissTimer
let undo
const selected = () => Object.entries(choices).map(([y,id]) => (catalogue[y]?.find(t => t.id === id) || getLegacy()[y]?.find(t => t.id === id)))

document.querySelectorAll('[data-icon]').forEach(i => {i.outerHTML=icon(i.dataset.icon)})
$('.ribbons').innerHTML = ribbons()

function notify(message, action) {
  const box = $('#message')
  clearTimeout(dismissTimer)
  box.innerHTML = esc(message) + (action ? `<button data-action="${action}">${action === 'undo' ? 'Annuler' : 'Titre entier'}</button>` : '')
  box.classList.add('visible')
  dismissTimer = setTimeout(clearMessage,4600)
}

function clearMessage() {
  clearTimeout(dismissTimer)
  $('#message').classList.remove('visible')
  $('#message').replaceChildren()
  undo = null
}

function showTrack(current, playing, symbol) {
  if (current && format === 'albums') $('#playingArtist').textContent = current.artist + ' · Extrait' + (current.previewTitle ? ' : ' + current.previewTitle : ' de l’album')
  for (const card of document.querySelectorAll('[data-action="track"],[data-action="savedTrack"]')) {
    const active = Number(card.dataset.id) === current.id && playing
    card.classList.toggle('is-playing',active)
    card.setAttribute('aria-pressed',active)
    card.querySelector('.play-icon').innerHTML = icon(active ? symbol : 'play',18)
  }
}
const player = createPlayer(showTrack, notify)

function renderYear(next, duelOrder = null) {
  if (!catalogue[next]?.length) return
  closeModal()
  clearMessage()
  year = next
  duel = mode === 'tier' ? null : duelOrder
  tracks = duel ? duel.slice(0,2) : catalogue[year]
  storage.write(yearKey(),year)
  storage.write('annee-courante',year)
  if (location.protocol !== "file:" && location.search.includes('annee=')) history.replaceState(null,'', '?annee='+year)
  $('#year').textContent = yearLabel(year)
  $('#year').dataset.year = yearLabel(year)
  updateSizeLabel()
  $('[data-action="previousYear"]').disabled = year === available[0]
  $('[data-action="nextYear"]').disabled = year === available.at(-1)
  $('[data-action="duel"]').setAttribute('aria-pressed',Boolean(duel))
  $('[data-action="duel"]').disabled = catalogue[year].length < 2
  $('#prompt').innerHTML = mode === 'tier'
    ? `Classe les ${catalogue[year].length} ${format === 'albums' ? 'albums' : 'titres'} dans ta tier list.`
    : duel
    ? `<strong>Duel ${catalogue[year].length + 1 - duel.length} sur ${catalogue[year].length - 1}</strong><span> · </span> Quel ${format === 'albums' ? 'album' : 'titre'} gardes-tu ?`
    : `${catalogue[year].length} ${format === 'albums' ? 'albums' : 'titres'}, <strong>un seul à sauver !</strong>`
  grid.classList.toggle('duels',Boolean(duel))
  grid.classList.toggle('tier-mode',mode === 'tier')
  grid.setAttribute('aria-label','Titres de '+yearLabel(year))
  if (mode === 'tier') {
    tierChoices = loadTierChoices(storage.read(tierKey()),tracks)
    tierOrder = loadTierOrder(storage.read(tierKey()+':order'),tracks,tierChoices)
    renderTiers()
  } else grid.innerHTML = tracks.map((track,index) => cardHTML(track) + (duel && index===0 ? '<b class="versus">VS</b>' : '')).join('')
  if (duel) grid.insertAdjacentHTML('beforeend','<button class="leave-duel" data-action="duel">'+icon('back',17)+' Revoir tous les choix</button>')
  player.load(tracks[0],tracks)
  $('#playingArtist').textContent = tracks[0].artist + (format === 'albums' ? ' · Extrait' + (tracks[0].previewTitle ? ' : ' + tracks[0].previewTitle : ' de l’album') : '')
  window.scrollTo({top:0,behavior:'instant'})
}

function updateSizeLabel() {
  const count = allCatalogue[year]?.length || 0
  $('#size option[value="50"]').textContent = `10 choix et plus (${count})`
}

function renderTiers() {
  const tile = track => {
    const label = esc(track.title + ' — ' + track.artist)
    return `<article class="tier-card" data-tier-id="${track.id}" tabindex="0" aria-label="Déplacer ${label}. Espace pour saisir, flèches pour choisir, Entrée pour déposer.">
      <button class="tier-cover" data-action="track" data-id="${track.id}" aria-label="Écouter ${label}" title="Écouter ${label}"><img src="${esc(track.cover)}" alt="" loading="lazy" draggable="false"><span class="play-icon"></span></button>
      <button class="tier-title" data-action="detail" data-id="${track.id}" title="${label}"><strong>${esc(track.title)}</strong><small>${esc(track.artist)}</small></button>
    </article>`
  }
  const row = (key, name) => {
    const byId = new Map(tracks.map(t => [String(t.id),t]))
    const list = (tierOrder[key] || []).map(id => byId.get(id)).filter(Boolean)
    return `<section class="tier-row tier-${key || 'pool'}" data-tier-zone="${key}" aria-label="${name}"><div class="tier-label">${key ? `<b>${key.toUpperCase()}</b>` : ''}<span>${name}</span><small>${list.length}</small></div><div class="tier-items">${list.map(tile).join('') || '<span class="tier-empty">Dépose ici</span>'}</div></section>`
  }
  grid.innerHTML = `<div class="tier-board"><p class="tier-hint">Glisse les pochettes pour les classer. Ton classement est enregistré sur cet appareil.</p><span class="sr-only" aria-live="polite" id="tier-status"></span>${tiers.map(([key,name])=>row(key,name)).join('')}${row('','À classer')}</div>`
  if (player.track) player.refresh()
}

function moveTier(id, tier, beforeId = null) {
  const result = moveTierItem(tierChoices,tierOrder,tracks,id,tier,beforeId)
  tierChoices = result.choices
  tierOrder = result.order
  storage.write(tierKey(), JSON.stringify(tierChoices))
  storage.write(tierKey()+':order', JSON.stringify(tierOrder))
  renderTiers()
}

function cardHTML(track) {
  const saved = choices[year] === track.id && !duel
  const label = esc(track.title + ' — ' + track.artist)
  return `<article class="card ${saved ? 'saved' : ''}">
    <button class="cover" data-action="track" data-id="${track.id}" aria-label="Écouter ${label}" title="Écouter ${label}">
      <img src="${esc(track.cover)}" alt="" width="400" height="400" loading="lazy" draggable="false">
      <span class="play-icon"></span>
    </button>
    <div class="card-info">
      <button class="track-meta" data-action="detail" data-id="${track.id}" title="${label} · Titre entier">
        <strong>${esc(track.title)}</strong><small>${esc(track.artist)}</small>
      </button>
      <button data-action="save" class="heart-btn round" data-id="${track.id}" aria-pressed="${saved}"
        aria-label="${saved ? 'Retirer' : 'Sauver'} ${label}" title="${saved ? 'Retirer de mes choix' : 'Sauver ce titre'}">
        ${icon('heart',21)}
      </button>
    </div>
  </article>`
}

function updateChoices() {
  const count = Object.keys(choices).length
  $('#choices b').textContent = count
  $('#choices').setAttribute('aria-label', 'Mes choix, '+count+' sur '+yearCount)
  $('#choices').title = 'Mes choix pour ce thème et ce format'
  storage.write(storageKey(), JSON.stringify(choices))
}

function choose(id) {
  const track = tracks.find(t => t.id === id)
  if (!track) return
  const old = choices[year], at = year
  if (duel && duel.length > 2) {
    renderYear(year,takeDuel(duel,id))
    return
  }
  const remove = !duel && id === old
  if (remove) delete choices[year]
  else choices[year] = id
  updateChoices()
  const next = remainingYear(year,choices,available)
  const keepDuelling = duel && !remove && next
  renderYear(remove ? year : next ?? year, keepDuelling ? shuffled(catalogue[next]) : null)
  if (!next && !remove) { openChoices(); return }
  undo = () => {
    if (old) choices[at] = old
    else delete choices[at]
    updateChoices()
    renderYear(at)
  }
  notify((remove ? 'Titre retiré' : at + ' · ' + track.title + ' sauvegardé'), 'undo')
}

function closeModal() {
  if (modal.open) modal.close()
  body.replaceChildren()
}
function openModal(title, html, page) {
  clearMessage()
  $('#modalHeading').textContent = title
  body.innerHTML = html
  modal.className = page
  if (!modal.open) modal.showModal()
  body.scrollTop = 0
}

const searchThemeLabels = {
  fr_pop:'Pop française', fr_rap:'Rap français', world_pop:'Pop mondiale',
  world_rap:'Rap mondial', kpop:'K-pop et pop asiatique',
}
let searchIndex, searchMatches = [], searchGroups = [], searchLimits = new Map()
function openSearch() {
  if (!searchIndex) {
    const catalogues = Object.fromEntries(Object.keys(searchThemeLabels).map(name => [name, {
      songs:catalogueFor(name,'songs'), ...(name === 'kpop' ? {} : {albums:catalogueFor(name,'albums')})
    }]))
    searchIndex = buildSearchIndex(catalogues)
  }
  openModal('Rechercher', `<label class="search-label" for="searchInput">Artiste ou titre</label>
    <div class="search-field">${icon('search',20)}<input id="searchInput" type="search" autocomplete="off" placeholder="Ex. : PNL, Bella, Beyoncé…"></div>
    <p class="search-hint">Recherche dans tous les thèmes, chansons et albums.</p>
    <p class="search-status" id="searchStatus" role="status" aria-live="polite">Saisis un artiste ou un titre pour commencer.</p>
    <div id="searchResults" class="search-results"></div>`, 'search-modal')
  const input = $('#searchInput')
  input.addEventListener('input', () => {
    searchLimits = new Map()
    searchMatches = searchCatalogue(searchIndex,input.value,theme,format)
    renderSearchResults(input.value)
  })
  input.focus()
}

function renderSearchResults(query) {
  const root = $('#searchResults'), status = $('#searchStatus')
  if (!root || !status) return
  if (!query.trim()) {
    status.textContent = 'Saisis un artiste ou un titre pour commencer.'
    root.replaceChildren()
    return
  }
  status.textContent = searchMatches.length ? `${searchMatches.length} résultat${searchMatches.length === 1 ? '' : 's'} dans les thèmes disponibles.` : 'Aucun résultat pour cette recherche.'
  const groups = new Map()
  searchMatches.forEach((match,index) => {
    const key = match.theme + ':' + match.format
    if (!groups.has(key)) groups.set(key,{key,theme:match.theme,format:match.format,items:[]})
    groups.get(key).items.push({match,index})
  })
  searchGroups = [...groups.values()]
  root.innerHTML = searchGroups.map((group,groupIndex) => {
    const limit = searchLimits.get(group.key) || 40
    const title = searchThemeLabels[group.theme] + ' · ' + (group.format === 'albums' ? 'Albums' : 'Chansons')
    const rows = group.items.slice(0,limit).map(({match,index}) => {
      const t = match.track
      const recordedYear = String(t.releaseDate || '').slice(0,4)
      const label = match.year === 1960 && /^196[0-9]$/.test(recordedYear) ? recordedYear + ' · Années 60' : yearLabel(match.year)
      return `<button class="search-result" data-action="searchResult" data-id="${index}" aria-label="Ouvrir ${esc(t.title)} de ${esc(t.artist)}, ${esc(label)}, ${esc(title)}">
        <img src="${esc(t.cover)}" width="48" height="48" loading="lazy" alt="">
        <span class="search-result-text"><strong>${esc(t.title)}</strong><small>${esc(t.artist)}</small></span>
        <span class="search-result-year">${esc(label)}</span>${icon('right',18)}</button>`
    }).join('')
    const more = group.items.length > limit ? `<button class="search-more" data-action="searchMore" data-id="${groupIndex}">Afficher les ${group.items.length-limit} autres résultats</button>` : ''
    return `<section class="search-group"><h3>${esc(title)} <span>${group.items.length}</span></h3>${rows}${more}</section>`
  }).join('')
}

function showMoreSearch(groupIndex) {
  const group = searchGroups[groupIndex]
  if (!group) return
  searchLimits.set(group.key,group.items.length)
  renderSearchResults($('#searchInput').value)
}

function openSearchResult(index) {
  const match = searchMatches[index]
  if (!match) return
  preferredFormat = match.format
  storage.write('format',preferredFormat)
  $('#theme').value = match.theme
  $('#format').value = match.format
  if (size === '10' && match.expandedOnly) $('#size').value = '50'
  changeCatalogue()
  renderYear(match.year)
  requestAnimationFrame(() => {
    const card = grid.querySelector(`[data-tier-id="${match.track.id}"]`) || grid.querySelector(`[data-action="track"][data-id="${match.track.id}"]`)?.closest('.card')
    if (!card) return
    card.classList.add('search-found')
    card.scrollIntoView({block:'center',behavior:'smooth'})
    setTimeout(() => card.classList.remove('search-found'),4000)
  })
}

function openYears() {
  const years = available.map(y =>
    `<button data-action="year" data-year="${y}" aria-current="${Number(y) === year}" class="${choices[y] ? 'done' : ''}" aria-label="${yearLabel(y)}${choices[y] ? ', titre choisi' : ''}">${yearLabel(y)}${choices[y] ? icon('check',11) : ''}</button>`
  ).join('')
  openModal('Choisir une année',`
    <div class="years">${years}</div>
    <button data-action="shuffle" class="pill primary">${icon('shuffle',18)} Année au hasard</button>`, 'year-modal')
  $('.years [aria-current="true"]')?.scrollIntoView({block:'nearest'})
}

function openHelp() {
  openModal('Comment jouer ?',`
    <ol class="rules">
      <li>${icon('play')}<div><b>Écoute les extraits</b><p>Clique sur une pochette pour écouter ou mettre en pause. Les extraits s’enchaînent. Utilise le lecteur pour revenir en arrière ou passer au suivant.</p></div></li>
      <li>${icon('headphones')}<div><b>Envie d’en entendre plus ?</b><p>Clique sur le nom d’un titre ou sur « Titre entier » pour ouvrir son lecteur vidéo. La disponibilité dépend de la plateforme et de ton pays.</p></div></li>
      <li>${icon('heart')}<div><b>Sauve un titre par année</b><p>Le cœur enregistre ton favori et passe à la prochaine année libre. Tu peux modifier ton choix en revenant sur l’année. Tes choix restent sur ce navigateur.</p></div></li>
      <li>${icon('swords')}<div><b>Hésitation ? Essaie le mode duel</b><p>Choisis entre deux titres. Le gagnant affronte le suivant. Le dernier titre en lice est sauvé.</p></div></li>
    </ol>
    <p class="fineprint">Choisis un thème et un format pour découvrir les sélections. « 10 choix et plus » ajoute les titres disponibles pour chaque année : leur nombre varie selon le catalogue. Tes choix y sont enregistrés séparément. Certaines années comportent moins de dix choix. En mode album, l’extrait provient d’un morceau de l’album. Pochettes et extraits fournis par Apple Music. Certains titres contiennent des paroles explicites.</p>
    <button class="pill primary" data-action="close">J’ai compris ${icon('check',18)}</button>`,'help-modal')
}

function openChoices() {
  const entries = Object.entries(choices)
  const complete = entries.length === yearCount
  let content = `<p class="score">${entries.length} année${entries.length === 1 ? '' : 's'} sur ${yearCount}</p>
    <progress max="${yearCount}" value="${entries.length}"></progress>`
  if (!entries.length) {
    content += `<div class="empty">${icon('heart',42)}<h3>Ta sélection commence ici</h3><p>Touche le cœur d’un titre pour le retrouver ici.</p>
      <button class="pill primary" data-action="close">Choisir mon premier titre ${icon('arrow',18)}</button></div>`
  } else {
    content += `<div class="playlist-actions"><button class="pill primary" data-action="playlist">${icon('play',16)} Écouter mes choix</button>
      <button class="pill secondary" data-action="export">${icon('download',16)} Exporter</button></div>
      <div class="selection">` + selected().map((t,i) => {
        const y = entries[i][0]
        return `<div class="picked">
          <button data-action="year" data-year="${y}" title="Rejouer ${yearLabel(y)}">${yearLabel(y)}</button>
          <button data-action="savedTrack" data-id="${t.id}" aria-label="Écouter ${esc(t.title)}">
            <img src="${esc(t.cover)}" width="46" height="46" loading="lazy" alt=""><span class="play-icon"></span>
            <span class="track-meta"><strong>${esc(t.title)}</strong><small>${esc(t.artist)}</small></span>
          </button>
          <button data-action="remove" data-year="${y}" aria-label="Retirer ${esc(t.title)}">${icon('trash',18)}</button>
        </div>`
      }).join('') + '</div>'
  }
  openModal(complete ? `Tes ${yearCount} choix sont sauvés !` : 'Mes choix',content,'choice-modal')
  player.refresh()
}

function exportChoices() {
  const years = Object.keys(choices)
  const rows = selected().map((t,i) => yearLabel(years[i])+' · '+t.artist+' — '+t.title+'\n'+t.link)
  const file = new Blob(['Sauve le Son — Mes choix\n\n'+rows.join('\n\n')], {type:'text/plain;charset=utf-8'})
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = 'sauve-le-son.txt'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href),1000)
}

function openFull(t = player.track) {
  player.pause()
  if (t !== player.track) player.load(t,tracks)
  openModal(format === 'albums' ? 'Écouter l’album' : 'Titre entier',(format === 'albums' ? '<p class="album-note">Extrait ' + (t.previewTitle ? 'du titre « ' + esc(t.previewTitle) + ' »' : 'd’un titre de cet album') + '.</p>' : '') + fullView(t,esc),'video-modal')
  bindVideo(t,storage,file => {
    closeModal()
    player.load(t, player.queue, file)
    player.play()
    notify('Lecture locale · '+file.name)
  })
}

function goTo(y) {
  if (catalogue[y]) renderYear(y,duel ? shuffled(catalogue[y]) : null)
}
const actions = {
  search:openSearch, searchResult:openSearchResult, searchMore:showMoreSearch, years:() => available.length ? openYears() : null, help:openHelp, choices:openChoices, close:closeModal, export:exportChoices,
  previousYear:() => goTo(available[available.indexOf(year)-1]), nextYear:() => goTo(available[available.indexOf(year)+1]),
  year:(_,y) => renderYear(y),
  shuffle:() => goTo(available[(available.indexOf(year)+1+Math.floor(Math.random()*Math.max(1,yearCount-1)))%yearCount]),
  duel:() => {
    if (mode === 'tier') { mode = 'classic'; $('#mode').value = mode; storage.write('mode',mode) }
    if (catalogue[year]?.length >= 2) renderYear(year,duel ? null : shuffled(catalogue[year]))
  },
  save:choose, undo:() => undo?.(),
  track:id => player.toggle(tracks.find(t=>t.id===id),tracks),
  detail:id => openFull(tracks.find(t=>t.id===id)), full:() => openFull(),
  play:() => player.toggle(), prev:() => player.step(-1), next:() => player.step(1),
  mute:player.mute,
  playlist:() => {
    const list = selected()
    closeModal()
    player.load(list[0],list)
    player.play()
  },
  savedTrack:id => {
    const list = selected()
    player.toggle(list.find(t=>t.id===id),list)
  },
  remove:(_,y) => {
    delete choices[y]
    updateChoices()
    renderYear(year,duel)
    openChoices()
  }
}

document.addEventListener('click',e => {
  const target = e.target.closest('button[data-action]')
  if (!target || target.disabled) return
  const { action,id,year } = target.dataset
  actions[action](Number(id),Number(year))
})
document.addEventListener('keydown',e => {
  if (!available.length || modal.open || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input,textarea,select')) return
  if (e.code==='Space' && !e.target.matches('button:focus-visible')) {
    e.preventDefault()
    if (!e.repeat) player.toggle()
  }
  if (e.key==='ArrowRight') player.step(1)
  if (e.key==='ArrowLeft') player.step(-1)
})
modal.addEventListener('click', e => {
  if (e.target !== modal) return
  const r = modal.getBoundingClientRect()
  if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) closeModal()
})
modal.addEventListener('cancel', closeModal)
document.addEventListener('error',e=>{
  if (e.target instanceof HTMLImageElement && !e.target.src.endsWith('/vinyle.svg')) e.target.src=import.meta.env.BASE_URL+'vinyle.svg'
},true)
function changeCatalogue(event) {
  const previousYear = year
  const wasDuel = Boolean(duel)
  if (event?.target?.id === 'format') {
    preferredFormat = $('#format').value
    storage.write('format',preferredFormat)
  }
  theme = $('#theme').value
  format = availableFormat(theme,preferredFormat)
  $('#format').value = format
  $('#format').disabled = theme === 'kpop'
  $('#format').title = $('#format').disabled ? 'Ce thème ne propose que des chansons.' : ''
  size = $('#size').value
  $('#size').value = size
  $('#size').disabled = false
  storage.write('theme',theme)
  storage.write('size',size)
  allCatalogue = getAllData()
  catalogue = getData(allCatalogue)
  available = Object.keys(catalogue).filter(y => catalogue[y]?.length >= 1).map(Number).sort((a,b)=>a-b)
  yearCount = available.length
  choices = loadChoices(storage.read(storageKey()),catalogue,getLegacy())
  updateChoices()
  if (!available.length) {
    player.pause()
    $('.player').hidden = true
    closeModal()
    grid.classList.remove('duels')
    grid.innerHTML = '<p class="empty-catalogue">Cette sélection est en préparation.</p>'
    $('#prompt').textContent = 'Aucune année disponible pour le moment.'
    $('#year').textContent = '—'
    $('#size option[value="50"]').textContent = '10 choix et plus (0)'
    $('[data-action="previousYear"]').disabled = true
    $('[data-action="nextYear"]').disabled = true
    $('[data-action="duel"]').disabled = true
    return
  }
  $('.player').hidden = false
  $('[data-action="duel"]').disabled = false
  const next = closestAvailableYear(previousYear,available)
  renderYear(next,wasDuel && catalogue[next].length >= 2 ? shuffled(catalogue[next]) : null)
  if (next !== previousYear) notify(`Année ${previousYear} indisponible : affichage de ${next}.`)
  else if (format !== preferredFormat) notify('Ce thème propose uniquement des chansons ; ton choix d’albums sera conservé.')
}
$('#theme').value = theme
$('#format').value = format
$('#format').disabled = theme === 'kpop'
$('#format').title = $('#format').disabled ? 'Ce thème ne propose que des chansons.' : ''
$('#size').value = size
$('#size').disabled = false
$('#theme').addEventListener('change',changeCatalogue)
$('#format').addEventListener('change',changeCatalogue)
$('#size').addEventListener('change',changeCatalogue)
$('#mode').value = mode
$('#mode').addEventListener('change', e => {
  mode = e.target.value === 'tier' ? 'tier' : 'classic'
  storage.write('mode',mode)
  if (available.length) renderYear(year)
})
enableTierDragging(grid, moveTier)
updateChoices()
if (available.length) renderYear(year)
else changeCatalogue()

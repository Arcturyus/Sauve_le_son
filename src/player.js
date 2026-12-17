import { icon } from './icons.js'
const $ = selector => document.querySelector(selector)
const audio = $('#audio')
const seek = $('#seek')
const volume = $('#volume')
const time = sec => isFinite(sec) ? Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0') : '–:––'

function paint(input) {
  input.style.setProperty('--progress', (input.value / input.max * 100) + '%')
}

function showTime() {
  seek.max = audio.duration || 90
  seek.value = audio.currentTime
  seek.disabled = !Number.isFinite(audio.duration)
  $('#elapsed').textContent = time(audio.currentTime)
  $('#duration').textContent = time(audio.duration)
  seek.setAttribute('aria-valuetext', time(audio.currentTime))
  paint(seek)
}

function showVolume() {
  const level = audio.muted ? 0 : audio.volume
  volume.value = level
  $('#mute').innerHTML = icon(level === 0 ? 'mute' : level < .45 ? 'low' : 'sound', 22)
  $('#mute').setAttribute('aria-label',level === 0 ? 'Activer le son' : 'Couper le son')
  paint(volume)
}

export function createPlayer(onChange, notify) {
  let track, queue = [], loading = false
  let tempFile = null
  let generation = 0

  function update() {
    const playing = !audio.paused && !audio.ended
    const symbol = loading && playing ? 'loading' : playing ? 'pause' : 'play'
    $('#play').innerHTML = icon(symbol,23)
    $('#play').setAttribute('aria-label', playing ? 'Pause' : tempFile ? 'Lire le fichier' : 'Lire l’extrait')
    onChange(track, playing, symbol)
  }

  function load(item, list, localFile = null) {
    generation++
    audio.pause()
    if (tempFile) URL.revokeObjectURL(tempFile)
    tempFile = localFile ? URL.createObjectURL(localFile) : null
    track = item
    queue = list
    loading = false
    $('#mini').src = item.cover
    $('#playingTitle').textContent = item.title
    $('#playingArtist').textContent = item.artist
    $('#now').title = item.title + ' — ' + item.artist + (tempFile ? ' (fichier local)' : ' · Détails et titre entier')
    audio.src = tempFile || item.preview
    audio.load()
    showTime()
    update()
  }

  async function play() {
    const request = generation
    try {
      if (audio.error) audio.load()
      loading = true
      await audio.play()
    } catch (e) {
      if (e.name === 'AbortError' || generation !== request) return
      loading = false
      update()
      notify(e.name === 'NotAllowedError' ? 'Appuie sur lecture pour écouter.' :
        tempFile ? 'Ce fichier ne peut pas être lu.' : 'Extrait indisponible. Essaie le lecteur du titre entier.', 'full')
    }
  }

  function toggle(item = track, list = queue) {
    if (track.id !== item.id) load(item, list)
    else queue = list
    if (audio.paused) play()
    else audio.pause()
  }

  function step(delta) {
    const index = queue.findIndex(t => t.id === track.id)
    load(queue[(index + delta + queue.length) % queue.length],queue)
    play()
  }

  audio.addEventListener('ended', () => {
    if (track !== queue.at(-1)) step(1)
    else { audio.currentTime = 0; update() }
  })
  for (const event of ['timeupdate','durationchange','loadedmetadata']) audio.addEventListener(event,showTime)
  for (const event of ['play','pause','waiting','playing','error']) {
    audio.addEventListener(event, () => {
      loading = event === 'waiting' || (event === 'play' && audio.readyState < 3)
      update()
    })
  }
  audio.addEventListener('volumechange', showVolume)
  seek.oninput = () => { audio.currentTime = Number(seek.value); showTime() }
  audio.volume = Number(volume.value)
  volume.oninput = () => { audio.volume = Number(volume.value); audio.muted = false; showVolume() }
  showVolume()

  return {
    load, toggle, step, play, pause: () => audio.pause(), refresh:update,
    get track() { return track },
    get queue() { return queue },
    get playing() { return !audio.paused },
    mute() {
      if (!audio.volume) { audio.volume = .75; audio.muted = false }
      else audio.muted = !audio.muted
    }
  }
}

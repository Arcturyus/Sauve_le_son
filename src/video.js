import { icon } from './icons.js'

// Only embed IDs from an allow-listed YouTube link, never a user-supplied iframe.
export function youtubeId(input) {
  try {
    const url = new URL(input)
    const domain = url.hostname.replace(/^(www|m|music)\./,'')
    const parts = url.pathname.split('/')
    const id = domain === 'youtu.be' ? parts[1] :
      ['youtube.com','youtube-nocookie.com'].includes(domain)
        ? (['shorts','embed','live'].includes(parts[1]) ? parts[2] : url.searchParams.get('v'))
        : null
    if (/^https?:$/.test(url.protocol) && /^[a-zA-Z0-9_-]{11}$/.test(id)) return id
  } catch { /* An incomplete URL will be reported by the form. */ }
}

export function fullView(t,esc) {
  const search = encodeURIComponent(t.artist+' '+t.title)
  return `<div class="detail">
    <img alt="" src="${esc(t.cover)}" width="62" height="62">
    <div><h3>${esc(t.title)}</h3><span>${esc(t.artist)}</span></div>
  </div>
  <div id="video"></div>
  <div class="video-links">
    <a class="pill primary" target="_blank" rel="noopener" id="music-link" href="https://music.youtube.com/search?q=${search}">YouTube Music ${icon('link',16)}</a>
    <a class="pill secondary" target="_blank" rel="noopener" href="https://open.spotify.com/search/${search}">Spotify ${icon('link',16)}</a>
  </div>
  <details class="other-source">
    <summary>Utiliser un autre lien YouTube</summary>
    <form><input type="url" aria-label="Lien YouTube" placeholder="https://youtu.be/…" required><button class="pill primary">Lire</button></form>
    <small>Ce lien sera mémorisé sur ton appareil.</small>
  </details>
  <div class="local"><label>${icon('file',16)} Lire mon fichier audio<input type="file" accept="audio/*" aria-label="Lire mon fichier audio"></label>
  <a href="${esc(t.link)}" target="_blank" rel="noopener">Extrait Apple Music ${icon('link',14)}</a></div>`
}

export function bindVideo(t,storage,openFile) {
  const box = document.querySelector('#video')
  const form = document.querySelector('.other-source form')
  const input = form.querySelector('input')
  const key = 'youtube:'+t.id
  function mount(provider) {
    const custom = storage.read(key)
    const yt = /^[\w-]{11}$/.test(custom) ? custom : t.youtube
    const link = document.querySelector('#music-link')
    link.href = yt ? 'https://music.youtube.com/watch?v='+yt :
      'https://music.youtube.com/search?q='+encodeURIComponent(t.artist+' '+t.title)
    const useYT = yt && provider !== "daily" && (location.protocol !== "file:" || !t.daily || custom || provider === "youtube")
    const url = useYT ? 'https://www.youtube-nocookie.com/embed/'+yt+'?rel=0&playsinline=1' :
      t.daily ? 'https://geo.dailymotion.com/player.html?video='+t.daily : null
    box.replaceChildren()
    const info = document.createElement('p')
    if (url) {
      const frame = document.createElement('iframe')
      frame.title = (useYT ? 'YouTube' : 'Dailymotion')+' · '+t.title
      frame.src = url
      frame.referrerPolicy = 'strict-origin-when-cross-origin'
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
      frame.allowFullscreen = true
      box.append(frame)
      info.textContent = useYT ? 'YouTube' : 'Dailymotion'+(t.live ? ' · Version live' : '')
      if (!useYT) {
        const direct = document.createElement('a')
        direct.href = 'https://www.dailymotion.com/video/'+t.daily
        direct.target = '_blank'
        direct.rel = 'noopener'
        direct.textContent = 'Ouvrir la vidéo ↗'
        info.append(direct)
      }
      if (yt && t.daily) {
        const change = document.createElement('button')
        change.textContent = useYT ? 'Essayer Dailymotion' : 'Essayer YouTube'
        change.onclick = () => mount(useYT ? 'daily' : 'youtube')
        info.append(change)
      }
    } else {
      info.textContent = 'Pas de vidéo intégrée pour ce morceau. Recherche-le sur YouTube Music ou Spotify, ou ajoute un lien YouTube ci-dessous.'
      form.closest('details').open = true
    }
    if (custom) {
      const clear = document.createElement('button')
      clear.textContent = 'Oublier mon lien'
      clear.onclick = () => { storage.write(key,''); mount() }
      info.append(clear)
    }
    box.append(info)
  }
  input.oninput = () => input.setCustomValidity('')
  form.onsubmit = e => {
    e.preventDefault()
    const id = youtubeId(input.value.trim())
    if (!id) {
      input.setCustomValidity('Indique le lien YouTube d’une vidéo ou d’un morceau.')
      input.reportValidity()
      return
    }
    storage.write(key, id)
    input.value = ''
    form.closest('details').open = false
    mount()
  }
  document.querySelector('.local input').onchange = e => {
    const file = e.target.files[0]
    if (file) openFile(file)
  }
  mount()
}

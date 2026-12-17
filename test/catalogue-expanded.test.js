import {test} from 'node:test'
import assert from 'node:assert/strict'
import {expandedCatalogue, mixCatalogue, availableFormat, closestAvailableYear} from '../src/catalogue.js'
import extra from '../data/extra.json' with {type:'json'}
import fr from '../data/fr_rap.json' with {type:'json'}
import frLong from '../data/fr_rap_50.json' with {type:'json'}
import world from '../data/world_rap.json' with {type:'json'}
import worldLong from '../data/world_rap_50.json' with {type:'json'}
import review from '../data/revue_rap.json' with {type:'json'}

test('la sélection étendue conserve les choix initiaux et ne limite pas à cinquante', () => {
  const entry = id => ({id, artist:'Artiste', title:`Titre ${id}`})
  const base = {'2000':Array.from({length:10},(_,i)=>entry(i))}
  const ext = {'2000':Array.from({length:55},(_,i)=>entry(i))}
  const result = expandedCatalogue(base,ext,{'1990':[entry(60)]})
  assert.equal(result['2000'].length,55)
  assert.deepEqual(result['2000'].slice(0,10),base['2000'])
  assert.equal(result['1990'][0].id,60)
})

test('mélange séparément les dix titres choisis et les autres', () => {
  const entries = Array.from({length:24},(_,i) => ({id:i,artist:`Artiste ${i % 4}`,title:`Titre ${i}`}))
  const input = {'2025':entries}
  const mixed = mixCatalogue(input,() => 0)
  const another = mixCatalogue(input,() => .99)
  assert.notDeepEqual(another['2025'],mixed['2025'])
  assert.deepEqual(new Set(mixed['2025'].slice(0,10).map(t => t.id)),new Set(entries.slice(0,10).map(t => t.id)))
  assert.deepEqual(new Set(mixed['2025'].map(t => t.id)),new Set(entries.map(t => t.id)))
  assert.deepEqual(entries.map(t=>t.id),Array.from({length:24},(_,i)=>i))
})

test('évite une répétition lorsque le même titre existe sur une autre édition', () => {
  const base = {'2000':[{id:1,artist:'Un artiste',title:'Un titre'}]}
  const ext = {'2000':[{id:2,artist:'Un artiste',title:'Un titre (Remastered)'}]}
  assert.equal(expandedCatalogue(base,ext)['2000'].length,1)
})

test('les ajouts rap conservent les dix choix, les listes longues et leurs années', () => {
  for (const [theme,base,long] of [['fr_rap',fr,frLong],['world_rap',world,worldLong]]) {
    const all = expandedCatalogue(base.songs,long.songs,extra[theme].songs)
    for (const [year, tracks] of Object.entries(extra[theme].songs)) {
      for (const track of tracks) {
        assert.ok(track.preview && track.link && track.cover)
        assert.equal(track.releaseDate.slice(0,4), year)
      }
    }
    for (const year of Object.keys(base.songs)) {
      assert.deepEqual(all[year].slice(0,base.songs[year].length),base.songs[year])
    }
  }
  assert.ok(expandedCatalogue(world.songs,worldLong.songs,extra.world_rap.songs)['2019'].some(t => t.artist === 'Pop Smoke' && t.title === 'Dior'))
})

test('garde l’année choisie et utilise la plus proche seulement si nécessaire', () => {
  assert.equal(closestAvailableYear(2018,[2010,2018,2023]),2018)
  assert.equal(closestAvailableYear(2018,[2010,2023]),2023)
  assert.equal(closestAvailableYear(2015,[2010,2020]),2010)
  assert.equal(closestAvailableYear(2015,[]),null)
})

test('les thèmes sans albums utilisent les chansons sans perdre la préférence albums', () => {
  assert.equal(availableFormat('kpop','albums'),'songs')
  assert.equal(availableFormat('original','albums'),'songs')
  assert.equal(availableFormat('fr_rap','albums'),'albums')
  assert.equal(availableFormat('world_pop','songs'),'songs')
})

test('Rodeo et les morceaux de clash figurent dans les bonnes sélections', () => {
  assert.ok(world.albums['2015'].some(track => track.title === 'Rodeo' && track.artist === 'Travis Scott'))
  assert.ok(worldLong.albums['2015'].some(track => track.title === '56 Nights'))
  const all = expandedCatalogue(world.songs,worldLong.songs,extra.world_rap.songs)
  for (const [year, title] of [['1996',"Hit 'Em Up"],['2015','90210'],['2018','Killshot'],['2024','euphoria'],['2024','Family Matters'],['2024','Push Ups']]) {
    assert.ok(all[year].some(track => track.title.toLowerCase().includes(title.toLowerCase())), `${year} ${title}`)
  }
  const frAll = expandedCatalogue(fr.songs,frLong.songs,extra.fr_rap.songs)
  assert.ok(frAll['2013'].some(track => track.title === 'A.C. Milan'))
  assert.ok(frAll['2013'].some(track => track.title === 'T.L.T'))
})

test('les ajouts figurent dans la bonne année et possèdent un extrait', () => {
  const cases = [
    ['fr_rap','songs','2016','Vue','13 Block'],
    ['fr_rap','songs','2016','Arrêt du cœur','Kalash Criminel'],
    ['fr_rap','songs','2018','Donquixote Doflamingo','Freeze Corleone'],
    ['fr_rap','albums','2015','H-24','Hamza'],
    ['fr_rap','albums','2026','DU PAIN ET DES JEUX','Alpha Wann'],
    ['fr_rap','albums','2026','EXTASIAAAAA','Ino Casablanca'],
    ['fr_pop','songs','2024','Ma Meilleure Ennemie','Stromae'],
    ['fr_pop','songs','2024','KONGOLESE SOUS BBL','Theodora'],
  ]
  for (const [theme, format, year, title, artist] of cases) {
    const item = (extra[theme]?.[format]?.[year] || []).find(t => t.title.includes(title) && t.artist.includes(artist))
    assert.ok(item?.preview && item?.link && item.releaseDate.startsWith(year), `${year} ${artist} ${title}`)
  }
})

test('la sélection tient compte des derniers choix de Vald, So La Lune et Huntrill', () => {
  const all = expandedCatalogue(fr.songs,frLong.songs,extra.fr_rap.songs)
  const has = (year,artist,title) => all[year].some(t => t.artist.includes(artist) && t.title.toLowerCase() === title.toLowerCase())
  assert.ok(has('2018','Vald','Non stop') && has('2018','Vald','Rechute'))
  assert.ok(!has('2018','Vald','YAX3') && !has('2018','Vald','Vlad'))
  assert.ok(has('2022','Vald','Pandémie') && all['2022'].some(t => t.artist === 'Vald' && t.title.startsWith('Peon')))
  for (const title of ['Anunnaki','La faux le fer','Maudit (feat. Hamza)']) assert.ok(!has('2022','Vald',title))
  for (const title of ['Blauwburgval','Magnificat','Retomber amoureux']) assert.ok(!has('2025','Vald',title))
  for (const title of ['DIEU MERCI','GAUCHE DROITE','Dimension parallèle']) assert.ok(has('2025','Vald',title))
  assert.ok(has('2021','So La Lune','Tsukithèse') && has('2022','So La Lune','Fin heureuse'))
  assert.ok(has('2025','Huntrill','4x4 NOIR') && has('2025','Huntrill','TROIS SOLEILS'))
  assert.ok(fr.songs['2017'].some(t => t.artist === 'Booba' && t.title === 'Petite fille'))
  assert.ok(extra.fr_rap.albums['2025'].some(t => t.title === 'LE BRUIT DE LA MACHINE À BILLETS'))
})

test('révision : priorités, années et variété', () => {
  const frAll = expandedCatalogue(fr.songs,frLong.songs,extra.fr_rap.songs)
  const worldAll = expandedCatalogue(world.songs,worldLong.songs,extra.world_rap.songs)
  assert.ok(fr.songs['2022'].some(t => t.title.startsWith('Peon')))
  assert.ok(fr.songs['2015'].some(t => t.title.toLowerCase() === '92i veyron'))
  assert.ok(fr.songs['2013'].some(t => t.artist === 'GIMS' && t.title === 'Bella'))
  assert.ok(!frAll['2014'].some(t => t.title.startsWith('Validée')))
  assert.ok(frAll['2015'].some(t => t.title.startsWith('Validée') && t.releaseDate.startsWith('2015')))
  const orelsan = frAll['2009'].filter(t => t.artist === 'Orelsan').map(t => t.title.toLowerCase())
  assert.equal(orelsan.length,2)
  assert.ok(orelsan.includes('jimmy punchline') && orelsan.some(t => t.includes('peur de l')))
  const nqnt2 = frAll['2015'].filter(t => t.artist === 'Vald' && t.link.includes('/6820405017'))
  assert.ok(nqnt2.length <= 3)
  assert.ok(world.songs['1995'].some(t => t.title.startsWith('Shook Ones')))
  assert.ok(worldAll['2003'].some(t => t.title === 'Through The Wire'))
  assert.ok(review.themes.fr_rap.songs['2015'].some(t => t.title.toLowerCase() === '92i veyron' && t.reason))
})

test('en 2008 deux titres de Tha Carter III restent dans les dix, Got Money en élargi', () => {
  const short = world.songs['2008']
  assert.ok(short.some(t => t.artist === 'Lil Wayne' && t.title === 'A Milli'))
  assert.ok(short.some(t => t.artist === 'Lil Wayne' && t.title.startsWith('Lollipop')))
  assert.ok(!short.some(t => t.title.startsWith('Got Money')))
  assert.ok(short.some(t => t.artist === 'Kanye West' && t.title === 'Heartless'))
  assert.ok(expandedCatalogue(world.songs,worldLong.songs,extra.world_rap.songs)['2008'].some(t => t.title.startsWith('Got Money')))
})

test('la pop élargie utilise les premières sorties et garde les anciens choix', async () => {
  const {default: original} = await import('../src/tracks.json', {with:{type:'json'}})
  const {default: popFr} = await import('../data/fr_pop.json', {with:{type:'json'}})
  const {default: popWorld} = await import('../data/world_pop.json', {with:{type:'json'}})
  const {default: legacy} = await import('../data/legacy.json', {with:{type:'json'}})
  const {loadChoices} = await import('../src/game.js')
  const frAll = expandedCatalogue(popFr.songs,{},extra.fr_pop.songs)
  const worldAll = expandedCatalogue(popWorld.songs,{},extra.world_pop.songs)
  const origAll = expandedCatalogue(original,{},extra.original.songs)
  const has = (all,year,artist,title) => all[year]?.some(t=>t.artist.includes(artist) && t.title.toLowerCase().includes(title.toLowerCase()))
  for (const [year,artist,title] of [['1965','France Gall','Poupée de cire'],['1974','Michel Delpech','Le Chasseur'],['1977','Francis Cabrel','Les murs de poussière'],['1982','Jean-Jacques Goldman','Au bout de mes rêves'],['1985','Francis Cabrel','Encore et encore'],['1994','Francis Cabrel','La corrida'],['1995','Céline Dion','Regarde-moi'],['2000','Alizée','Lolita']]) {
    assert.ok(has(frAll,year,artist,title),`${year} ${artist} ${title}`)
  }
  for (const [year,artist,title] of [['1963','The Beatles','She Loves You'],['1976','ABBA','Dancing Queen'],['1980','Blondie','Call Me'],['1982','Michael Jackson','Beat It'],['2000','Coldplay','Yellow']]) {
    assert.ok(has(worldAll,year,artist,title),`${year} ${artist} ${title}`)
  }
  assert.ok(!has(origAll,'1975','Michel Delpech','Le Chasseur'))
  assert.ok(!has(origAll,'1983','Jean-Jacques Goldman','Au bout de mes rêves'))
  const early=frAll['1965'][0].id
  assert.equal(loadChoices(JSON.stringify({1965:early}),frAll)['1965'],early)
  const previous=legacy.original.songs['1975'].find(t=>t.title==='Le Chasseur').id
  assert.equal(loadChoices(JSON.stringify({1975:previous}),origAll,legacy.original.songs)['1975'],previous)
})

test('regroupe les années 1960 sans perdre les dates ni les anciens favoris', async () => {
  const {groupSixties,yearLabel} = await import('../src/catalogue.js')
  const {loadChoices} = await import('../src/game.js')
  const a = {id:123,artist:'Beatles',title:'1963',releaseDate:'1963-08-23'}
  const b = {id:456,artist:'France Gall',title:'1965',releaseDate:'1965-03-20'}
  const grouped = groupSixties({'1963':[a],'1965':[b],'1970':[{id:789,artist:'A',title:'B'}]})
  assert.deepEqual(grouped['1960'],[a,b])
  assert.equal(grouped['1960'][0].releaseDate,'1963-08-23')
  assert.equal(yearLabel(1960),'Années 60')
  assert.equal(yearLabel(1970),'1970')
  assert.deepEqual(loadChoices(JSON.stringify({1965:456}),grouped),{'1960':456})
})

test('la sélection originale apporte des classiques en pop française aux premières dates', async () => {
  const {default: pop} = await import('../data/fr_pop.json', {with:{type:'json'}})
  const all=expandedCatalogue(pop.songs,{},extra.fr_pop.songs)
  for (const [year,title] of [['1971','Pour un flirt'],['1977','Alexandrie Alexandra'],['1980','Argent trop cher'],['1986','Voyage voyage'],['1987','Là-bas'],['2018','Djadja']]) {
    assert.ok(all[year].some(t => t.title === title), `${title} ${year}`)
  }
  assert.ok(!all['1978'].some(t => t.title === 'Alexandrie Alexandra'))
  assert.ok(!all['1981'].some(t => t.title === 'Argent trop cher'))
})

test('les classiques anciens enrichissent le catalogue sans changer les dix choix', async () => {
  const {groupSixties} = await import('../src/catalogue.js')
  const {default: additions} = await import('../data/anciens.json', {with:{type:'json'}})
  const {default: popFr} = await import('../data/fr_pop.json', {with:{type:'json'}})
  const {default: popWorld} = await import('../data/world_pop.json', {with:{type:'json'}})
  const {default: notes} = await import('../data/revue_anciens.json', {with:{type:'json'}})
  for (const [theme,base] of [['fr_pop',popFr],['world_pop',popWorld]]) for (const format of ['songs','albums']) {
    const previous = groupSixties(expandedCatalogue(base[format],{},extra[theme][format]))
    const all = expandedCatalogue(previous,{},groupSixties(additions[theme][format]))
    for (const year of Object.keys(previous)) assert.deepEqual(all[year].slice(0,Math.min(10,previous[year].length)),previous[year].slice(0,10),`${theme} ${format} ${year}`)
  }
  assert.ok(additions.fr_pop.songs['1962'].some(t=>t.title.includes('Garçons')))
  assert.ok(additions.world_pop.songs['1967'].some(t=>t.title==='Respect'))
  assert.ok(additions.fr_pop.songs['1975'].some(t=>t.title.includes('chanteur')))
  assert.ok(additions.world_rap.songs['1987'].some(t=>t.title==='Criminal Minded'))
  assert.ok(notes.themes.fr_pop.songs['1975'].some(t=>t.reason))
  for (const [theme, formats] of Object.entries(additions)) for (const [format, years] of Object.entries(formats)) for (const [year, tracks] of Object.entries(years)) for (const track of tracks) {
    assert.ok(track.preview && track.cover && track.link,`${theme} ${format} ${year} ${track.title}`)
    assert.ok(track.releaseDate.startsWith(year),`${theme} ${format} ${year} ${track.title}`)
  }
})

test('Ateyaba et Joke désignent le même artiste, distinct de Jok’air', () => {
  const allSongs = expandedCatalogue(fr.songs,frLong.songs,extra.fr_rap.songs)
  const allAlbums = expandedCatalogue(fr.albums,frLong.albums,extra.fr_rap.albums)
  for (const [year, title] of [['2012','MTP Anthem'],['2012','Triumph'],['2013','Tokyo Narita'],['2013','Harajuku'],['2014',"Majeur En L'Air"],['2014','Venus'],['2019','Job']]) {
    assert.ok(allSongs[year].some(t => t.title === title && ['Joke','Ateyaba'].includes(t.artist) && t.preview), `${year} ${title}`)
  }
  assert.ok(allAlbums['2014'].some(t => t.title === 'Ateyaba' && t.artist === 'Joke' && t.preview))
  assert.ok(allAlbums['2013'].some(t => t.title === 'Tokyo' && t.artist === 'Joke' && t.preview))
})

test('la K-pop élargie conserve les dix choix et distingue les premières parutions', async () => {
  const {default: kpop} = await import('../data/kpop.json', {with:{type:'json'}})
  const {default: review} = await import('../data/revue_kpop.json', {with:{type:'json'}})
  const all=expandedCatalogue(kpop.songs,{},extra.kpop.songs)
  for (const [year,base] of Object.entries(kpop.songs)) assert.deepEqual(all[year].slice(0,10),base.slice(0,10))
  for (const [year,artist,title] of [['2010','IU','Good Day'],['2011','IU','YOU&I'],['2017','BTS','Spring Day'],['2019','Red Velvet','Psycho'],['2022','NewJeans','Ditto'],['2023','NewJeans','Super Shy'],['2024','Creepy Nuts','Bling-Bang-Bang-Born']]) {
    assert.ok(all[year].some(t=>t.artist===artist && t.title.includes(title) && t.releaseDate.startsWith(year) && t.preview),`${year} ${artist} ${title}`)
    assert.ok(review.themes.kpop.songs[year].some(t=>t.artist===artist && t.reason),`${year} ${artist} notes`)
  }
  assert.ok(!all['2023'].some(t=>t.artist==='NewJeans' && t.title==='Ditto'))
})

test('les projets et les morceaux repris d’Ateyaba respectent leurs dates', () => {
  const songs=expandedCatalogue(fr.songs,frLong.songs,extra.fr_rap.songs)
  const albums=expandedCatalogue(fr.albums,frLong.albums,extra.fr_rap.albums)
  for(const [year,title] of [['2020','Space Pack'],['2021','Infinigga'],['2023','La vie en Violet'],['2024','ECSTATIC']]) {
    assert.ok(albums[year].some(t=>t.artist==='Ateyaba' && t.title.includes(title) && t.preview),`${year} ${title}`)
  }
  for(const [year,title] of [['2017','Vision'],['2017','Playa Part. II'],['2020','LGBIRI'],['2023','Shenron'],['2023','Cookies']]) {
    assert.ok(songs[year].some(t=>t.artist==='Ateyaba' && t.title===title && t.preview),`${year} ${title}`)
  }
  assert.ok(!songs['2021'].some(t=>t.artist==='Ateyaba' && t.title.startsWith('Playa Part. II')))
})

import test from 'node:test'
import assert from 'node:assert/strict'
import fr from '../data/fr_rap.json' with {type:'json'}
import fr50 from '../data/fr_rap_50.json' with {type:'json'}
import world from '../data/world_rap.json' with {type:'json'}
import world50 from '../data/world_rap_50.json' with {type:'json'}
import pop from '../data/fr_pop.json' with {type:'json'}
import legacy from '../data/legacy.json' with {type:'json'}
import extra from '../data/extra.json' with {type:'json'}
import {loadChoices} from '../src/game.js'

const has = (data, format, year, artist, title) => data[format][year].some(x => x.artist.toLowerCase().includes(artist.toLowerCase()) && x.title.toLowerCase().includes(title.toLowerCase()))

test('les rééditions suivent la première sortie et les titres prioritaires sont présents', () => {
  for (const title of ['Qui peut le nier', 'La loi du point final']) {
    assert.ok(has(fr,'songs',1998,'Oxmo Puccino',title))
    assert.ok(!has(fr,'songs',2018,'Oxmo Puccino',title))
    assert.ok(!has(fr50,'songs',2018,'Oxmo Puccino',title))
  }
  for (const data of [fr,fr50]) {
    assert.ok(has(data,'songs',2018,'PNL','ammoniaque'))
    assert.ok(has(data,'albums',2018,'SCH','JVLIVS'))
    assert.ok(has(data,'albums',2018,'Freeze Corleone','Projet Blue Beam'))
    assert.ok(has(data,'albums',2016,'Damso','Batterie faible'))
    assert.ok(has(data,'albums',2015,'SCH','A7'))
    assert.ok(has(data,'albums',2020,'Freeze Corleone','LMF'))
    assert.ok(has(data,'albums',2020,'Laylow','TRINITY'))
  }
  assert.ok(!has(fr50,'albums',2017,'Damso','Batterie faible'))
  assert.ok(!has(fr50,'albums',2015,'Black M','Les yeux plus gros'))
  assert.ok(!has(fr50,'albums',2015,'Soprano','Cosmopolitanie'))
  assert.ok(has(pop,'albums',2014,'Christine and the Queens','Chaleur Humaine'))
  assert.ok(!has(pop,'albums',2015,'Christine and the Queens','Chaleur Humaine'))
})

test('les parcours rap français excluent les erreurs de nationalité repérées', () => {
  for (const [year,artist] of [[2015,'Post Malone'],[2015,'Drake'],[2016,'Drake'],[2016,'Rae Sremmurd'],[2019,'Roddy Ricch']]) {
    assert.ok(!fr50.songs[year].some(x => x.artist===artist))
    assert.ok(!fr50.albums[year].some(x => x.artist===artist))
  }
})

test('les classiques et les artistes britanniques figurent dans les deux parcours mondiaux', () => {
  for (const data of [world,world50]) {
    for (const [year,artist,title] of [[2006,'Clipse','Hell Hath No Fury'],[2006,'Lupe Fiasco','Food & Liquor'],[2016,'Skepta','Konnichiwa'],[2018,'KIDS SEE GHOSTS','KIDS SEE GHOSTS'],[2019,'Little Simz','GREY Area'],[2020,'Run The Jewels','RTJ4'],[2020,'Freddie Gibbs','Alfredo']]) assert.ok(has(data,'albums',year,artist,title),`${year}: ${title}`)
  }
  assert.ok(!has(world50,'albums',2019,'Drake','So Far Gone'))
  assert.ok(!has(world50,'albums',2013,'Kendrick Lamar','good kid'))
})

test('les choix du mode dix restent disponibles dans le mode étendu', () => {
  for (const [short,extended,first,theme] of [[fr,fr50,2010,'fr_rap'],[world,world50,2000,'world_rap']]) {
    for (const format of ['songs','albums']) for (let year=first;year<=2026;year++) {
      const ids=new Set([...extended[format][year],...(extra[theme]?.[format]?.[year] || [])].map(x => x.id))
      for (const entry of short[format][year]) assert.ok(ids.has(entry.id), `${format} ${year}: ${entry.title}`)
    }
  }
})

test('les anciens favoris des deux tailles restent récupérables', () => {
  const id=legacy.fr_rap_50.songs['2018'].find(x => x.artist==='Oxmo Puccino').id
  assert.deepEqual(loadChoices(JSON.stringify({2018:id}),fr50.songs,legacy.fr_rap_50.songs),{2018:id})
  const original=legacy.fr_rap.songs['2018'].find(x => x.artist==='Oxmo Puccino').id
  assert.deepEqual(loadChoices(JSON.stringify({2018:original}),fr.songs,legacy.fr_rap.songs),{2018:original})
})

test('les rééditions récentes ne créent pas un deuxième album dans une autre année', () => {
  assert.ok(has(world50,'albums',2020,'Lil Durk','The Voice'))
  assert.ok(!has(world50,'albums',2021,'Lil Durk','The Voice (Deluxe)'))
  assert.ok(has(world50,'albums',2021,'Baby Keem','The Melodic Blue'))
  assert.ok(!has(world50,'albums',2022,'Baby Keem','The Melodic Blue'))
  assert.ok(has(world50,'albums',2024,'BigXthaPlug','TAKE CARE'))
  assert.ok(!has(world50,'albums',2025,'BigXthaPlug','TAKE CARE'))
  assert.ok(has(world50,'albums',2025,'BIA','BIANCA'))
  assert.ok(!has(world50,'albums',2026,'BIA','BIANCA'))
  assert.ok(has(fr50,'albums',2022,'Freeze Corleone','RIYAD SADIO'))
  assert.ok(!has(fr50,'albums',2022,'Youssoupha','NEPTUNE TERMINUS'))
  assert.ok(has(world50,'albums',2020,'Lil Uzi Vert','Eternal Atake'))
  assert.ok(!world50.albums[2020].some(x => x.title.includes('LUV vs. The World 2')))
})

test('les ajouts des années sous-remplies sont dans leur année d’origine', () => {
  for (const [year,artist,title] of [[2000,'Black Rob','Life Story'],[2000,'dead prez',"Let's Get Free"],[2002,'The Streets','Original Pirate Material'],[2003,'Dizzee Rascal','Boy in da Corner'],[2007,'M.I.A.','Kala'],[2011,'A$AP Rocky','LIVE.LOVE.A$AP'],[2021,'Kanye West','Donda'],[2022,'JID','The Forever Story']]) {
    assert.ok(has(world50,'albums',year,artist,title),`${year}: ${title}`)
  }
})

test('la sortie d’origine prime aussi entre thèmes et dans les années récentes', () => {
  assert.ok(has(fr,'albums',2004,'Kool Shen','Dernier Round'))
  assert.ok(!has(fr50,'albums',2025,'Kool Shen','Dernier Round'))
  for (const data of [fr,fr50]) {
    assert.ok(has(data,'albums',2025,'Damso','BĒYĀH'))
    assert.ok(has(data,'songs',2025,'Damso','Pa Pa Paw'))
  }
  assert.ok(has(world50,'albums',2020,'Lil Uzi Vert','Eternal Atake'))
  assert.ok(has(world50,'albums',2021,'Polo G','Hall of Fame'))
  assert.ok(!world50.albums[2021].some(x => x.title==='Hall of Fame 2.0'))
  assert.ok(!world50.albums[2022].some(x => x.title==='DS4EVER'))
  assert.ok(!world50.albums[2024].some(x => x.title==='SPEAK NOW OR...'))
})

test('les classiques repérés disposent de raisons et restent dans les deux formats', () => {
  for (const data of [fr,fr50]) {
    const zoo=data.songs[2013].find(x => x.artist==='Kaaris' && x.title==='Zoo')
    const freeze=data.songs[2020].find(x => x.artist==='Freeze Corleone' && x.title==='Freeze Raël')
    assert.ok(zoo.reasons.includes('Classique reconnu'))
    assert.ok(zoo.reasons.includes('Influent'))
    assert.ok(freeze.reasons.includes('Classique reconnu'))
  }
  assert.ok(fr.songs[2016].some(x => x.artist==='PNL' && x.title==='Naha'))
})

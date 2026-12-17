import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSearchIndex,searchCatalogue} from '../src/search.js'

const entry = (id,artist,title) => ({id,artist,title})
const index = buildSearchIndex({
  fr_rap:{songs:{'2015':[entry(1,'PNL','Le monde ou rien'),entry(2,'Ärsenik','Quelques gouttes')], '1998':[entry(3,'Booba','Pour une vie')]},albums:{'2015':[entry(4,'PNL','Le monde Chico')]}},
  fr_pop:{songs:{'1970':[entry(5,'Michel Polnareff','Pour un flirt')]}},
  world_pop:{songs:{'2020':[entry(6,'Beyoncé','Black Parade')]},albums:{'2016':[entry(7,'Beyoncé','Lemonade')]}},
})

test('la recherche accepte les fragments, les accents et toutes les années', () => {
  const results = searchCatalogue(index,'pOu','fr_rap','songs')
  assert.deepEqual(results.map(x=>x.track.id),[3,5])
  assert.deepEqual(searchCatalogue(index,'ARSENIK','fr_rap','songs').map(x=>x.track.id),[2])
  assert.deepEqual(searchCatalogue(index,'beyonce','fr_rap','songs').map(x=>x.track.id),[6,7])
  assert.deepEqual(searchCatalogue(index,'  ','fr_rap','songs'),[])
})

test('le thème actuel passe en premier, puis son format actuel', () => {
  assert.deepEqual(searchCatalogue(index,'monde','fr_rap','albums').map(x=>x.track.id),[4,1])
  assert.deepEqual(searchCatalogue(index,'monde','fr_rap','songs').map(x=>x.track.id),[1,4])
  assert.deepEqual(searchCatalogue(index,'beyonce','world_pop','albums').map(x=>x.track.id),[7,6])
})

test('les résultats au-delà des dix choix sont marqués pour ouvrir la sélection élargie', () => {
  const tracks=Array.from({length:12},(_,i)=>entry(i,'Artiste',`Son ${i}`))
  const hits=searchCatalogue(buildSearchIndex({fr_pop:{songs:{2000:tracks}}}),'son','fr_pop','songs')
  assert.equal(hits.find(x=>x.track.id===9).expandedOnly,false)
  assert.equal(hits.find(x=>x.track.id===10).expandedOnly,true)
})

test('la recherche retrouve les anciens noms d’un même artiste sans confondre Jok’air', () => {
  const people=buildSearchIndex({fr_rap:{songs:{'2013':[entry(1,'Joke','Harajuku'),entry(2,"Jok’air",'Abdomen')], '2023':[entry(3,'Ateyaba','Shenron')]}}})
  assert.deepEqual(new Set(searchCatalogue(people,'ateyaba','fr_rap','songs').map(x=>x.track.id)),new Set([1,3]))
  assert.deepEqual(new Set(searchCatalogue(people,'joke','fr_rap','songs').map(x=>x.track.id)),new Set([1,3]))
})

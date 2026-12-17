import test from 'node:test'
import assert from 'node:assert/strict'
import fr from '../data/fr_rap_50.json' with {type:'json'}
import us from '../data/world_rap_50.json' with {type:'json'}
import shortFr from '../data/fr_rap.json' with {type:'json'}
import legacy from '../data/legacy.json' with {type:'json'}
import {loadChoices, shuffled, takeDuel} from '../src/game.js'

for (const [label, data, first] of [['français',fr,2010],['mondial',us,2000]]) {
  test(`parcours rap ${label} : années, extraits et dates cohérents`, () => {
    for (const format of ['songs','albums']) {
      for (let year=first; year<=2026; year++) {
        const entries=data[format][year]
        assert.ok(entries?.length >= 20 && entries.length <= 50, `${year} ${format}`)
        assert.equal(new Set(entries.map(t => t.id)).size, entries.length)
        for (const track of entries) {
          assert.ok(track.title && track.artist && track.preview && track.link && track.cover)
          assert.equal(track.releaseDate.slice(0,4), String(year), `${track.title} ${year}`)
        }
      }
    }
  })
}

test('des albums de rap marquants figurent dans les parcours', () => {
  for (const [year, title] of [[2020,'TRINITY'],[2020,'LMF'],[2021,'L’Étrange Histoire de Mr.Anderson'],[2023,'ADC']]) {
    assert.ok(shortFr.albums[year].some(t => t.title.replaceAll("'",'’') === title))
  }
  assert.ok(us.albums[2002].some(t => t.title.includes('The Eminem Show')))
  assert.equal(us.albums[2010].length,50)
})

test('les anciens favoris restent disponibles après remplacement', () => {
  const [year, entries] = Object.entries(legacy.fr_rap.albums)[0]
  const previous = entries[0]
  assert.deepEqual(loadChoices(JSON.stringify({[year]:previous.id}), shortFr.albums, legacy.fr_rap.albums), {[year]:previous.id})
})

test('le tournoi fonctionne aussi avec cinquante titres', () => {
  let round=shuffled(fr.songs[2020])
  const winner=round[0]
  while (round.length>1) round=takeDuel(round,winner.id)
  assert.deepEqual(round,[winner])
})

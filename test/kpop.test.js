import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/kpop.json' with {type:'json'}
import {loadChoices, remainingYear} from '../src/game.js'

test('la sélection K-pop comprend dix titres distincts de 2010 à 2026', () => {
  const ids = new Set()
  for (let year = 2010; year <= 2026; year++) {
    assert.equal(data.songs[year].length, 10)
    for (const track of data.songs[year]) {
      assert.ok(track.preview && track.cover && track.link)
      assert.equal(track.releaseDate.slice(0, 4), String(year))
      ids.add(track.id)
    }
  }
  assert.equal(ids.size, 170)
})
test('les favoris utilisent les années du parcours', () => {
  const choices = loadChoices(JSON.stringify({2010: data.songs[2010][0].id}), data.songs)
  assert.equal(remainingYear(2010, choices, Object.keys(data.songs).map(Number)), 2011)
})

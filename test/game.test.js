import test from 'node:test'
import assert from 'node:assert/strict'
import songs from '../src/tracks.json' with {type:'json'}
import {loadChoices, remainingYear, shuffled, takeDuel} from '../src/game.js'
import {youtubeId} from '../src/video.js'

test('57 années, chacune avec dix morceaux différents', () => {
  const ids = new Set()
  for(let y=1970;y<=2026;y++){
    assert.equal(songs[y].length,10)
    for (const t of songs[y]){
      assert.ok(t.artist && t.title && t.preview && t.cover)
      ids.add(t.id)
    }
  }
  assert.equal(ids.size,570)
})
test('un seul choix et passage à la prochaine année libre', () => {
  const ids=loadChoices(JSON.stringify({1970:songs[1970][0].id,1971:0}),songs)
  const years = Object.keys(songs).map(Number)
  assert.equal(remainingYear(2026,ids,years),1971)
  assert.equal(remainingYear(2026,songs,years),null)
})
test('neuf duels pour trouver un favori', () => {
  let round=shuffled(songs[1998])
  const winner=round[0]
  for(let i=0;i<9;i++) round=takeDuel(round,winner.id)
  assert.deepEqual(round,[winner])
})
test('accepte les liens YouTube Music uniquement sur les domaines autorisés', () => {
  assert.equal(youtubeId('https://music.youtube.com/watch?v=oiKj0Z_Xnjc'),'oiKj0Z_Xnjc')
  assert.equal(youtubeId('https://unknown.example/watch?v=oiKj0Z_Xnjc'),undefined)
})

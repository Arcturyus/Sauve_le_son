import {test} from 'node:test'
import assert from 'node:assert/strict'
import {loadTierChoices, assignTier, loadTierOrder, moveTierItem} from '../src/tier.js'
import {edgeScrollSpeed} from '../src/tier-drag.js'

test('classe, déplace et retire un titre sans toucher aux autres', () => {
  const tracks = [{id:1},{id:2}]
  let choices = assignTier({},tracks,1,'s')
  choices = assignTier(choices,tracks,2,'b')
  choices = assignTier(choices,tracks,1,'a')
  assert.deepEqual(choices, {'1':'a','2':'b'})
  assert.deepEqual(assignTier(choices,tracks,1,''), {'2':'b'})
  assert.deepEqual(assignTier(choices,tracks,3,'s'),choices)
})

test('restaure seulement les titres et les niveaux valides', () => {
  const tracks = [{id:1},{id:2}]
  assert.deepEqual(loadTierChoices('{"1":"s","2":"x","3":"a"}',tracks), {'1':'s'})
  assert.deepEqual(loadTierChoices('incorrect',tracks), {})
})

test('fait défiler vers les bords, progressivement, en tenant compte du lecteur', () => {
  assert.equal(edgeScrollSpeed(400,800,90),0)
  assert.ok(edgeScrollSpeed(40,800,90) < 0)
  assert.ok(edgeScrollSpeed(5,800,90) < edgeScrollSpeed(40,800,90))
  assert.ok(edgeScrollSpeed(690,800,90) > 0)
  assert.ok(edgeScrollSpeed(710,800,90) > edgeScrollSpeed(690,800,90))
})

test('réordonne dans une catégorie et dans À classer, puis restaure cet ordre', () => {
  const tracks = [{id:1},{id:2},{id:3},{id:4}]
  let choices = {'1':'s','2':'s'}, order = loadTierOrder(null,tracks,choices)
  ;({choices,order} = moveTierItem(choices,order,tracks,1,'s',null))
  assert.deepEqual(order.s,['2','1'])
  ;({choices,order} = moveTierItem(choices,order,tracks,4,'','3'))
  assert.deepEqual(order[''],['4','3'])
  ;({choices,order} = moveTierItem(choices,order,tracks,3,'s','1'))
  assert.deepEqual(order.s,['2','3','1'])
  assert.deepEqual(order[''],['4'])
  assert.deepEqual(loadTierOrder(JSON.stringify(order),tracks,choices),order)
})

test('un ancien classement sans ordre conserve ses catégories', () => {
  const tracks = [{id:1},{id:2},{id:3}]
  const choices = loadTierChoices('{"1":"a","3":"a"}',tracks)
  const order = loadTierOrder(null,tracks,choices)
  assert.deepEqual(order.a,['1','3'])
  assert.deepEqual(order[''],['2'])
})

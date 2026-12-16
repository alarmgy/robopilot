import test from 'node:test'
import assert from 'node:assert/strict'
import { initialState, navigationReducer as reduce } from '../src/navigation.ts'

const map = { rows: 12, cols: 12, start: { row: 1, col: 1 }, obstacles: [],
  destinations: [{ id: 'lab', name: 'Lab', position: { row: 1, col: 3 } }] }
const route = { destination_id: 'lab', steps: 2,
  path: [map.start, { row: 1, col: 2 }, map.destinations[0].position] }
const ready = () => reduce(initialState, { type: 'loaded', map })
const planning = () => reduce(ready(), { type: 'plan', destination: map.destinations[0] })

test('loading a map puts the robot at its starting position', () => {
  assert.equal(ready().status, 'idle')
  assert.deepEqual(ready().position, map.start)
})
test('each tick advances one cell, then marks arrival', () => {
  let state = reduce(planning(), { type: 'planned', route })
  assert.equal(state.status, 'moving')
  assert.equal(state.step, 0)
  state = reduce(state, { type: 'tick' })
  assert.deepEqual(state.position, route.path[1])
  assert.equal(state.step, 1)
  state = reduce(state, { type: 'tick' })
  assert.equal(state.status, 'arrived')
  assert.deepEqual(state.position, map.destinations[0].position)
  assert.equal(reduce(state, { type: 'tick' }), state)
})
test('zero-step routes arrive immediately', () => {
  const state = reduce(planning(), { type: 'planned', route: { ...route, steps: 0, path: [map.start] } })
  assert.equal(state.status, 'arrived')
  assert.equal(state.step, 0)
})
test('reset during animation clears route and restores start; late ticks do nothing', () => {
  let state = reduce(planning(), { type: 'planned', route })
  state = reduce(state, { type: 'tick' })
  state = reduce(state, { type: 'reset' })
  assert.deepEqual(state, ready())
  assert.equal(reduce(state, { type: 'tick' }), state)
})
test('reset during planning ignores a late route response', () => {
  const state = reduce(planning(), { type: 'reset' })
  assert.equal(reduce(state, { type: 'planned', route }), state)
})
test('errors preserve the robot position and allow retry', () => {
  let state = reduce(planning(), { type: 'error', message: 'No route' })
  assert.equal(state.error, 'No route')
  assert.deepEqual(state.position, map.start)
  state = reduce(state, { type: 'plan', destination: map.destinations[0] })
  assert.equal(state.error, null)
  assert.equal(state.status, 'planning')
})

test('AI planning resolves the selected destination and uses normal animation', () => {
  let state = reduce(ready(), { type: 'plan', destination: null })
  assert.equal(state.destination, null)
  state = reduce(state, { type: 'planned', route })
  assert.deepEqual(state.destination, map.destinations[0])
  assert.equal(state.status, 'moving')
  state = reduce(state, { type: 'tick' })
  assert.deepEqual(state.position, route.path[1])
})

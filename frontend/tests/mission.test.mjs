import test from 'node:test'
import assert from 'node:assert/strict'
import { planMission } from '../src/api.ts'
import { parseSequence, prepareMission } from '../src/mission.ts'
import { initialState, navigationReducer as reduce } from '../src/navigation.ts'

const [start, lab, storage] = [0, 1, 2].map(col => ({ row: 0, col }))
const map = { start, rows: 2, cols: 3, obstacles: [], destinations: [
  { id: 'lab', position: lab }, { id: 'storage', position: storage },
] }
const mission = { segments: [
  { destination_id: 'lab', path: [start, lab], steps: 1 },
  { destination_id: 'lab', path: [lab], steps: 0 },
  { destination_id: 'storage', path: [lab, storage], steps: 1 },
], total_steps: 2, estimated_ms: 400 }

test('key-free clauses keep order and reject partial or ambiguous instructions', () => {
  assert.deepEqual(parseSequence('Visit Lab then Storage then recharge.'), ['lab', 'storage', 'charging_station'])
  for (const text of ['lab or storage', 'lab then moon', 'lab then', 'lab then stop', Array(11).fill('lab').join(' then ')]) {
    assert.throws(() => parseSequence(text))
  }
})

test('mission HTTP payload selects exactly one interpretation mode', async t => {
  const signal = new AbortController().signal
  const bodies = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/mission')
    assert.equal(options.signal, signal)
    assert.equal(options.method, 'POST')
    bodies.push(JSON.parse(options.body))
    return Response.json(mission)
  })
  await planMission(start, ['lab', 'storage'], signal)
  await planMission(start, 'visit lab', signal)
  assert.deepEqual(bodies, [{ start, destination_ids: ['lab', 'storage'] }, { start, command: 'visit lab' }])
})

const ready = reduce(initialState, { type: 'loaded', map })
const planning = reduce(ready, { type: 'plan', destination: null })
const action = { type: 'mission', ...prepareMission(map, start, mission) }

test('joins omit duplicate positions while retaining zero-step objectives', () => {
  let state = reduce(planning, action)
  assert.deepEqual(state.path, [start, lab, storage])
  assert.deepEqual(state.stops.map(s => s.end), [1, 1, 2])
  assert.equal(state.destination.id, 'lab')
  state = reduce(state, { type: 'tick' })
  assert.deepEqual(state.position, lab)
  assert.equal(state.destination.id, 'storage')
  state = reduce(state, { type: 'tick' })
  assert.equal(state.status, 'arrived')
  assert.deepEqual(state.position, storage)
})

test('an entirely stationary mission completes without ticks', () => {
  const stationary = { segments: [mission.segments[1]], total_steps: 0, estimated_ms: 0 }
  const state = reduce({ ...planning, position: lab }, { type: 'mission', ...prepareMission(map, lab, stationary) })
  assert.equal(state.status, 'arrived')
  assert.deepEqual(state.position, lab)
})

test('reset ignores late plans and clears progress during playback', () => {
  assert.equal(reduce(ready, action), ready)
  const reset = reduce(reduce(planning, action), { type: 'reset' })
  assert.deepEqual(reset, ready)
  assert.equal(reduce(reset, { type: 'tick' }), reset)
})

test('rejects malformed plans before any movement', () => {
  for (const change of [
    m => { m.segments = [] },
    m => { m.segments[2].path[0] = start },
    m => { m.segments[0].path[1] = storage },
    m => { m.segments[1].destination_id = 'storage' },
    m => { m.segments[0].destination_id = 'unknown' },
    m => { m.total_steps++ },
    m => { m.estimated_ms++ },
  ]) {
    const copy = structuredClone(mission)
    change(copy)
    assert.throws(() => prepareMission(map, start, copy), /Invalid mission/)
  }
  assert.throws(() => prepareMission({ ...map, obstacles: [storage] }, start, mission), /Invalid mission/)
})

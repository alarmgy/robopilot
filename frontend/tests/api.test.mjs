import test from 'node:test'
import assert from 'node:assert/strict'
import { getMap, planRoute } from '../src/api.ts'

test('map retrieval uses the proxy URL and cancellation signal', async t => {
  const signal = new AbortController().signal
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/map')
    assert.equal(options.signal, signal)
    return Response.json({ rows: 12, cols: 12 })
  })
  assert.deepEqual(await getMap(signal), { rows: 12, cols: 12 })
})
test('route request sends current position and destination in the backend format', async t => {
  const start = { row: 1, col: 10 }
  const route = { destination_id: 'lab', path: [start], steps: 0 }
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/plan')
    assert.equal(options.method, 'POST')
    assert.equal(options.headers['Content-Type'], 'application/json')
    assert.deepEqual(JSON.parse(options.body), { start, destination_id: 'lab' })
    return Response.json(route)
  })
  assert.deepEqual(await planRoute(start, 'lab', new AbortController().signal), route)
})
test('backend error detail becomes a readable error', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ detail: 'No route to this destination.' }, { status: 404 }))
  await assert.rejects(getMap(new AbortController().signal), /No route/)
})
test('validation errors have a readable message', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ detail: [{ msg: 'Invalid' }] }, { status: 422 }))
  await assert.rejects(getMap(new AbortController().signal), /invalid/)
})
test('proxy failures and network failures explain how to recover', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 500 }))
  await assert.rejects(getMap(new AbortController().signal), /port 8000/)
})
test('network errors are readable', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Failed to fetch') })
  await assert.rejects(getMap(new AbortController().signal), /Start FastAPI/)
})
test('malformed JSON is reported', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('not json'))
  await assert.rejects(getMap(new AbortController().signal), /unreadable/)
})
test('abort errors remain recognizable', async t => {
  const controller = new AbortController()
  controller.abort()
  const error = new DOMException('Aborted', 'AbortError')
  t.mock.method(globalThis, 'fetch', async () => { throw error })
  await assert.rejects(getMap(controller.signal), { name: 'AbortError' })
})

test('command request sends text and current position to backend only', async t => {
  const { commandRoute } = await import('../src/api.ts')
  const start = { row: 1, col: 1 }
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/command')
    assert.equal(options.method, 'POST')
    assert.deepEqual(JSON.parse(options.body), { start, command: 'recharge' })
    return Response.json({ destination_id: 'charging_station', path: [start], steps: 0 })
  })
  assert.equal((await commandRoute(start, 'recharge', new AbortController().signal)).destination_id, 'charging_station')
})

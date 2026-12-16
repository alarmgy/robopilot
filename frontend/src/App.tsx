import { useEffect, useReducer, useRef, useState } from 'react'
import { getMap, planMission, planRoute } from './api.ts'
import { parseSequence, prepareMission, STEP_MS } from './mission.ts'
import { Grid, RobotIcon } from './Grid.tsx'
import { initialState, navigationReducer } from './navigation.ts'
import type { Destination, RobotStatus } from './types.ts'

const labels: Record<RobotStatus, string> = {
  loading: 'Loading map', idle: 'Ready to navigate', planning: 'Planning route',
  moving: 'Navigating', arrived: 'Destination reached', error: 'Needs attention',
}

export default function App() {
  const [state, dispatch] = useReducer(navigationReducer, initialState)
  const [command, setCommand] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const request = useRef<AbortController | null>(null)
  const { map, position, destination, status, path, step, error, stops } = state
  const busy = status === 'planning' || status === 'moving'
  const steps = path.length ? path.length - 1 : null

  useEffect(() => {
    const controller = new AbortController()
    request.current = controller
    dispatch({ type: 'load' })
    const timeout = window.setTimeout(() => {
      controller.abort()
      dispatch({ type: 'error', message: 'Loading timed out. Check the backend and retry.' })
    }, 10000)
    getMap(controller.signal).then(loadedMap => {
      if (!controller.signal.aborted) dispatch({ type: 'loaded', map: loadedMap })
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) dispatch({ type: 'error', message: reason instanceof Error ? reason.message : 'Unable to load the map.' })
    }).finally(() => window.clearTimeout(timeout))
    return () => { controller.abort(); window.clearTimeout(timeout) }
  }, [loadAttempt])

  // One timer per step. Cleanup prevents movement after reset or unmount.
  useEffect(() => {
    if (status !== 'moving') return
    const timer = window.setTimeout(() => dispatch({ type: 'tick' }), STEP_MS)
    return () => window.clearTimeout(timer)
  }, [status, step])

  useEffect(() => () => request.current?.abort(), [])

  async function navigate(target: Destination | null, ai = false) {
    if (!map || !position || busy) return
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    dispatch({ type: 'plan', destination: target })
    const timeout = window.setTimeout(() => {
      if (!controller.signal.aborted) {
        controller.abort()
        dispatch({ type: 'error', message: 'Planning timed out. Check the backend and try again.' })
      }
    }, 10000)
    try {
      if (target) {
        const route = await planRoute(position, target.id, controller.signal)
        if (!controller.signal.aborted) dispatch({ type: 'planned', route })
      } else {
        const input = ai ? command.trim() : parseSequence(command)
        const result = await planMission(position, input, controller.signal)
        if (!controller.signal.aborted) dispatch({ type: 'mission', ...prepareMission(map, position, result) })
      }
    } catch (reason) {
      if (!controller.signal.aborted) dispatch({ type: 'error', message: reason instanceof Error ? reason.message : 'Unable to plan a route.' })
    } finally {
      window.clearTimeout(timeout)
    }
  }

  function reset() {
    request.current?.abort()
    setCommand('')
    dispatch({ type: 'reset' })
  }

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="./" aria-label="RoboPilot home"><span className="brand-icon"><RobotIcon /></span>RoboPilot<span className="brand-dot">.</span></a>
      <span className="project-label">ROBOTICS / NAVIGATION LAB</span>
    </header>
    <main>
      <div className="intro"><div><p className="eyebrow">INTERACTIVE SIMULATOR</p><h1>A small robot.<br />A smarter route.</h1>
        <p className="description">Choose a station or plan a mission. A* finds a shortest path for each leg.</p></div>
        <span className="algorithm-badge"><span /> A* PATHFINDING</span>
      </div>
      <div className="workspace">
        <section className="map-panel" aria-labelledby="map-heading">
          <div className="panel-heading"><div><p className="eyebrow">SIMULATION FLOOR</p><h2 id="map-heading">Navigation map</h2></div>
            <span className="map-size">{map ? `${map.rows} × ${map.cols}` : '—'} GRID</span></div>
          {map && position ? <Grid map={map} position={position} path={path} /> :
            <div className="map-placeholder"><RobotIcon /><p>{status === 'loading' ? 'Connecting to the navigation lab…' : 'The map is unavailable.'}</p></div>}
          <div className="legend"><span><i className="legend-robot" />Robot</span><span><i className="legend-obstacle" />Obstacle</span><span><i className="legend-route" />Planned route</span><span><i className="legend-target" />Destination</span></div>
        </section>
        <aside className="control-panel" aria-label="Navigation controls">
          <section className="mission-panel"><p className="eyebrow">MISSION CONTROL</p><h2>Where to?</h2><p className="helper">Visit up to 10 stops in order.</p>
            <form className="command-form" onSubmit={event => { event.preventDefault(); if (command.trim()) void navigate(null) }}>
              <label htmlFor="command">Mission command</label>
              <input id="command" value={command} onChange={event => setCommand(event.target.value)}
                placeholder="Visit Lab then Storage then recharge" maxLength={500} disabled={!map || busy} required />
              <button type="submit" disabled={!map || busy || !command.trim()}>Run sequence</button>
              <button type="button" disabled={!map || busy || !command.trim()} onClick={() => void navigate(null, true)}>Navigate with AI</button>
              <small>Separate stations with “then” for key-free playback. Free-form AI needs a backend key.</small>
            </form>
            <div className="destinations">
              {map?.destinations.map((target, index) => <button key={target.id} disabled={busy}
                className={`destination-button${destination?.id === target.id ? ' selected' : ''}`}
                onClick={() => void navigate(target)} aria-pressed={destination?.id === target.id}>
                <span className="destination-number">{index + 1}</span><span className="destination-copy"><strong>{target.name}</strong><small>ROW {String(target.position.row).padStart(2, '0')} / COL {String(target.position.col).padStart(2, '0')}</small></span><span aria-hidden="true">↗</span>
              </button>)}
            </div>
            <div className={`status status-${status}`} role="status"><span className="status-dot" />{status === 'arrived' && stops.length ? 'Mission complete' : labels[status]}</div>
            {stops.length > 0 && <div className="itinerary">
              <strong>{stops.filter(stop => stop.end <= step).length} / {stops.length} stops complete</strong>
              <div>{stops.map(stop => stop.target.name).join(' → ')}</div>
            </div>}
            <dl className="telemetry"><div><dt>Destination</dt><dd>{destination?.name ?? 'Not selected'}</dd></div><div><dt>Route length</dt><dd>{steps === null ? '—' : `${steps} steps`}</dd></div><div><dt>Estimated time</dt><dd>{steps === null ? '—' : (steps * STEP_MS / 1000).toFixed(1) + ' s'}</dd></div><div><dt>Steps completed</dt><dd>{steps === null ? '—' : `${step} / ${steps}`}</dd></div><div><dt>Robot position</dt><dd>{position ? `(${position.row}, ${position.col})` : '—'}</dd></div></dl>
            {path.length > 0 && <progress value={steps === 0 ? 1 : step} max={steps || 1} aria-label="Route progress" />}
            {error && <div className="error" role="alert"><strong>Navigation paused</strong><p>{error}</p>{!map && <button onClick={() => setLoadAttempt(value => value + 1)}>Retry connection</button>}</div>}
            <button className="reset-button" onClick={reset} disabled={!map}><span aria-hidden="true">↺</span> Reset simulation</button>
          </section>
          <div className="note"><span className="note-symbol" aria-hidden="true">⌁</span><p><strong>Every step has a purpose.</strong>A* combines distance traveled with an estimate of the distance remaining. Walls turn a straight line into a smarter path.</p></div>
        </aside>
      </div>
      <footer><span>ROBOPILOT / SIMULATOR 02</span><span>Four directions. One shortest path.</span></footer>
    </main>
  </div>
}

import type { CSSProperties } from 'react'
import type { GridMap, Position } from './types.ts'

const key = (position: Position) => `${position.row},${position.col}`

export function RobotIcon() {
  return <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M16 5v4M8 17H5m22 0h-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <rect x="8" y="9" width="16" height="16" rx="5" stroke="currentColor" strokeWidth="2" />
    <circle cx="13" cy="16" r="2" fill="currentColor" /><circle cx="19" cy="16" r="2" fill="currentColor" />
    <path d="M13 21h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
}

export function Grid({ map, position, path }: { map: GridMap; position: Position; path: Position[] }) {
  const blocked = new Set(map.obstacles.map(key))
  const route = new Set(path.map(key))
  const destinations = new Map(map.destinations.map((destination, index) => [key(destination.position), { destination, index }]))
  return <div className="grid-frame">
    <div className="column-labels" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${map.cols}, 1fr)` }}>
      {Array.from({ length: map.cols }, (_, col) => <span key={col}>{String(col).padStart(2, '0')}</span>)}
    </div>
    <div className="map-grid" role="img"
      aria-label={`${map.rows} by ${map.cols} navigation map. Robot at row ${position.row}, column ${position.col}. Numbered destinations are listed in the controls.`}
      style={{ '--cols': map.cols, '--rows': map.rows, aspectRatio: `${map.cols} / ${map.rows}` } as CSSProperties}>
      {Array.from({ length: map.rows * map.cols }, (_, index) => {
        const cell = { row: Math.floor(index / map.cols), col: index % map.cols }
        const id = key(cell)
        const target = destinations.get(id)
        return <div key={id} aria-hidden="true"
          className={`cell${blocked.has(id) ? ' obstacle' : ''}${route.has(id) ? ' route' : ''}${target ? ' destination-cell' : ''}`}
          title={target ? `${target.destination.name} (${id})` : `Row ${cell.row}, column ${cell.col}`}>
          {target ? <span className="destination-marker">{target.index + 1}</span> : route.has(id) ? <span className="route-dot" /> : null}
        </div>
      })}
      <div className="robot" style={{ left: `${position.col / map.cols * 100}%`, top: `${position.row / map.rows * 100}%` }}>
        <div className="robot-body"><RobotIcon /></div>
      </div>
    </div>
  </div>
}

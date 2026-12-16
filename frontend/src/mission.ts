import type { Destination, GridMap, MissionResponse, Position } from './types.ts'

export const STEP_MS = 200
export interface Stop { target: Destination; end: number }

// Match whole clauses so an unknown suffix cannot silently shorten a mission.
export function parseSequence(text: string): string[] {
  const clauses = text.trim().toLowerCase().replace(/\.$/, '').split(/\s+(?:and\s+)?then\s+/)
  if (clauses.length > 10) throw new Error('Use at most 10 stops.')
  return clauses.map(clause => {
    const name = clause.replace(/^(?:visit |go to |take me to )?(?:the )?/, '')
    if (name === 'lab' || name === 'laboratory') return 'lab'
    if (name === 'storage') return 'storage'
    if (name === 'charging station' || name === 'recharge') return 'charging_station'
    throw new Error('Use Lab, Storage or Charging Station separated by “then”.')
  })
}

const same = (a: Position, b: Position) => a.row === b.row && a.col === b.col

export function prepareMission(map: GridMap, start: Position, mission: MissionResponse) {
  const invalid = new Error('Invalid mission from backend. Reset and retry.')
  if (!Array.isArray(mission?.segments) || !mission.segments.length || mission.segments.length > 10) throw invalid
  const path = [start]
  const stops: Stop[] = []
  let previous = start
  for (const segment of mission.segments) {
    const target = map.destinations.find(d => d.id === segment?.destination_id)
    if (!target || !Array.isArray(segment.path) || !segment.path[0] ||
        !same(previous, segment.path[0]) || segment.steps !== segment.path.length - 1) throw invalid
    for (const cell of segment.path.slice(1)) {
      if (!Number.isInteger(cell?.row) || !Number.isInteger(cell?.col) ||
          cell.row < 0 || cell.row >= map.rows || cell.col < 0 || cell.col >= map.cols ||
          map.obstacles.some(wall => same(wall, cell)) ||
          Math.abs(cell.row - previous.row) + Math.abs(cell.col - previous.col) !== 1) throw invalid
      path.push(cell)
      previous = cell
    }
    if (!same(previous, target.position)) throw invalid
    stops.push({ target, end: path.length - 1 })
  }
  if (mission.total_steps !== path.length - 1 || mission.estimated_ms !== mission.total_steps * STEP_MS) throw invalid
  return { path, stops }
}

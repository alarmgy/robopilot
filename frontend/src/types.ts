// These mirror the Pydantic models in backend/app/models.py.
export interface Position { row: number; col: number }
export interface Destination { id: string; name: string; position: Position }
export interface GridMap {
  rows: number
  cols: number
  start: Position
  obstacles: Position[]
  destinations: Destination[]
}
export interface PlanResponse {
  destination_id: string
  path: Position[]
  steps: number
}
export type RobotStatus = 'loading' | 'idle' | 'planning' | 'moving' | 'arrived' | 'error'

export interface MissionResponse {
  segments: PlanResponse[]
  total_steps: number
  estimated_ms: number
}

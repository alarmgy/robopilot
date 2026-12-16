import type { Stop } from './mission.ts'
import type { Destination, GridMap, PlanResponse, Position, RobotStatus } from './types.ts'

export interface NavigationState {
  map: GridMap | null
  position: Position | null
  destination: Destination | null
  path: Position[]
  stops: Stop[]
  step: number
  status: RobotStatus
  error: string | null
}

export const initialState: NavigationState = {
  map: null, position: null, destination: null, path: [], stops: [], step: 0,
  status: 'loading', error: null,
}

type Action =
  | { type: 'load' }
  | { type: 'loaded'; map: GridMap }
  | { type: 'plan'; destination: Destination | null }
  | { type: 'planned'; route: PlanResponse }
  | { type: 'mission'; path: Position[]; stops: Stop[] }
  | { type: 'tick' }
  | { type: 'error'; message: string }
  | { type: 'reset' }

function currentStop(stops: Stop[], step: number) {
  return (stops.find(stop => stop.end > step) ?? stops.at(-1))?.target
}

// A reducer makes each state change explicit and easy to test without a browser.
export function navigationReducer(state: NavigationState, action: Action): NavigationState {
  switch (action.type) {
    case 'load': return { ...initialState }
    case 'loaded': return { ...initialState, map: action.map, position: action.map.start, status: 'idle' }
    case 'plan':
      return { ...state, destination: action.destination, path: [], stops: [], step: 0, status: 'planning', error: null }
    case 'planned':
      if (state.status !== 'planning') return state
      return { ...state, destination: state.map?.destinations.find(target => target.id === action.route.destination_id) ?? state.destination, path: action.route.path, position: action.route.path[0], step: 0,
        status: action.route.steps === 0 ? 'arrived' : 'moving' }
    case 'mission':
      if (state.status !== 'planning') return state
      return { ...state, path: action.path, stops: action.stops,
        destination: currentStop(action.stops, 0) ?? null,
        status: action.path.length === 1 ? 'arrived' : 'moving' }
    case 'tick': {
      if (state.status !== 'moving') return state
      const step = state.step + 1
      return { ...state, step, position: state.path[step],
        destination: currentStop(state.stops, step) ?? state.destination,
        status: step === state.path.length - 1 ? 'arrived' : 'moving' }
    }
    case 'error': return { ...state, status: 'error', error: action.message }
    case 'reset':
      return state.map ? { ...initialState, map: state.map, position: state.map.start, status: 'idle' } : state
  }
}

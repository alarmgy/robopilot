import type { GridMap, MissionResponse, PlanResponse, Position } from './types.ts'

async function request<T>(url: string, options: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, options)
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new Error('Cannot reach the backend. Start FastAPI on port 8000 and try again.')
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const detail = body?.detail
    const message = typeof detail === 'string' ? detail
      : Array.isArray(detail) ? 'The navigation request was invalid. Reset and try again.'
      : `Backend unavailable (HTTP ${response.status}). Check that FastAPI is running on port 8000.`
    throw new Error(message)
  }
  try {
    return await response.json() as T
  } catch {
    throw new Error('The backend returned an unreadable response. Please try again.')
  }
}

export function getMap(signal: AbortSignal): Promise<GridMap> {
  return request('/api/map', { signal })
}

export function planRoute(start: Position, destinationId: string, signal: AbortSignal): Promise<PlanResponse> {
  return request('/api/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ start, destination_id: destinationId }),
    signal,
  })
}

export function commandRoute(start: Position, command: string, signal: AbortSignal): Promise<PlanResponse> {
  return request('/api/command', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ start, command }),
    signal,
  })
}

export function planMission(start: Position, input: string | string[], signal: AbortSignal): Promise<MissionResponse> {
  const objectives = typeof input === 'string' ? { command: input } : { destination_ids: input }
  return request('/api/mission', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ start, ...objectives }),
    signal,
  })
}

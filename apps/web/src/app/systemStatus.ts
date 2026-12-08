import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

export type Health = { status: string; version: string }

async function fetchHealth(): Promise<Health> {
  const response = await fetch('/health')
  if (!response.ok) throw new Error('API unavailable')
  return response.json() as Promise<Health>
}

/** Shared polling queries for the status pills and the overview. */
export function useSystemStatus() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    retry: false,
    refetchInterval: 15000,
  })
  const worker = useQuery({
    queryKey: ['worker'],
    queryFn: api.workerStatus,
    retry: false,
    refetchInterval: 5000,
  })
  const model = useQuery({ queryKey: ['model'], queryFn: api.modelStatus, retry: false })
  return { health, worker, model }
}

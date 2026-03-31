import { createServiceRoleClient } from '@/lib/supabase/service'

export async function recordApiMetric(input: {
  endpoint: string
  method: string
  status_code: number
  duration_ms: number
  row_count?: number
  payload_bytes?: number
  error?: string
}) {
  try {
    const supabase = createServiceRoleClient()
    await supabase.from('api_metrics').insert({
      endpoint: input.endpoint,
      method: input.method,
      status_code: input.status_code,
      duration_ms: Math.max(0, Math.round(input.duration_ms)),
      row_count: input.row_count ?? null,
      payload_bytes: input.payload_bytes ?? null,
      error: input.error ? input.error.slice(0, 500) : null,
    })
  } catch {
    // Non-blocking telemetry
  }
}

export function percentile(values: number[], p: number) {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))
  return sorted[idx]
}

import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { requireAdminUser } from '@/lib/auth/require-admin'
import { percentile } from '@/lib/metrics'

export async function GET(request: NextRequest) {
  const adminCheck = await requireAdminUser()
  if (!adminCheck.ok) {
    return NextResponse.json({ success: false, error: adminCheck.error }, { status: adminCheck.status })
  }

  try {
    const { searchParams } = new URL(request.url)
    const hours = Math.min(24 * 30, Math.max(1, parseInt(searchParams.get('hours') || '24', 10)))
    const sinceIso = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
    const supabase = createServiceRoleClient()

    const { data, error } = await supabase
      .from('api_metrics')
      .select('endpoint, method, status_code, duration_ms, row_count, payload_bytes, created_at')
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .limit(20000)

    if (error) throw error

    const grouped = new Map<string, any[]>()
    ;(data || []).forEach((row: any) => {
      const key = `${row.method} ${row.endpoint}`
      if (!grouped.has(key)) grouped.set(key, [])
      grouped.get(key)!.push(row)
    })

    const summary = Array.from(grouped.entries()).map(([key, rows]) => {
      const durations = rows.map((r: any) => r.duration_ms || 0)
      const count = rows.length
      const errors = rows.filter((r: any) => r.status_code >= 400).length
      const avgPayload = rows.reduce((acc: number, r: any) => acc + (r.payload_bytes || 0), 0) / Math.max(1, count)
      return {
        endpoint: key,
        count,
        error_rate: Number(((errors / Math.max(1, count)) * 100).toFixed(2)),
        p50_ms: percentile(durations, 50),
        p95_ms: percentile(durations, 95),
        p99_ms: percentile(durations, 99),
        avg_payload_bytes: Math.round(avgPayload),
      }
    }).sort((a, b) => b.p95_ms - a.p95_ms)

    return NextResponse.json({
      success: true,
      data: summary,
      hours,
      sample_count: (data || []).length,
    })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Failed to fetch metrics' }, { status: 500 })
  }
}

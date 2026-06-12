'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { supabase } from '@/lib/supabase'

// ─────────────────────────────────────────────────────────────
//  Types
// ─────────────────────────────────────────────────────────────
export interface LiveShuttle {
  user_id:    string
  lat:        number
  lng:        number
  updated_at: string
}

// ─────────────────────────────────────────────────────────────
//  Hook — polls Supabase live_locations every 3 s
// ─────────────────────────────────────────────────────────────
export function useLiveShuttles(intervalMs = 3_000) {
  const [shuttles, setShuttles]   = useState<LiveShuttle[]>([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState<string | null>(null)
  const intervalRef               = useRef<ReturnType<typeof setInterval> | null>(null)

  const fetchShuttles = useCallback(async () => {
    if (!supabase) {
      setError('Supabase not configured')
      setLoading(false)
      return
    }

    try {
      const { data, error: sbError } = await supabase
        .from('live_locations')
        .select('user_id, lat, lng, updated_at')
        .order('updated_at', { ascending: false })

      if (sbError) throw new Error(sbError.message)

      // Only keep entries updated in the last 5 minutes (active shuttles)
      const cutoff = Date.now() - 5 * 60 * 1_000
      const active = (data ?? []).filter(
        (s) => new Date(s.updated_at).getTime() > cutoff,
      )

      setShuttles(active)
      setError(null)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      setError(msg)
      console.error('[useLiveShuttles] fetch error:', msg)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    fetchShuttles()
    intervalRef.current = setInterval(fetchShuttles, intervalMs)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [fetchShuttles, intervalMs])

  return { shuttles, loading, error, refetch: fetchShuttles }
}

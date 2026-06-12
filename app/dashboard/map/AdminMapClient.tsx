'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { STATIONS, NODES, EDGES } from '@/lib/university-graph'
import { useShuttleRequests, type ShuttleRequest } from '@/hooks/useShuttleRequests'
import { useLiveShuttles, type LiveShuttle } from '@/hooks/useLiveShuttles'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Bus, Navigation, MapPin, Users, ChevronRight,
  Loader2, AlertCircle, Route, Plus, Minus,
} from 'lucide-react'

// ─── pure helpers ────────────────────────────────────────────────

function stationName(id: string): string {
  return STATIONS.find(s => s.id === id)?.name ?? id
}

function pathToLatLng(path: string[]): [number, number][] {
  return path.flatMap(id => {
    const s = STATIONS.find(st => st.id === id)
    return s ? [[s.lat, s.lng] as [number, number]] : []
  })
}

function timeAgo(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000)
  if (s < 60) return s <= 5 ? 'just now' : `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  return `${Math.floor(s / 3600)}h ago`
}

function calcBearing(from: [number, number], to: [number, number]): number {
  const dLng = ((to[1] - from[1]) * Math.PI) / 180
  const lat1 = (from[0] * Math.PI) / 180
  const lat2 = (to[0] * Math.PI) / 180
  const y = Math.sin(dLng) * Math.cos(lat2)
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng)
  return (Math.atan2(y, x) * 180) / Math.PI
}

function makeTriangleIcon(L: any, bearing: number) {
  return L.divIcon({
    className: '',
    html: `<div style="
      width:0;height:0;
      border-left:10px solid transparent;
      border-right:10px solid transparent;
      border-bottom:26px solid #ef4444;
      filter:drop-shadow(0 2px 4px rgba(0,0,0,0.35));
      transform:rotate(${bearing}deg);
      transform-origin:center 17px;
    "></div>`,
    iconSize: [20, 26],
    iconAnchor: [10, 13],
  })
}

function makeCircleStyle(color: string) {
  return { radius: 7, color, fillColor: color, fillOpacity: 1, weight: 2.5 }
}

const ENGINEERING_LOCATION = {
  lat: 27.18760,
  lng: 31.17228,
  zoom: 15,
}

// ─── component ──────────────────────────────────────────────────

export default function AdminMapClient() {
  // map state
  const [mapReady, setMapReady]         = useState(false)
  const [calcLoading, setCalcLoading]   = useState(false)
  const [error, setError]               = useState('')
  const [activeRequest, setActiveRequest] = useState<ShuttleRequest | null>(null)
  const [routePath, setRoutePath]       = useState<string[]>([])
  const [routeCost, setRouteCost]       = useState(0)

  // refs
  const mapDivRef        = useRef<HTMLDivElement>(null)
  const mapRef           = useRef<any>(null)
  const stationMarkersRef = useRef<Record<string, any>>({})
  const shuttleMarkersRef = useRef<Record<string, any>>({})
  const prevShuttlePos   = useRef<Record<string, [number, number]>>({})
  const polylineGroupRef = useRef<any[]>([])
  const hasAutoSelected  = useRef(false)

  const { requests, loading: reqLoading } = useShuttleRequests()
  const { shuttles } = useLiveShuttles()

  const activeCount  = shuttles.length
  const activeRoutes = requests.filter(r => r.status === 'active').length
  const pendingCount = requests.filter(r => r.status === 'pending').length
  const stopCount    = Math.max(0, routePath.length - 2)
  const estMinutes   = routeCost > 0 ? Math.ceil(routeCost / 500) : 0

  // ── 1. load Leaflet CDN ─────────────────────────────────────
  useEffect(() => {
    if (document.getElementById('leaflet-css')) {
      if ((window as any).L) {
        setMapReady(true)
      } else {
        const check = setInterval(() => {
          if ((window as any).L) {
            setMapReady(true)
            clearInterval(check)
          }
        }, 100)
        return () => clearInterval(check)
      }
      return
    }
    const css = document.createElement('link')
    css.id = 'leaflet-css'
    css.rel = 'stylesheet'
    css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
    document.head.appendChild(css)
    const js = document.createElement('script')
    js.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    js.onload = () => setMapReady(true)
    document.head.appendChild(js)
  }, [])

  // ── 2. init map + station markers ───────────────────────────
  useEffect(() => {
    if (!mapReady) return
    if (!mapDivRef.current) return
    if (mapRef.current) return
    const L = (window as any).L

    const map = L.map(mapDivRef.current, { zoomControl: false })
      .setView([27.18, 31.1735], 16)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map)

    mapRef.current = map

    STATIONS.forEach(s => {
      const m = L.circleMarker([s.lat, s.lng], makeCircleStyle('#3b82f6'))
        .addTo(map)
        .bindTooltip(s.name, { permanent: false, direction: 'top' })
      stationMarkersRef.current[s.id] = m
    })

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [mapReady])

  // ── 3. update shuttle triangle markers ──────────────────────
  useEffect(() => {
    if (!mapRef.current || !mapReady) return
    const L   = (window as any).L
    const map = mapRef.current

    shuttles.forEach((shuttle: LiveShuttle) => {
      const cur: [number, number] = [shuttle.lat, shuttle.lng]
      const prev = prevShuttlePos.current[shuttle.user_id]
      const bearing = prev ? calcBearing(prev, cur) : 0

      if (shuttleMarkersRef.current[shuttle.user_id]) {
        shuttleMarkersRef.current[shuttle.user_id]
          .setLatLng(cur)
          .setIcon(makeTriangleIcon(L, bearing))
      } else {
        const m = L.marker(cur, { icon: makeTriangleIcon(L, bearing) })
          .addTo(map)
          .bindTooltip(`Shuttle: ${shuttle.user_id.slice(0, 8)}…`, { direction: 'top' })
        shuttleMarkersRef.current[shuttle.user_id] = m
      }
      prevShuttlePos.current[shuttle.user_id] = cur
    })

    Object.keys(shuttleMarkersRef.current).forEach(id => {
      if (!shuttles.find((s: LiveShuttle) => s.user_id === id)) {
        shuttleMarkersRef.current[id].remove()
        delete shuttleMarkersRef.current[id]
        delete prevShuttlePos.current[id]
      }
    })
  }, [shuttles, mapReady])

  // ── 4. color station markers ─────────────────────────────────
  const colorStations = useCallback((fromId: string, toId: string, path: string[]) => {
    if (!mapReady) return
    const L = (window as any).L
    STATIONS.forEach(s => {
      stationMarkersRef.current[s.id]?.setStyle(makeCircleStyle('#3b82f6'))
    })
    path.forEach((id, i) => {
      const m = stationMarkersRef.current[id]
      if (!m) return
      if (i === 0)                  m.setStyle(makeCircleStyle('#22c55e'))
      else if (i === path.length - 1) m.setStyle(makeCircleStyle('#ef4444'))
      else                          m.setStyle(makeCircleStyle('#8b5cf6'))
    })
    // small dot markers along path
    const latlngs = pathToLatLng(path)
    latlngs.forEach(([lat, lng]) => {
      const dot = L.circleMarker([lat, lng], {
        radius: 5, color: '#3b82f6',
        fillColor: '#3b82f6', fillOpacity: 1, weight: 2,
      }).addTo(mapRef.current)
      polylineGroupRef.current.push(dot)
    })
  }, [mapReady])

  // ── 5. draw route polyline ────────────────────────────────────
  const drawRoute = useCallback((path: string[]) => {
    if (!mapRef.current) return
    const L   = (window as any).L
    const map = mapRef.current

    polylineGroupRef.current.forEach(l => l.remove())
    polylineGroupRef.current = []

    const latlngs = pathToLatLng(path)
    if (latlngs.length < 2) return

    const poly = L.polyline(latlngs, {
      color: '#60a5fa', weight: 5, opacity: 0.9,
    }).addTo(map)
    polylineGroupRef.current.push(poly)

    map.fitBounds(poly.getBounds(), { padding: [60, 60] })
  }, [])

  // ── 6. route calculation ──────────────────────────────────────
  const calcRoute = useCallback(async (req: ShuttleRequest) => {
    if (!mapRef.current) return
    setCalcLoading(true)
    setError('')
    setRoutePath([])
    setRouteCost(0)

    try {
      const res = await fetch('/api/calculate-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          start: NODES.find(n => n.id === req.fromId),
          goal:  NODES.find(n => n.id === req.toId),
          nodes: NODES,
          edges: EDGES,
        }),
      })
      const data = await res.json()

      if (!data.success || !Array.isArray(data.path)) {
        setError('No route between stations')
        return
      }

      setRoutePath(data.path)
      setRouteCost(data.cost ?? 0)
      drawRoute(data.path)
      colorStations(req.fromId, req.toId, data.path)
    } catch {
      setError('Route calculation error')
    } finally {
      setCalcLoading(false)
    }
  }, [drawRoute, colorStations])

  // ── 7. handle request select ─────────────────────────────────
  function handleSelect(req: ShuttleRequest) {
    setActiveRequest(req)
    calcRoute(req)
  }

  // ── 8. auto-select on load ───────────────────────────────────
  useEffect(() => {
    if (hasAutoSelected.current || requests.length === 0 || !mapReady) return
    const pick =
      requests.find(r => r.status === 'active') ??
      requests.find(r => r.status === 'pending') ??
      requests[0]
    if (pick) {
      hasAutoSelected.current = true
      setActiveRequest(pick)
      calcRoute(pick)
    }
  }, [requests, mapReady, calcRoute])

  // ── 9. map navigation controls ───────────────────────────────
  const goToEngineering = useCallback(() => {
    if (!mapRef.current) return
    mapRef.current.flyTo(
      [ENGINEERING_LOCATION.lat, ENGINEERING_LOCATION.lng],
      ENGINEERING_LOCATION.zoom,
      { animate: true, duration: 2 },
    )
  }, [])

  const followShuttle = useCallback(() => {
    if (!mapRef.current || shuttles.length === 0) return
    const activeShuttle = shuttles[0]
    mapRef.current.flyTo([activeShuttle.lat, activeShuttle.lng], 18, {
      animate: true,
      duration: 1.5,
    })
  }, [shuttles])

  // ─── render ─────────────────────────────────────────────────
  return (
    <div className="flex flex-row h-screen overflow-hidden">

      {/* ════ SIDEBAR ════ */}
      <div className="w-[300px] shrink-0 bg-card border-r border-border flex flex-col overflow-hidden">

        {/* Header */}
        <div className="p-5 border-b border-border">
          <div className="flex items-center gap-2 mb-0.5">
            <Bus className="h-5 w-5 text-primary" />
            <span className="text-base font-bold text-foreground">Shuttle Tracker</span>
          </div>
          <p className="text-xs text-muted-foreground text-right">Assiut University</p>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-2 p-4 border-b border-border">
          <div className="bg-muted/50 rounded-lg p-2.5 text-center">
            <Bus className="h-4 w-4 mx-auto mb-1 text-yellow-500" />
            <div className="text-lg font-bold text-foreground leading-none">{activeCount}</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">Shuttles</div>
          </div>
          <div className="bg-muted/50 rounded-lg p-2.5 text-center">
            <Route className="h-4 w-4 mx-auto mb-1 text-green-500" />
            <div className="text-lg font-bold text-foreground leading-none">{activeRoutes}</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">Active</div>
          </div>
          <div className="bg-muted/50 rounded-lg p-2.5 text-center">
            <Users className="h-4 w-4 mx-auto mb-1 text-blue-500" />
            <div className="text-lg font-bold text-foreground leading-none">{pendingCount}</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">Pending</div>
          </div>
        </div>

        {/* Active route panel */}
        {activeRequest && (
          <div className="p-4 border-b border-border space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Active Route
            </p>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500 flex-shrink-0" />
                <span className="text-xs text-foreground font-medium truncate">
                  From: {stationName(activeRequest.fromId)}
                </span>
              </div>
              <div className="ml-1 text-muted-foreground text-xs">│</div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 flex-shrink-0" />
                <span className="text-xs text-foreground font-medium truncate">
                  To: {stationName(activeRequest.toId)}
                </span>
              </div>
            </div>

            {calcLoading && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Calculating...
              </div>
            )}

            {error && !calcLoading && (
              <Alert className="py-1.5 px-2 border-destructive/40 bg-destructive/10">
                <AlertCircle className="h-3.5 w-3.5 text-destructive" />
                <AlertDescription className="text-xs ml-1">{error}</AlertDescription>
              </Alert>
            )}

            {routePath.length > 0 && !calcLoading && (
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {[
                  { label: 'Distance', value: `${routeCost}m` },
                  { label: 'Stops', value: stopCount },
                  { label: 'Time', value: `${estMinutes} min` },
                ].map(({ label, value }) => (
                  <div
                    key={label}
                    className="bg-muted/50 rounded-md p-1.5 text-center"
                  >
                    <div className="text-xs font-bold text-foreground">{value}</div>
                    <div className="text-[10px] text-muted-foreground">{label}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Requests list */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-foreground flex items-center gap-1">
              User Requests
              {reqLoading && <Loader2 className="h-3 w-3 animate-spin" />}
            </span>
            <Badge variant="secondary" className="text-[10px] px-1.5">
              {requests.length}
            </Badge>
          </div>

          {requests.length === 0 && !reqLoading && (
            <div className="flex items-center justify-center py-10">
              <p className="text-xs text-muted-foreground">No requests yet</p>
            </div>
          )}

          {requests.map(req => {
            const isActive = req.id === activeRequest?.id
            return (
              <button
                key={req.id}
                onClick={() => handleSelect(req)}
                className={[
                  'w-full text-right p-3 rounded-lg transition-colors flex items-center gap-2',
                  isActive
                    ? 'bg-primary/10 border border-primary/40'
                    : 'hover:bg-muted/70 border border-transparent',
                ].join(' ')}
              >
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 justify-end">
                    <span className="text-xs text-foreground font-medium truncate">
                      {stationName(req.fromId)}
                    </span>
                    <MapPin className="h-3 w-3 text-green-500 flex-shrink-0" />
                  </div>
                  <div className="flex items-center gap-1.5 justify-end">
                    <span className="text-xs text-foreground font-medium truncate">
                      {stationName(req.toId)}
                    </span>
                    <Navigation className="h-3 w-3 text-red-500 flex-shrink-0" />
                  </div>
                  <div className="flex items-center justify-end gap-1.5 pt-0.5">
                    <span className="text-[10px] text-muted-foreground">
                      {timeAgo(req.createdAt)}
                    </span>
                    <span className="text-[10px] text-muted-foreground">·</span>
                    <span
                      className={[
                        'text-[10px] font-medium',
                        req.status === 'active'  ? 'text-green-500' :
                        req.status === 'pending' ? 'text-yellow-500' : 'text-muted-foreground',
                      ].join(' ')}
                    >
                      {req.status === 'active' ? 'Active' : req.status === 'pending' ? 'Pending' : 'Done'}
                    </span>
                    <span
                      className={[
                        'w-1.5 h-1.5 rounded-full flex-shrink-0',
                        req.status === 'active'  ? 'bg-green-500' :
                        req.status === 'pending' ? 'bg-yellow-500' : 'bg-muted-foreground',
                      ].join(' ')}
                    />
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              </button>
            )
          })}
        </div>
      </div>

      {/* ════ MAP ════ */}
      <div className="flex-1 relative">

        {/* floating info card */}
        {routePath.length > 0 && !calcLoading && activeRequest && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000] pointer-events-none">
            <Card className="bg-card/95 backdrop-blur-sm shadow-lg border-border">
              <CardContent className="px-4 py-2">
                <p className="text-xs font-semibold text-foreground text-center">
                  {stationName(activeRequest.fromId)}
                  <span className="text-muted-foreground mx-1">←</span>
                  {stationName(activeRequest.toId)}
                </p>
                <p className="text-[10px] text-muted-foreground text-center mt-0.5">
                  {stopCount} stops · {routeCost}m · {estMinutes} min
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* custom zoom control */}
        {mapReady && (
          <div className="absolute top-20 right-4 z-[1000]">
            <div className="flex flex-col rounded-xl overflow-hidden shadow-lg border border-border">
              <button
                onClick={() => mapRef.current?.zoomIn()}
                className="w-10 h-10 bg-card hover:bg-muted flex items-center justify-center text-foreground transition-colors border-b border-border"
                title="Zoom in"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                onClick={() => mapRef.current?.zoomOut()}
                className="w-10 h-10 bg-card hover:bg-muted flex items-center justify-center text-foreground transition-colors"
                title="Zoom out"
              >
                <Minus className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* legend */}
        <div className="absolute bottom-6 left-4 z-[1000]">
          <Card className="bg-card/95 backdrop-blur-sm shadow-lg border-border">
            <CardContent className="px-3 py-2.5 space-y-1.5">
              {[
                { color: '#3b82f6', label: 'Station' },
                { color: '#22c55e', label: 'Start' },
                { color: '#ef4444', label: 'End' },
                { color: '#8b5cf6', label: 'On route' },
              ].map(({ color, label }) => (
                <div key={label} className="flex items-center gap-2 text-[11px] text-foreground">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ background: color }}
                  />
                  {label}
                </div>
              ))}
              <div className="flex items-center gap-2 text-[11px] text-foreground">
                <span className="text-red-500 text-xs leading-none">▲</span>
                Shuttle
              </div>
            </CardContent>
          </Card>
        </div>

        {/* loading overlay */}
        {!mapReady && (
          <div className="absolute inset-0 bg-background flex flex-col items-center justify-center gap-3 z-50">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Loading map...</p>
          </div>
        )}

        {/* floating map controls */}
        <div className="absolute bottom-6 right-6 z-[1000] flex flex-col gap-2">
          {/* Follow Shuttle Button */}
          <button
            onClick={followShuttle}
            className="w-12 h-12 flex items-center justify-center bg-green-600 hover:bg-green-700 text-white rounded-full shadow-lg transition-all border border-green-500/20 hover:scale-105 active:scale-95"
            title="Follow Shuttle"
          >
            <Bus className="h-6 w-6" />
          </button>

          {/* Go to Engineering Button */}
          <button
            onClick={goToEngineering}
            className="w-12 h-12 flex items-center justify-center bg-white hover:bg-slate-100 text-slate-700 rounded-full shadow-lg transition-all border border-slate-200 hover:scale-105 active:scale-95"
            title="Go to Engineering Faculty"
          >
            <MapPin className="h-6 w-6" />
          </button>
        </div>

        <div ref={mapDivRef} className="w-full h-full" />
      </div>
    </div>
  )
}

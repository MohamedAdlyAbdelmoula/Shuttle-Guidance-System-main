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
  Loader2, AlertCircle, ArrowLeft, ArrowDown, Plus, Minus,
} from 'lucide-react'

// ─── Pure Helpers ────────────────────────────────────────────────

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

const calcBearing = (from: [number, number], to: [number, number]): number => {
  const dLng = ((to[1] - from[1]) * Math.PI) / 180
  const lat1 = (from[0] * Math.PI) / 180
  const lat2 = (to[0] * Math.PI) / 180
  const y = Math.sin(dLng) * Math.cos(lat2)
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng)
  return (Math.atan2(y, x) * 180) / Math.PI
}

const makeTriangleIcon = (L: any, bearing: number) => {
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

const inCampus = (lat: number, lng: number) => {
  return lat >= 27.183 && lat <= 27.193 && lng >= 31.165 && lng <= 31.180
}

// ─────────────────────────────────────────────────────────────────

export default function MapClient() {
  const [mapReady, setMapReady]           = useState(false)
  const [activeRequest, setActiveRequest] = useState<ShuttleRequest | null>(null)
  const [routePath, setRoutePath]         = useState<string[]>([])
  const [routeCost, setRouteCost]         = useState(0)
  const [calcLoading, setCalcLoading]     = useState(false)
  const [error, setError]                 = useState('')

  const mapDivRef        = useRef<HTMLDivElement>(null)
  const mapRef           = useRef<any>(null)
  const stationMarkersRef = useRef<Record<string, any>>({})
  const shuttleMarkerRef  = useRef<any>(null)
  const prevShuttlePos   = useRef<Record<string, any>>({})
  const polylineGroupRef = useRef<any[]>([])
  const hasAutoSelected  = useRef(false)

  const { requests, loading: reqLoading } = useShuttleRequests()
  const { shuttles } = useLiveShuttles()

  const stopCount  = Math.max(0, routePath.length - 2)
  const estMinutes = Math.round(routeCost / 60)

  // ── 1. Leaflet Script & CSS Injection ────────────────────────
  useEffect(() => {
    if (document.getElementById('leaflet-css')) { setMapReady(true); return }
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

  // ── 2. Initialize Map ───────────────────────────────────────
  useEffect(() => {
    if (!mapReady || !mapDivRef.current || mapRef.current) return
    const L = (window as any).L

    mapRef.current = L.map(mapDivRef.current, {
      center: [27.18725, 31.17010],
      zoom: 17,
      zoomControl: false,
      maxBounds: [[27.180, 31.162], [27.196, 31.182]],
      maxBoundsViscosity: 0.8,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19,
    }).addTo(mapRef.current)

    // Render stations
    STATIONS.forEach(station => {
      const m = L.circleMarker([station.lat, station.lng], {
        radius: 7,
        color: '#3b82f6',
        fillColor: 'white',
        fillOpacity: 1,
        weight: 2.5,
      })
        .addTo(mapRef.current)
        .bindTooltip(station.name, {
          permanent: false,
          direction: 'top',
          className: 'leaflet-tooltip-custom',
        })
      stationMarkersRef.current[station.id] = m
    })

    return () => {
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
    }
  }, [mapReady])

  // ── 3. Render live shuttle ──────────────────────────────────
  useEffect(() => {
    if (!mapRef.current || !mapReady) return
    const L = (window as any).L
    const map = mapRef.current

    const shuttle = shuttles[0]
    if (shuttle && inCampus(shuttle.lat, shuttle.lng)) {
      const cur: [number, number] = [shuttle.lat, shuttle.lng]
      const prev = prevShuttlePos.current['shuttle']
      let bearing = 0
      if (prev && (prev[0] !== cur[0] || prev[1] !== cur[1])) {
        bearing = calcBearing(prev, cur)
        prevShuttlePos.current['bearing'] = bearing
      } else if (prevShuttlePos.current['bearing'] !== undefined) {
        bearing = prevShuttlePos.current['bearing']
      }

      if (shuttleMarkerRef.current) {
        shuttleMarkerRef.current.setLatLng(cur)
        shuttleMarkerRef.current.setIcon(makeTriangleIcon(L, bearing))
      } else {
        shuttleMarkerRef.current = L.marker(cur, {
          icon: makeTriangleIcon(L, bearing),
        }).addTo(map)
          .bindTooltip("Shuttle", { permanent: false, direction: 'top' })
      }
      prevShuttlePos.current['shuttle'] = cur
    } else {
      if (shuttleMarkerRef.current) {
        shuttleMarkerRef.current.remove()
        shuttleMarkerRef.current = null
      }
    }
  }, [shuttles, mapReady])

  // ── 4. Draw Route ───────────────────────────────────────────
  const drawRoute = useCallback((path: string[], fromId: string, toId: string) => {
    if (!mapRef.current) return
    const L = (window as any).L
    const map = mapRef.current

    // Clear old layers
    polylineGroupRef.current.forEach(layer => layer.remove())
    polylineGroupRef.current = []

    const latlngs = pathToLatLng(path)
    if (latlngs.length < 2) return

    // Draw main route polyline
    const polyline = L.polyline(latlngs, {
      color: '#60a5fa',
      weight: 5,
      opacity: 0.9,
    }).addTo(map)
    polylineGroupRef.current.push(polyline)

    // Draw circle markers for intermediate path points
    latlngs.forEach(([lat, lng]) => {
      const dot = L.circleMarker([lat, lng], {
        radius: 5,
        color: '#60a5fa',
        fillColor: 'white',
        fillOpacity: 1,
        weight: 2,
      }).addTo(map)
      polylineGroupRef.current.push(dot)
    })

    // Reset and apply colored markers
    STATIONS.forEach(s => {
      stationMarkersRef.current[s.id]?.setStyle({
        color: '#3b82f6',
      })
    })

    path.forEach((id, i) => {
      const marker = stationMarkersRef.current[id]
      if (!marker) return
      if (id === fromId) {
        marker.setStyle({ color: '#22c55e' })
      } else if (id === toId) {
        marker.setStyle({ color: '#ef4444' })
      } else {
        marker.setStyle({ color: '#8b5cf6' })
      }
    })
  }, [])

  // ── 5. Calculate Route API call ──────────────────────────────
  const calcRoute = useCallback(async (req: ShuttleRequest) => {
    if (!mapRef.current) return
    setCalcLoading(true)
    setError('')

    const startNode = NODES.find(n => n.id === req.fromId)
    const goalNode  = NODES.find(n => n.id === req.toId)

    if (!startNode || !goalNode) {
      setError('Station not found')
      setCalcLoading(false)
      return
    }

    try {
      const res = await fetch('/api/calculate-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          start: startNode,
          goal:  goalNode,
          nodes: NODES,
          edges: EDGES,
        }),
      })
      const data = await res.json()

      if (!data.success) {
        setError('No route between stations')
        return
      }

      setRoutePath(data.path)
      setRouteCost(data.cost)
      drawRoute(data.path, req.fromId, req.toId)

      if (polylineGroupRef.current.length > 0) {
        const L = (window as any).L
        const group = L.featureGroup(polylineGroupRef.current)
        mapRef.current.fitBounds(group.getBounds(), { padding: [60, 60] })
      }
    } catch {
      setError('Route calculation error')
    } finally {
      setCalcLoading(false)
    }
  }, [drawRoute])

  // ── 6. Trigger calcRoute on activeRequest change ──────────────
  useEffect(() => {
    if (activeRequest && mapReady) {
      calcRoute(activeRequest)
    }
  }, [activeRequest, mapReady, calcRoute])

  // ── 7. Auto-select active/pending request on load ───────────
  useEffect(() => {
    if (hasAutoSelected.current || requests.length === 0 || !mapReady) return
    const pick =
      requests.find(r => r.status === 'active') ??
      requests.find(r => r.status === 'pending') ??
      requests[0]
    if (pick) {
      hasAutoSelected.current = true
      setActiveRequest(pick)
    }
  }, [requests, mapReady])

  return (
    <div className="h-screen w-full relative overflow-hidden">
      <style>{`
        .leaflet-tooltip-custom {
          background-color: hsl(var(--card)) !important;
          color: hsl(var(--foreground)) !important;
          border: 1px solid hsl(var(--border)) !important;
          border-radius: var(--radius) !important;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1) !important;
          font-size: 11px !important;
          font-weight: 500 !important;
          padding: 4px 8px !important;
        }
      `}</style>

      {/* TOP-LEFT STATS CARD */}
      <Card className="absolute top-4 left-4 z-[1000] bg-card/90 backdrop-blur-sm shadow-md border-border p-3 w-64 pointer-events-auto">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-2">
            <Bus className="h-5 w-5 text-primary" />
            <span className="font-bold text-sm">Shuttle Tracker</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
            </span>
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-primary/10 text-primary border-none">
              Live
            </Badge>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground mb-3 text-right">Assiut University</p>
        <div className="text-xs font-medium">
          {shuttles[0] ? (
            <span className="text-green-600 dark:text-green-400 flex items-center gap-1 justify-end">
              Shuttle online 🚌
            </span>
          ) : (
            <span className="text-muted-foreground flex items-center gap-1 justify-end">
              No shuttle 🚌
            </span>
          )}
        </div>
      </Card>

      {/* TOP-RIGHT ACTIVE ROUTE CARD */}
      {activeRequest && (
        <Card className="absolute top-4 right-4 z-[1000] bg-card/90 backdrop-blur-sm shadow-md border-border p-3 min-w-[220px] max-w-[300px] pointer-events-auto text-right">
          <p className="text-[11px] text-muted-foreground mb-2">Active Route</p>
          <div className="space-y-1.5 mb-2.5">
            <div className="flex items-center gap-2 justify-end">
              <span className="text-xs font-medium truncate">From: {stationName(activeRequest.fromId)}</span>
              <span className="w-2 h-2 rounded-full bg-green-500 shrink-0" />
            </div>
            <div className="flex justify-end mr-1 text-muted-foreground/50">
              <ArrowDown className="h-3.5 w-3.5" />
            </div>
            <div className="flex items-center gap-2 justify-end">
              <span className="text-xs font-medium truncate">To: {stationName(activeRequest.toId)}</span>
              <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
            </div>
          </div>

          {calcLoading && (
            <div className="flex items-center gap-2 justify-end text-xs text-muted-foreground">
              <span>Calculating route...</span>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            </div>
          )}

          {error && !calcLoading && (
            <p className="text-xs text-red-500 text-right">{error}</p>
          )}

          {routePath.length > 0 && !calcLoading && (
            <div className="border-t border-border/60 pt-2 flex flex-row-reverse justify-between text-[11px] text-muted-foreground gap-2">
              <span>📏 {routeCost} m</span>
              <span>🟣 {stopCount} stops</span>
              <span>⏱️ {estMinutes} min</span>
            </div>
          )}
        </Card>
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

      {/* BOTTOM-RIGHT FLOATING REQUESTS LIST */}
      <Card className="absolute bottom-6 right-4 z-[1000] bg-card/90 backdrop-blur-sm shadow-md border-border w-72 max-h-[250px] flex flex-col pointer-events-auto">
        <div className="p-2.5 border-b border-border/60 flex items-center justify-between text-xs font-semibold text-foreground">
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
            {requests.length}
          </Badge>
          <span className="text-right">User Requests</span>
        </div>
        <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {requests.length === 0 && !reqLoading && (
            <p className="text-xs text-muted-foreground text-center py-6">No requests yet</p>
          )}
          {requests.map(req => {
            const isActive = req.id === activeRequest?.id
            return (
              <button
                key={req.id}
                onClick={() => setActiveRequest(req)}
                className={[
                  'w-full text-right p-2 rounded-md transition-colors text-xs flex items-center gap-2 justify-between border',
                  isActive
                    ? 'bg-primary/10 border-primary/30'
                    : 'hover:bg-muted/50 border-transparent',
                ].join(' ')}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className={[
                      'text-[9px] font-medium px-1.5 py-0.5 rounded-full border',
                      req.status === 'active' ? 'bg-green-500/10 text-green-600 border-green-500/20' :
                      req.status === 'pending' ? 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20' :
                      'bg-muted text-muted-foreground border-transparent',
                    ].join(' ')}
                  >
                    {req.status === 'active' ? 'Active' : req.status === 'pending' ? 'Pending' : 'Done'}
                  </span>
                  <span className="text-[9px] text-muted-foreground">{timeAgo(req.createdAt)}</span>
                </div>
                <span className="font-medium text-foreground truncate max-w-[150px]">
                  {stationName(req.fromId)} ← {stationName(req.toId)}
                </span>
              </button>
            )
          })}
        </div>
      </Card>

      {/* BOTTOM-LEFT LEGEND CARD */}
      <Card className="absolute bottom-6 left-4 z-[1000] bg-card/90 backdrop-blur-sm shadow-md border-border p-3 pointer-events-auto">
        <div className="space-y-1.5">
          {[
            { color: '#3b82f6', label: 'Station' },
            { color: '#22c55e', label: 'Start' },
            { color: '#ef4444', label: 'End' },
            { color: '#8b5cf6', label: 'On route' },
          ].map(({ color, label }) => (
            <div key={label} className="flex items-center justify-end gap-2 text-[11px] text-foreground">
              <span>{label}</span>
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
            </div>
          ))}
          <div className="flex items-center justify-end gap-2 text-[11px] text-foreground">
            <span>Shuttle</span>
            <span className="text-red-500 text-xs font-bold leading-none shrink-0">▲</span>
          </div>
        </div>
      </Card>

      {/* LOADING OVERLAY */}
      {!mapReady && (
        <div className="absolute inset-0 bg-background flex flex-col items-center justify-center gap-3 z-[2000]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading map...</p>
        </div>
      )}

      {/* Leaflet map container */}
      <div ref={mapDivRef} className="w-full h-full" />
    </div>
  )
}

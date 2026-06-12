'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { STATIONS, NODES, EDGES } from '@/lib/university-graph'
import { useShuttleRequests, ShuttleRequest } from '@/hooks/useShuttleRequests'
import { useLiveShuttles } from '@/hooks/useLiveShuttles'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Bus, MapPin, Clock, Navigation, RefreshCw, Loader2, AlertCircle } from 'lucide-react'

/* ─── types ─── */
interface RouteInfo {
  fromId: string
  toId: string
  polyline: [number, number][]
  distance: number
  duration: number
  stops: string[]
}

declare global {
  interface Window {
    L: any
  }
}

/* ─── helpers ─── */
function statusColor(s: string) {
  if (s === 'active')  return 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
  if (s === 'pending') return 'bg-amber-500/15 text-amber-600 border-amber-500/30'
  return 'bg-slate-500/15 text-slate-500 border-slate-500/30'
}

function getStation(id: string) {
  return STATIONS.find(s => s.id === id)
}

function fmtTime(secs: number) {
  const m = Math.round(secs / 60)
  return m < 1 ? '<1 min' : `${m} min`
}

function fmtDist(m: number) {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`
}

function timeAgo(ts: number) {
  const s = Math.floor((Date.now() - ts) / 1000)
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  return `${Math.floor(s / 3600)}h ago`
}

/* ─── animate polyline draw ─── */
function animatePolyline(L: any, map: any, points: [number, number][], color: string, onDone?: () => void) {
  let i = 1
  const drawn: any[] = []
  function step() {
    if (i >= points.length) { onDone?.(); return }
    const seg = L.polyline([points[i - 1], points[i]], { color, weight: 5, opacity: 0.9 }).addTo(map)
    drawn.push(seg)
    i++
    setTimeout(step, 30)
  }
  step()
  return drawn
}

/* ═══════════════════════════════════════════════════════════════
   Main Component
═══════════════════════════════════════════════════════════════ */
export default function AdminMapClient() {
  const mapRef        = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<any>(null)
  const markersRef    = useRef<any[]>([])
  const routeLayersRef = useRef<any[]>([])
  const shuttleMarkersRef = useRef<Map<string, any>>(new Map())
  const leafletReady  = useRef(false)

  const { requests, loading: reqLoading, error: reqError } = useShuttleRequests()
  const { shuttles, loading: sLoading } = useLiveShuttles()

  const [selectedReqId, setSelectedReqId] = useState<string | null>(null)
  const [routeInfo, setRouteInfo]         = useState<RouteInfo | null>(null)
  const [routeLoading, setRouteLoading]   = useState(false)
  const [routeError, setRouteError]       = useState<string | null>(null)
  const [leafletLoaded, setLeafletLoaded] = useState(false)

  /* ── stats ── */
  const activeCount  = requests.filter(r => r.status === 'active').length
  const pendingCount = requests.filter(r => r.status === 'pending').length

  /* ── load Leaflet via CDN ── */
  useEffect(() => {
    if (leafletReady.current) return
    leafletReady.current = true

    const cssLink = document.createElement('link')
    cssLink.rel  = 'stylesheet'
    cssLink.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
    document.head.appendChild(cssLink)

    const script = document.createElement('script')
    script.src   = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    script.onload = () => setLeafletLoaded(true)
    document.head.appendChild(script)
  }, [])

  /* ── init map ── */
  useEffect(() => {
    if (!leafletLoaded || !mapRef.current || mapInstanceRef.current) return
    const L = window.L

    const map = L.map(mapRef.current, { zoomControl: true }).setView([27.1783, 31.1728], 16)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)
    mapInstanceRef.current = map

    /* station markers */
    STATIONS.forEach((s) => {
      const icon = L.divIcon({
        className: '',
        html: `<div style="
          width:14px;height:14px;border-radius:50%;
          background:#3b82f6;border:2px solid #fff;
          box-shadow:0 0 6px rgba(59,130,246,.6);
        "></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      })
      const m = L.marker([s.lat, s.lng], { icon })
        .bindTooltip(`<b>${s.name}</b><br/><span style="font-size:11px;color:#64748b">${s.id}</span>`, {
          direction: 'top', offset: [0, -10],
        })
        .addTo(map)
      markersRef.current.push({ id: s.id, marker: m })
    })

    return () => { map.remove(); mapInstanceRef.current = null }
  }, [leafletLoaded])

  /* ── update shuttle markers ── */
  useEffect(() => {
    if (!mapInstanceRef.current || !leafletLoaded) return
    const L   = window.L
    const map = mapInstanceRef.current
    const current = shuttleMarkersRef.current

    shuttles.forEach((s) => {
      const html = `<div style="font-size:26px;line-height:1;filter:drop-shadow(0 2px 4px rgba(0,0,0,.4));
        animation:pulse-bus 1.5s ease-in-out infinite;">🚌</div>`
      const icon = L.divIcon({ className: '', html, iconSize: [32, 32], iconAnchor: [16, 24] })

      if (current.has(s.user_id)) {
        current.get(s.user_id).setLatLng([s.lat, s.lng])
      } else {
        const m = L.marker([s.lat, s.lng], { icon })
          .bindTooltip(`Shuttle: ${s.user_id.slice(0, 8)}…`, { direction: 'top' })
          .addTo(map)
        current.set(s.user_id, m)
      }
    })

    // remove stale
    current.forEach((m, id) => {
      if (!shuttles.find(s => s.user_id === id)) {
        m.remove(); current.delete(id)
      }
    })
  }, [shuttles, leafletLoaded])

  /* ── fetch & draw route ── */
  const drawRoute = useCallback(async (req: ShuttleRequest) => {
    if (!mapInstanceRef.current || !leafletLoaded) return
    const L   = window.L
    const map = mapInstanceRef.current

    const fromSt = getStation(req.fromId)
    const toSt   = getStation(req.toId)
    if (!fromSt || !toSt) return

    // clear previous route
    routeLayersRef.current.forEach(l => l.remove())
    routeLayersRef.current = []

    // reset station marker colours
    markersRef.current.forEach(({ id, marker }) => {
      const blue = `width:14px;height:14px;border-radius:50%;background:#3b82f6;border:2px solid #fff;box-shadow:0 0 6px rgba(59,130,246,.6);`
      marker.setIcon(L.divIcon({ className: '', html: `<div style="${blue}"></div>`, iconSize:[14,14], iconAnchor:[7,7] }))
      marker.closeTooltip()
    })

    setRouteLoading(true)
    setRouteError(null)

    try {
      const res = await fetch('/api/calculate-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originLat: fromSt.lat, originLng: fromSt.lng,
          destLat:   toSt.lat,   destLng:   toSt.lng,
          start: req.fromId, goal: req.toId,
          nodes: NODES, edges: EDGES,
        }),
      })
      const json = await res.json()

      let polyline: [number, number][]
      let distance = 0
      let duration = 0

      if (json?.data?.polyline?.length) {
        polyline = json.data.polyline
        distance = json.data.distance ?? 0
        duration = json.data.duration ?? 0
      } else {
        // fallback: straight line between stations
        polyline = [[fromSt.lat, fromSt.lng], [toSt.lat, toSt.lng]]
        distance = Math.sqrt((toSt.lat - fromSt.lat) ** 2 + (toSt.lng - fromSt.lng) ** 2) * 111_000
        duration = (distance / 30) * 3.6
      }

      /* gray background polyline */
      const bgLine = L.polyline(polyline, { color: '#94a3b8', weight: 8, opacity: 0.4 }).addTo(map)
      routeLayersRef.current.push(bgLine)

      /* animated blue draw */
      const animated = animatePolyline(L, map, polyline, '#3b82f6')
      routeLayersRef.current.push(...animated)

      /* highlight from (green), to (red) */
      const makePin = (color: string, label: string) => L.divIcon({
        className: '',
        html: `<div style="width:18px;height:18px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 0 8px ${color}88;"></div>`,
        iconSize: [18, 18], iconAnchor: [9, 9],
      })

      markersRef.current.forEach(({ id, marker }) => {
        if (id === req.fromId) marker.setIcon(makePin('#22c55e', 'From'))
        else if (id === req.toId) marker.setIcon(makePin('#ef4444', 'To'))
      })

      map.fitBounds(L.latLngBounds(polyline), { padding: [40, 40] })

      // collect intermediate stops (stations near polyline within ~200m)
      const stops = STATIONS.filter(s => {
        if (s.id === req.fromId || s.id === req.toId) return false
        return polyline.some(([plat, plng]) => {
          const d = Math.sqrt((s.lat - plat) ** 2 + (s.lng - plng) ** 2) * 111_000
          return d < 200
        })
      })

      stops.forEach(s => {
        markersRef.current.find(m => m.id === s.id)?.marker.setIcon(
          makePin('#a855f7', 'Stop')
        )
      })

      setRouteInfo({
        fromId: req.fromId, toId: req.toId,
        polyline, distance, duration,
        stops: stops.map(s => s.name),
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Route calculation failed'
      setRouteError(msg)
    } finally {
      setRouteLoading(false)
    }
  }, [leafletLoaded])

  /* ── auto-select newest active/pending request ── */
  useEffect(() => {
    const top = requests.find(r => r.status === 'active' || r.status === 'pending')
    if (top && top.id !== selectedReqId) {
      setSelectedReqId(top.id)
      drawRoute(top)
    }
  }, [requests]) // eslint-disable-line react-hooks/exhaustive-deps

  function handleSelectRequest(req: ShuttleRequest) {
    setSelectedReqId(req.id)
    drawRoute(req)
  }

  const selectedReq = requests.find(r => r.id === selectedReqId)

  const goToEngineering = useCallback(() => {
    if (!mapInstanceRef.current) return
    mapInstanceRef.current.flyTo([27.18760, 31.17228], 17, {
      animate: true,
      duration: 1.5,
    })
  }, [])

  const followShuttle = useCallback(() => {
    if (!mapInstanceRef.current || shuttles.length === 0) return
    const activeShuttle = shuttles[0]
    mapInstanceRef.current.flyTo([activeShuttle.lat, activeShuttle.lng], 18, {
      animate: true,
      duration: 1.5,
    })
  }, [shuttles])

  return (
    <>
      {/* pulse animation keyframes */}
      <style>{`
        @keyframes pulse-bus {
          0%,100%{transform:scale(1);}
          50%{transform:scale(1.15);}
        }
      `}</style>

      <div style={{ display: 'flex', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
        {/* ── SIDEBAR ── */}
        <div style={{
          width: 300, minWidth: 300, overflowY: 'auto',
          borderRight: '1px solid hsl(var(--border))',
          background: 'hsl(var(--background))',
          display: 'flex', flexDirection: 'column', gap: 0,
        }}>
          {/* Stats */}
          <div style={{ padding: '16px 12px 8px' }}>
            <h2 style={{ fontWeight: 700, fontSize: 15, marginBottom: 10, color: 'hsl(var(--foreground))' }}>
              🗺️ Live Map
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
              {[
                { label: 'Shuttles', value: sLoading ? '…' : shuttles.length, icon: <Bus size={13}/>, color: '#3b82f6' },
                { label: 'Active',   value: activeCount,  icon: <Navigation size={13}/>, color: '#22c55e' },
                { label: 'Pending',  value: pendingCount, icon: <Clock size={13}/>,      color: '#f59e0b' },
              ].map(stat => (
                <div key={stat.label} style={{
                  background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))',
                  borderRadius: 8, padding: '8px 6px', textAlign: 'center',
                }}>
                  <div style={{ color: stat.color, display:'flex', justifyContent:'center', marginBottom:2 }}>
                    {stat.icon}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 18, color: 'hsl(var(--foreground))' }}>
                    {stat.value}
                  </div>
                  <div style={{ fontSize: 10, color: 'hsl(var(--muted-foreground))' }}>{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Route Info */}
          {(routeLoading || routeInfo || routeError) && (
            <div style={{ padding: '0 12px 8px' }}>
              <Card className="border-border bg-card">
                <CardHeader style={{ padding: '10px 12px 4px' }}>
                  <CardTitle style={{ fontSize: 13, color: 'hsl(var(--foreground))' }}>
                    Active Route
                  </CardTitle>
                </CardHeader>
                <CardContent style={{ padding: '0 12px 10px' }}>
                  {routeLoading && (
                    <div style={{ display:'flex', alignItems:'center', gap:6, color:'hsl(var(--muted-foreground))', fontSize:13 }}>
                      <Loader2 size={14} className="animate-spin"/> Calculating…
                    </div>
                  )}
                  {routeError && (
                    <Alert className="border-destructive/50 bg-destructive/10" style={{ padding:'8px 10px' }}>
                      <AlertCircle size={13} className="text-destructive" />
                      <AlertDescription style={{ fontSize:12 }}>{routeError}</AlertDescription>
                    </Alert>
                  )}
                  {routeInfo && !routeLoading && (
                    <div style={{ fontSize: 12, display:'flex', flexDirection:'column', gap:5 }}>
                      <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                        <span style={{ width:10, height:10, borderRadius:'50%', background:'#22c55e', display:'inline-block' }}/>
                        <span style={{ color:'hsl(var(--foreground))', fontWeight:500 }}>
                          {getStation(routeInfo.fromId)?.name}
                        </span>
                      </div>
                      <div style={{ marginLeft:4, color:'hsl(var(--muted-foreground))', fontSize:11 }}>↓</div>
                      <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                        <span style={{ width:10, height:10, borderRadius:'50%', background:'#ef4444', display:'inline-block' }}/>
                        <span style={{ color:'hsl(var(--foreground))', fontWeight:500 }}>
                          {getStation(routeInfo.toId)?.name}
                        </span>
                      </div>
                      <div style={{ display:'flex', gap:8, marginTop:4 }}>
                        <span style={{ color:'hsl(var(--muted-foreground))' }}>📏 {fmtDist(routeInfo.distance)}</span>
                        <span style={{ color:'hsl(var(--muted-foreground))' }}>⏱ {fmtTime(routeInfo.duration)}</span>
                      </div>
                      {routeInfo.stops.length > 0 && (
                        <div style={{ color:'hsl(var(--muted-foreground))' }}>
                          🟣 {routeInfo.stops.length} stop{routeInfo.stops.length > 1 ? 's' : ''}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Legend */}
          <div style={{ padding: '0 12px 8px' }}>
            <div style={{ fontSize:11, color:'hsl(var(--muted-foreground))', display:'flex', flexWrap:'wrap', gap:8 }}>
              {[
                { color:'#22c55e', label:'From' },
                { color:'#ef4444', label:'To' },
                { color:'#a855f7', label:'Stop' },
                { color:'#3b82f6', label:'Station' },
              ].map(l => (
                <span key={l.label} style={{ display:'flex', alignItems:'center', gap:3 }}>
                  <span style={{ width:9, height:9, borderRadius:'50%', background:l.color, display:'inline-block' }}/>
                  {l.label}
                </span>
              ))}
            </div>
          </div>

          {/* Requests list */}
          <div style={{ padding: '0 12px 6px', flex:1 }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
              <span style={{ fontSize:13, fontWeight:600, color:'hsl(var(--foreground))' }}>
                Requests {reqLoading && <Loader2 size={12} className="inline animate-spin ml-1"/>}
              </span>
              <span style={{ fontSize:11, color:'hsl(var(--muted-foreground))' }}>{requests.length} total</span>
            </div>

            {reqError && (
              <Alert className="border-destructive/50 bg-destructive/10 mb-2" style={{ padding:'6px 8px' }}>
                <AlertCircle size={12} className="text-destructive"/>
                <AlertDescription style={{ fontSize:11 }}>{reqError}</AlertDescription>
              </Alert>
            )}

            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {requests.length === 0 && !reqLoading && (
                <div style={{ fontSize:12, color:'hsl(var(--muted-foreground))', textAlign:'center', padding:'24px 0' }}>
                  No requests yet
                </div>
              )}
              {requests.map(req => {
                const from = getStation(req.fromId)
                const to   = getStation(req.toId)
                const isSelected = req.id === selectedReqId
                return (
                  <button
                    key={req.id}
                    onClick={() => handleSelectRequest(req)}
                    style={{
                      textAlign:'left', width:'100%', padding:'8px 10px',
                      borderRadius:8, cursor:'pointer',
                      border: isSelected
                        ? '1.5px solid hsl(var(--primary))'
                        : '1px solid hsl(var(--border))',
                      background: isSelected
                        ? 'hsl(var(--primary)/0.08)'
                        : 'hsl(var(--card))',
                      transition:'all .15s',
                    }}
                  >
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:4 }}>
                      <span style={{ fontSize:11, fontWeight:600, color:'hsl(var(--foreground))' }}>
                        {from?.name ?? req.fromId}
                        <span style={{ color:'hsl(var(--muted-foreground))', fontWeight:400 }}> → </span>
                        {to?.name ?? req.toId}
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full border font-medium ${statusColor(req.status)}`}>
                        {req.status}
                      </span>
                    </div>
                    <div style={{ fontSize:10, color:'hsl(var(--muted-foreground))' }}>
                      {timeAgo(req.createdAt)} · {req.userId.slice(0, 8)}…
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* ── MAP ── */}
        <div style={{ flex:1, position:'relative' }}>
          {!leafletLoaded && (
            <div style={{
              position:'absolute', inset:0, display:'flex', flexDirection:'column',
              alignItems:'center', justifyContent:'center',
              background:'hsl(var(--background))', zIndex:10, gap:12,
            }}>
              <Loader2 size={32} className="animate-spin text-primary"/>
              <p style={{ color:'hsl(var(--muted-foreground))', fontSize:14 }}>Loading map…</p>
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

          <div ref={mapRef} style={{ width:'100%', height:'100%' }} />
        </div>
      </div>
    </>
  )
}

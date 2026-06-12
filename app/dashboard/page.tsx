'use client'

import { useState, useEffect } from 'react'
import {
  collection, getDocs, query, where, Timestamp,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Bus, Users, Calendar, MapPin } from 'lucide-react'
import Link from 'next/link'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'

/* ═══════════════════ Analytics Data ═══════════════════ */
const capacityData = [
  { day: 'Mon', utilization: 75 },
  { day: 'Tue', utilization: 82 },
  { day: 'Wed', utilization: 68 },
  { day: 'Thu', utilization: 88 },
  { day: 'Fri', utilization: 92 },
  { day: 'Sat', utilization: 45 },
  { day: 'Sun', utilization: 38 },
]

const routeDistribution = [
  { name: 'North Campus', value: 28, color: '#06b6d4' },
  { name: 'South Campus', value: 24, color: '#0891b2' },
  { name: 'Medical Center', value: 19, color: '#06d6a0' },
  { name: 'Athletic Complex', value: 16, color: '#0ea5e9' },
  { name: 'Library', value: 13, color: '#6366f1' },
]

const bookingsByRoute = [
  { route: 'Route A', bookings: 345 },
  { route: 'Route B', bookings: 289 },
  { route: 'Route C', bookings: 401 },
  { route: 'Route D', bookings: 198 },
  { route: 'Route E', bookings: 234 },
]

const topRoutes = [
  { route: 'Athletic Complex', onTime: '97.2%', trips: 124 },
  { route: 'North Campus',     onTime: '95.8%', trips: 156 },
  { route: 'Medical Center',   onTime: '93.5%', trips: 108 },
  { route: 'South Campus',     onTime: '92.1%', trips: 142 },
]

const tooltipStyle = {
  backgroundColor: 'hsl(var(--card))',
  border: '1px solid hsl(var(--border))',
  borderRadius: '8px',
  color: 'hsl(var(--foreground))',
}

/* ═══════════════════ Component ═══════════════════ */
export default function DashboardPage() {
  const [loading, setLoading]             = useState(true)
  const [totalBuses, setTotalBuses]       = useState(0)
  const [activePassengers, setActivePassengers] = useState(0)
  const [activeRoutes, setActiveRoutes]   = useState(0)
  const [tripsToday, setTripsToday]       = useState(0)

  useEffect(() => {
    async function fetchDashboardData() {
      setLoading(true)
      try {
        const shuttlesSnap = await getDocs(collection(db, 'shuttles'))
        setTotalBuses(shuttlesSnap.size)

        const passengersSnap = await getDocs(
          query(collection(db, 'users'),
            where('role', '==', 'passenger'),
            where('status', '==', 'active'))
        )
        setActivePassengers(passengersSnap.size)

        const routesSnap = await getDocs(
          query(collection(db, 'routes'), where('isActive', '==', true))
        )
        setActiveRoutes(routesSnap.size)

        const todayStart = new Date()
        todayStart.setHours(0, 0, 0, 0)
        const todayEnd = new Date()
        todayEnd.setHours(23, 59, 59, 999)
        const tripsTodaySnap = await getDocs(
          query(collection(db, 'trips'),
            where('createdAt', '>=', Timestamp.fromDate(todayStart)),
            where('createdAt', '<=', Timestamp.fromDate(todayEnd)))
        )
        setTripsToday(tripsTodaySnap.size)
      } catch (err) {
        console.error('Dashboard fetch error:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchDashboardData()
  }, [])

  const stats = [
    { title: 'Total Buses',        value: totalBuses,        icon: Bus,      href: '/buses' },
    { title: 'Active Passengers',  value: activePassengers,  icon: Users,    href: '/students' },
    { title: 'Routes Operating',   value: activeRoutes,      icon: MapPin,   href: '/routes' },
    { title: 'Trips Today',        value: tripsToday,        icon: Calendar, href: '/trips' },
  ]

  return (
    <div className="flex flex-col h-full">
      <div className="space-y-8 p-6 overflow-y-auto flex-1">
          {/* Header */}
          <div>
            <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
            <p className="text-muted-foreground">Welcome back! Here&apos;s what&apos;s happening today.</p>
          </div>

          {/* Stats Grid */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat) => {
              const Icon = stat.icon
              return (
                <Link key={stat.title} href={stat.href}>
                  <Card className="border-border bg-card hover:bg-card/80 transition-colors cursor-pointer">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium text-foreground">{stat.title}</CardTitle>
                      <Icon className="h-4 w-4 text-primary" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-foreground">
                        {loading ? '—' : stat.value.toLocaleString()}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </div>

          {/* Charts row 1 */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="text-foreground">Capacity Utilization</CardTitle>
                <CardDescription>Average seat usage percentage</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={capacityData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="day" className="fill-muted-foreground" fontSize={12} />
                    <YAxis className="fill-muted-foreground" fontSize={12} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line type="monotone" dataKey="utilization" stroke="#06b6d4" strokeWidth={2}
                      dot={{ fill: '#06b6d4', r: 5 }} activeDot={{ r: 7 }} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="text-foreground">Bookings by Route</CardTitle>
                <CardDescription>Distribution of bookings across routes</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={bookingsByRoute}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="route" className="fill-muted-foreground" fontSize={12} />
                    <YAxis className="fill-muted-foreground" fontSize={12} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="bookings" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Charts row 2 */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="text-foreground">Route Distribution</CardTitle>
                <CardDescription>Trips per route this week</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie data={routeDistribution} cx="50%" cy="50%" labelLine={false}
                      label={({ name, value }) => `${name}: ${value}`}
                      outerRadius={80} fill="#8884d8" dataKey="value">
                      {routeDistribution.map((entry, i) => (
                        <Cell key={`cell-${i}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <div className="lg:col-span-2 space-y-4">
              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle className="text-foreground">Top Performing Routes</CardTitle>
                  <CardDescription>By on-time performance</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {topRoutes.map((route) => (
                      <div key={route.route}
                        className="flex items-center justify-between rounded-lg border border-border/50 p-3 hover:bg-sidebar-accent transition-colors">
                        <div>
                          <p className="font-medium text-foreground">{route.route}</p>
                          <p className="text-xs text-muted-foreground">{route.trips} trips</p>
                        </div>
                        <div className="text-right">
                          <p className="font-medium text-primary">{route.onTime}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
    </div>
  )
}

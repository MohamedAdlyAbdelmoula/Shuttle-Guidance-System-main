'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Navigation, Plus, Search, CheckCircle, AlertTriangle, Clock } from 'lucide-react'

const trips = [
  {
    id: 1,
    route: 'North Campus',
    bus: 'BUS-001',
    departure: '06:00 AM',
    arrival: '06:45 AM',
    driver: 'John Smith',
    passengers: 42,
    capacity: 50,
    status: 'completed',
    date: 'Mar 3, 2024',
  },
  {
    id: 2,
    route: 'South Campus',
    bus: 'BUS-002',
    departure: '07:00 AM',
    arrival: '07:52 AM',
    driver: 'Maria Garcia',
    passengers: 38,
    capacity: 45,
    status: 'completed',
    date: 'Mar 3, 2024',
  },
  {
    id: 3,
    route: 'Medical Center',
    bus: 'BUS-004',
    departure: '08:30 AM',
    arrival: '08:58 AM',
    driver: 'Ahmed Hassan',
    passengers: 48,
    capacity: 50,
    status: 'in-progress',
    date: 'Mar 3, 2024',
  },
  {
    id: 4,
    route: 'Library Shuttle',
    bus: 'BUS-005',
    departure: '09:00 AM',
    arrival: '09:18 AM',
    driver: 'Lisa Zhang',
    passengers: 35,
    capacity: 45,
    status: 'scheduled',
    date: 'Mar 3, 2024',
  },
  {
    id: 5,
    route: 'Athletic Complex',
    bus: 'BUS-006',
    departure: '10:00 AM',
    arrival: '10:38 AM',
    driver: 'Carlos Mendez',
    passengers: 0,
    capacity: 50,
    status: 'scheduled',
    date: 'Mar 3, 2024',
  },
  {
    id: 6,
    route: 'North Campus',
    bus: 'BUS-001',
    departure: '07:30 AM',
    arrival: '08:15 AM',
    driver: 'John Smith',
    passengers: 44,
    capacity: 50,
    status: 'completed',
    date: 'Mar 3, 2024',
  },
  {
    id: 7,
    route: 'Dormitory Loop',
    bus: 'BUS-003',
    departure: '09:30 AM',
    arrival: '09:54 AM',
    driver: 'N/A',
    passengers: 0,
    capacity: 50,
    status: 'cancelled',
    date: 'Mar 3, 2024',
  },
  {
    id: 8,
    route: 'Airport Shuttle',
    bus: 'BUS-002',
    departure: '02:00 PM',
    arrival: '03:25 PM',
    driver: 'Maria Garcia',
    passengers: 0,
    capacity: 45,
    status: 'scheduled',
    date: 'Mar 3, 2024',
  },
]

const statusColors = {
  completed: 'bg-primary text-primary-foreground',
  'in-progress': 'bg-blue-500/20 text-blue-400',
  scheduled: 'bg-yellow-500/20 text-yellow-400',
  cancelled: 'bg-red-500/20 text-red-400',
}

const statusIcons = {
  completed: CheckCircle,
  'in-progress': Clock,
  scheduled: Clock,
  cancelled: AlertTriangle,
}

export default function TripsPage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const filteredTrips = trips.filter((trip) => {
    const matchesSearch =
      trip.route.toLowerCase().includes(searchTerm.toLowerCase()) ||
      trip.bus.toLowerCase().includes(searchTerm.toLowerCase()) ||
      trip.driver.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === 'all' || trip.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const completedTrips = trips.filter((t) => t.status === 'completed').length
  const inProgressTrips = trips.filter((t) => t.status === 'in-progress').length
  const scheduledTrips = trips.filter((t) => t.status === 'scheduled').length

  return (
    <div className="space-y-8 p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Trip Management</h1>
          <p className="text-muted-foreground">Monitor and manage shuttle trips in real-time</p>
        </div>
        <Dialog>
          <DialogTrigger asChild>
            <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
              <Plus className="mr-2 h-4 w-4" />
              Schedule Trip
            </Button>
          </DialogTrigger>
          <DialogContent className="border-border bg-card">
            <DialogHeader>
              <DialogTitle className="text-foreground">Schedule New Trip</DialogTitle>
              <DialogDescription>Add a new trip to the system</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-foreground">Route</Label>
                <Select>
                  <SelectTrigger className="border-border bg-input">
                    <SelectValue placeholder="Select route" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="rt-001">North Campus</SelectItem>
                    <SelectItem value="rt-002">South Campus</SelectItem>
                    <SelectItem value="rt-003">Medical Center</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-foreground">Bus</Label>
                <Select>
                  <SelectTrigger className="border-border bg-input">
                    <SelectValue placeholder="Select bus" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bus-001">BUS-001</SelectItem>
                    <SelectItem value="bus-002">BUS-002</SelectItem>
                    <SelectItem value="bus-004">BUS-004</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-foreground">Departure Time</Label>
                <Input type="time" className="bg-input text-foreground" />
              </div>
              <Button className="w-full bg-primary text-primary-foreground hover:bg-primary/90">
                Schedule Trip
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="border-border bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{completedTrips}</div>
            <p className="text-xs text-primary">Today</p>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">In Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-400">{inProgressTrips}</div>
            <p className="text-xs text-blue-400">Active now</p>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Scheduled</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-400">{scheduledTrips}</div>
            <p className="text-xs text-yellow-400">Upcoming</p>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Passengers</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {trips.reduce((sum, t) => sum + t.passengers, 0)}
            </div>
            <p className="text-xs text-muted-foreground">Today</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 md:max-w-xs">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by route, bus, or driver..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 bg-input text-foreground"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40 border-border bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="in-progress">In Progress</SelectItem>
            <SelectItem value="scheduled">Scheduled</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Trips Table */}
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-foreground">
            <Navigation className="h-5 w-5 text-primary" />
            Today's Trips
          </CardTitle>
          <CardDescription>{filteredTrips.length} trips</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-3 text-left font-medium text-foreground">Route</th>
                  <th className="py-3 text-left font-medium text-foreground">Bus</th>
                  <th className="py-3 text-left font-medium text-foreground">Time</th>
                  <th className="py-3 text-left font-medium text-foreground">Driver</th>
                  <th className="py-3 text-left font-medium text-foreground">Passengers</th>
                  <th className="py-3 text-left font-medium text-foreground">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredTrips.map((trip) => {
                  const Icon = statusIcons[trip.status as keyof typeof statusIcons]
                  return (
                    <tr
                      key={trip.id}
                      className="border-b border-border/50 hover:bg-sidebar-accent transition-colors"
                    >
                      <td className="py-3 font-medium text-foreground">{trip.route}</td>
                      <td className="py-3 text-muted-foreground">{trip.bus}</td>
                      <td className="py-3 text-muted-foreground">
                        {trip.departure} - {trip.arrival}
                      </td>
                      <td className="py-3 text-muted-foreground">{trip.driver}</td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-16 overflow-hidden rounded-full bg-sidebar-accent">
                            <div
                              className="h-full bg-primary"
                              style={{
                                width: `${(trip.passengers / trip.capacity) * 100}%`,
                              }}
                            />
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {trip.passengers}/{trip.capacity}
                          </span>
                        </div>
                      </td>
                      <td className="py-3">
                        <Badge
                          className={statusColors[trip.status as keyof typeof statusColors]}
                        >
                          <Icon className="mr-1 h-3 w-3" />
                          {trip.status.charAt(0).toUpperCase() +
                            trip.status.slice(1).replace('-', ' ')}
                        </Badge>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

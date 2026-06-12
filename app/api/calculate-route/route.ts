import { NextRequest, NextResponse } from 'next/server'
import { calculateRoute, isSupabaseConfigured } from '@/lib/supabase'

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'Supabase غير متاح' },
      { status: 503 }
    )
  }

  try {
    const body = await req.json()
    const { originLat, originLng, destLat, destLng } = body

    // Validation
    if (originLat == null || originLng == null || destLat == null || destLng == null) {
      return NextResponse.json(
        { error: 'originLat و originLng و destLat و destLng مطلوبين' },
        { status: 400 }
      )
    }

    const coords = [originLat, originLng, destLat, destLng]
    if (coords.some((v) => typeof v !== 'number')) {
      return NextResponse.json(
        { error: 'الـ coordinates لازم تكون أرقام' },
        { status: 400 }
      )
    }

    const { data, error } = await calculateRoute({
      originLat,
      originLng,
      destLat,
      destLng,
    })

    if (error) {
      return NextResponse.json({ error }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })

  } catch {
    return NextResponse.json(
      { error: 'خطأ في الـ request' },
      { status: 400 }
    )
  }
}

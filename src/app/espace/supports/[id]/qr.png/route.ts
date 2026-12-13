import type { NextRequest } from 'next/server'
import { qrResponse } from '@/lib/supports/qr-route'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return qrResponse(request, (await params).id, 'png')
}

import { isAuthenticated } from '@/lib/auth'
import { prisma } from '@/lib/db'

export async function GET(request: Request) {
  if (!await isAuthenticated()) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(request.url)
  const genre = url.searchParams.get('genre')
  const subgenre = url.searchParams.get('subgenre')
  const platform = url.searchParams.get('platform')
  const stage = url.searchParams.get('stage')
  const page = parseInt(url.searchParams.get('page') ?? '1', 10)
  const limit = Math.min(parseInt(url.searchParams.get('limit') ?? '50', 10), 200)

  const where: Record<string, unknown> = {}
  if (genre) where.genre = genre
  if (subgenre) where.subgenre = subgenre
  if (platform) where.platform = platform
  if (stage) where.stage = stage

  const [total, records] = await Promise.all([
    prisma.metricRecord.count({ where }),
    prisma.metricRecord.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ])

  return Response.json({ total, page, limit, records })
}

export async function DELETE(request: Request) {
  if (!await isAuthenticated()) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(request.url)
  const id = url.searchParams.get('id')
  if (!id) return Response.json({ error: 'Missing id' }, { status: 400 })

  await prisma.metricRecord.delete({ where: { id } })
  return Response.json({ ok: true })
}

export async function PATCH(request: Request) {
  if (!await isAuthenticated()) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(request.url)
  const id = url.searchParams.get('id')
  if (!id) return Response.json({ error: 'Missing id' }, { status: 400 })

  const body = await request.json()
  const record = await prisma.metricRecord.update({
    where: { id },
    data: body,
  })

  return Response.json({ ok: true, record })
}

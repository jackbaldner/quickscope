import { checkPassword, setAuthCookie, clearAuthCookie } from '@/lib/auth'
import { redirect } from 'next/navigation'

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))

  if (body.action === 'logout') {
    await clearAuthCookie()
    return Response.json({ ok: true })
  }

  const { password } = body
  if (!password || !checkPassword(password)) {
    return Response.json({ error: 'Invalid password' }, { status: 401 })
  }

  await setAuthCookie()
  return Response.json({ ok: true })
}

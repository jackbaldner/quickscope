import { cookies } from 'next/headers'

const AUTH_COOKIE = 'ggp_auth'
const SESSION_VALUE = 'authenticated'

export async function isAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies()
  return cookieStore.get(AUTH_COOKIE)?.value === SESSION_VALUE
}

export async function setAuthCookie() {
  const cookieStore = await cookies()
  cookieStore.set(AUTH_COOKIE, SESSION_VALUE, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: '/',
  })
}

export async function clearAuthCookie() {
  const cookieStore = await cookies()
  cookieStore.delete(AUTH_COOKIE)
}

export function checkPassword(input: string): boolean {
  const correct = process.env.AUTH_PASSWORD ?? 'griffin2024'
  return input === correct
}

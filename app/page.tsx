import { redirect } from 'next/navigation'
import { isAuthenticated } from '@/lib/auth'
import AppNav from '@/components/AppNav'
import HomeContent from '@/components/HomeContent'

export default async function Home() {
  const authed = await isAuthenticated()
  if (!authed) redirect('/login')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <AppNav />
      <main style={{ flex: 1, overflow: 'auto' }}>
        <HomeContent />
      </main>
    </div>
  )
}

import { redirect } from 'next/navigation'
import { isAuthenticated } from '@/lib/auth'
import AppNav from '@/components/AppNav'
import { UploadProvider } from '@/lib/upload-context'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const authed = await isAuthenticated()
  if (!authed) redirect('/login')

  return (
    <UploadProvider>
      <div className="flex h-full flex-col">
        <AppNav />
        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </UploadProvider>
  )
}

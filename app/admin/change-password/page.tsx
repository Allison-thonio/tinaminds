import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth'
import { createSupabaseAdmin } from '@/lib/supabase-admin'
import { ChangePasswordClient } from './change-password-client'

export const dynamic = 'force-dynamic'

export default async function AdminChangePasswordPage() {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  const session = token ? await verifySessionToken(token) : null

  if (!session) {
    redirect('/admin/login')
  }

  const supabase = createSupabaseAdmin()
  if (!supabase) {
    redirect('/admin/login')
  }

  const { data: admin } = await supabase
    .from('admin_users')
    .select('must_change, security_question')
    .eq('id', session.adminId)
    .maybeSingle()

  if (!admin) {
    redirect('/admin/login')
  }

  return (
    <ChangePasswordClient
      mustChange={Boolean(admin.must_change)}
      currentSecurityQuestion={admin.security_question}
    />
  )
}

import fs from 'node:fs'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import { createClient } from '@supabase/supabase-js'

const BCRYPT_COST = 12
const DEFAULT_SECURITY_QUESTION = 'When was the website created?'
const DEFAULT_SECURITY_ANSWER_CANONICAL = '2026-12-10'

function loadLocalEnv(): void {
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.resolve(process.cwd(), filename)
    if (!fs.existsSync(filePath)) continue
    const content = fs.readFileSync(filePath, 'utf8')
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim()
      if (!line || line.startsWith('#')) continue
      const eqIdx = line.indexOf('=')
      if (eqIdx <= 0) continue
      const key = line.slice(0, eqIdx).trim()
      let val = line.slice(eqIdx + 1).trim()
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1)
      }
      if (!(key in process.env)) {
        process.env[key] = val
      }
    }
  }
}

async function main() {
  loadLocalEnv()

  const [, , rawEmail, tempPassword] = process.argv
  if (!rawEmail || !tempPassword) {
    console.error('Usage: npx tsx scripts/seed-admin.ts <email> <temporary-password>')
    process.exit(1)
  }

  const email = rawEmail.trim().toLowerCase()
  if (!email.includes('@') || email.length > 254) {
    console.error('Error: Please provide a valid email address.')
    process.exit(1)
  }

  if (tempPassword.length < 8 || tempPassword.length > 256) {
    console.error('Error: Temporary password must be between 8 and 256 characters.')
    process.exit(1)
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      'Error: Missing NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL) or SUPABASE_SERVICE_ROLE_KEY in environment.'
    )
    process.exit(1)
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  })

  // Refuse to run if an admin user already exists (avoid head:true so missing table returns an explicit error)
  const { data: existingAdmins, count, error: countError } = await supabase
    .from('admin_users')
    .select('id', { count: 'exact' })
    .limit(1)

  if (countError) {
    console.error('Database error checking existing admins:', countError.message)
    process.exit(1)
  }

  if ((count ?? 0) > 0 || (existingAdmins && existingAdmins.length > 0)) {
    console.error('Refusing to run: an admin user already exists in admin_users.')
    process.exit(1)
  }

  const passwordHash = await bcrypt.hash(tempPassword, BCRYPT_COST)
  const securityAnswerHash = await bcrypt.hash(DEFAULT_SECURITY_ANSWER_CANONICAL, BCRYPT_COST)

  const { error: insertError } = await supabase.from('admin_users').insert({
    email,
    password_hash: passwordHash,
    must_change: true,
    security_question: DEFAULT_SECURITY_QUESTION,
    security_answer_hash: securityAnswerHash,
    security_answer_type: 'date',
  })

  if (insertError) {
    console.error('Failed to insert admin user:', insertError.message)
    process.exit(1)
  }

  console.log(`Admin user created for ${email}.`)
  console.log('Next steps:')
  console.log('1. Give the temporary password to the admin through a secure channel.')
  console.log('2. The admin must sign in at /admin/login and change their password on first login.')
}

main().catch((err) => {
  console.error('Unexpected error seeding admin:', err instanceof Error ? err.message : err)
  process.exit(1)
})

// إنشاء/إعادة ضبط/إيقاف حسابات الطلاب — للمدرس فقط. المفتاح السري يأتي من بيئة Supabase ولا يُكتب هنا.
import { withSupabase } from 'npm:@supabase/server@1'
// الطالب يكتب الكود فقط؛ Supabase Auth يحتاج بريدًا، فنبني بريدًا داخليًا من الكود.
const email = (code: string) => `${code.trim().toLowerCase()}@students.mathlab.invalid`
// عشوائية آمنة، بدون الحروف المتشابهة (0 o 1 l i)
function randomText(n: number) {
  const A = 'abcdefghjkmnpqrstuvwxyz23456789', max = 256 - (256 % A.length)
  let out = ''
  while (out.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n))) if (b < max && out.length < n) out += A[b % A.length]
  return out
}

const reply = (body: unknown, status = 200) => Response.json(body, { status })

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    const { data: isTeacher } = await ctx.supabase.rpc('is_teacher')
    if (isTeacher !== true) return reply({ error: 'forbidden' }, 403)

    const { action, studentId } = await req.json().catch(() => ({}))
    const db = ctx.supabaseAdmin
    const { data: s } = await db.from('students').select('id,user_id,code,guardian_consent_at').eq('id', studentId).maybeSingle()
    if (!s) return reply({ error: 'student_not_found' }, 404)

    if (action === 'disable' || action === 'enable') {
      const { error } = await db.from('students').update({ active: action === 'enable' }).eq('id', s.id)
      return error ? reply({ error: 'save_failed' }, 500) : reply({ ok: true })
    }
    const password = randomText(10)
    if (action === 'create') {
      if (s.user_id) return reply({ error: 'account_exists' }, 409)
      if (!s.guardian_consent_at) return reply({ error: 'guardian_consent_required' }, 409)
      const code = s.code ?? 'ML' + randomText(6).toUpperCase()
      const { data, error } = await db.auth.admin.createUser({ email: email(code), password, email_confirm: true })
      if (error) return reply({ error: 'create_failed' }, 500)
      const saved = await db.from('students').update({ user_id: data.user.id, code, must_change_password: true }).eq('id', s.id)
      if (saved.error) { await db.auth.admin.deleteUser(data.user.id); return reply({ error: 'save_failed' }, 500) }
      return reply({ code, password })
    }
    if (action === 'reset') {
      if (!s.user_id) return reply({ error: 'no_account' }, 409)
      // القفل أولاً: لو فشل تغيير كلمة السر يبقى الحساب مقفولاً لا مفتوحاً
      const flag = await db.from('students').update({ must_change_password: true }).eq('id', s.id)
      if (flag.error) return reply({ error: 'save_failed' }, 500)
      const { error } = await db.auth.admin.updateUserById(s.user_id, { password })
      return error ? reply({ error: 'reset_failed' }, 500) : reply({ code: s.code, password })
    }
    return reply({ error: 'unknown_action' }, 400)
  }),
}

// الطالب يغير كلمة السر المؤقتة؛ الخادم وحده يرفع القفل بعد نجاح التغيير.
import { withSupabase } from 'npm:@supabase/server@1'

const reply = (body: unknown, status = 200) => Response.json(body, { status })

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    const { password, temporary } = await req.json().catch(() => ({}))
    if (typeof password !== 'string' || password.length < 8 || password.length > 72) return reply({ error: 'weak_password' }, 400)
    if (password === temporary) return reply({ error: 'same_password' }, 400)
    const db = ctx.supabaseAdmin
    const uid = ctx.userClaims!.id
    const { data: s } = await db.from('students').select('id').eq('user_id', uid).eq('active', true).eq('must_change_password', true).maybeSingle()
    if (!s) return reply({ error: 'not_allowed' }, 403)
    const changed = await db.auth.admin.updateUserById(uid, { password })
    if (changed.error) return reply({ error: 'change_failed' }, 500)
    const saved = await db.from('students').update({ must_change_password: false }).eq('id', s.id)
    return saved.error ? reply({ error: 'save_failed' }, 500) : reply({ ok: true })
  }),
}

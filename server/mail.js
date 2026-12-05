// Mailversand ueber den bewaehrten gemivo-Mailer (PHP, SMTP mit SPF/DKIM).
// Tests/Dev: DART_MAIL_DRY=1 -> nichts verschicken, nur in `outbox` merken.
import { spawnSync } from 'node:child_process';

export const outbox = [];
const MAILER = process.env.DART_MAILER_PHP || '/var/www/html/gemivo-api/mailer.php';

export function sendMail(to, subject, html) {
  if (process.env.DART_MAIL_DRY === '1' || process.env.NODE_ENV === 'test' || process.env.VITEST) {
    outbox.push({ to, subject, html });
    return { ok: true, dry: true };
  }
  const php = `require getenv('M'); $r = gemivo_send_mail(getenv('TO'), getenv('SUBJ'), getenv('HTML'), ['from_name' => 'DartPro']); echo json_encode($r);`;
  const r = spawnSync('php', ['-r', php], {
    env: { ...process.env, M: MAILER, TO: to, SUBJ: subject, HTML: html },
    encoding: 'utf8', timeout: 20000
  });
  try { return JSON.parse((r.stdout || '').trim().split('\n').pop()); }
  catch (e) { return { ok: false, error: (r.stderr || r.stdout || 'mailer: keine Antwort').slice(0, 300) }; }
}

export function maskMail(m) {
  const [u, d] = String(m || '').split('@');
  if (!d) return '';
  return u.slice(0, 1) + '***@' + d.replace(/^([^.]{1,2})[^.]*/, '$1***');
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function resetMailHtml(name, code, { viaAdmin = false } = {}) {
  return `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0c1712;padding:28px;color:#f3ecdb">
  <div style="max-width:440px;margin:0 auto;background:#12211a;border:1px solid #26402f;border-radius:16px;padding:26px">
    <div style="font-weight:900;letter-spacing:.06em;color:#c9ab72;font-size:20px">DARTPRO</div>
    <p style="margin:18px 0 6px">Hallo ${esc(name)},</p>
    <p style="margin:0 0 18px;color:#d9d0bb">${viaAdmin
      ? `für das Konto <b>${esc(name)}</b> wurde ein neues Passwort angefordert. Das Konto hat keine E-Mail hinterlegt, deshalb geht der Code an den Admin.`
      : 'du hast ein neues Passwort angefordert. Gib diesen Code in der App ein:'}</p>
    <div style="font-size:34px;font-weight:900;letter-spacing:.3em;color:#c9ab72;text-align:center;padding:14px;background:#0c1712;border-radius:12px">${esc(code)}</div>
    <p style="margin:18px 0 0;color:#aab09f;font-size:13px">Der Code gilt 15 Minuten. Wenn du das nicht warst, ignoriere diese Mail, dein Passwort bleibt dann unverändert.</p>
  </div></div>`;
}

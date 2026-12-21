const crypto = require('crypto');

const secret = () => process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || '';
const sign = v => crypto.createHmac('sha256', secret()).update(v).digest('hex');

function cookies(req) {
  return Object.fromEntries(String(req.headers.cookie || '').split(';').filter(Boolean).map(c => {
    const i = c.indexOf('=');
    const v = c.slice(i + 1);
    let d = v; try { d = decodeURIComponent(v); } catch {}
    return [c.slice(0, i).trim(), d];
  }));
}

function isAdmin(req) {
  if (!secret()) return false;
  const c = cookies(req).adm;
  if (!c) return false;
  const [exp, sig] = c.split('.');
  if (!(+exp > Date.now()) || !sig) return false;
  const good = Buffer.from(sign(exp)), got = Buffer.from(sig);
  return good.length === got.length && crypto.timingSafeEqual(good, got);
}

function sessionCookie(req) {
  const exp = String(Date.now() + 12 * 3600 * 1000);
  const secure = String(req.headers['x-forwarded-proto'] || '').includes('https') ? '; Secure' : '';
  return `adm=${exp}.${sign(exp)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200${secure}`;
}
const clearCookie = () => 'adm=; Max-Age=0; Path=/';

function passwordOk(input) {
  const real = process.env.ADMIN_PASSWORD || '';
  if (!real) return false;
  const a = crypto.createHash('sha256').update(String(input || '')).digest();
  const b = crypto.createHash('sha256').update(real).digest();
  return crypto.timingSafeEqual(a, b);
}

module.exports = { isAdmin, sessionCookie, clearCookie, passwordOk };

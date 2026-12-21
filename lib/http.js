const crypto = require('crypto');
const { sql, init } = require('./db');

const send = (res, status, body) => { res.status(status).setHeader('Cache-Control', 'no-store'); res.json(body); };
const fail = (res, status, error) => send(res, status, { error });
const bodyOf = req => (req.body && typeof req.body === 'object') ? req.body : {};
const ip = req => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim();
const randomHex = n => crypto.randomBytes(n).toString('hex');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Limitation de débit partagée entre les instances : true si la demande est autorisée. */
async function allow(req, name, max, seconds) {
  await init();
  const q = sql(), k = `${name}:${ip(req)}`;
  await q`insert into hits (k) values (${k})`;
  const r = await q`select count(*)::int as c from hits where k = ${k} and t > now() - make_interval(secs => ${seconds}::float8)`;
  if (Math.random() < 0.02) await q`delete from hits where t < now() - interval '1 day'`;
  return r[0].c <= max;
}

/* Gestionnaire commun : méthode autorisée + erreurs propres. */
const handler = (methods, fn) => async (req, res) => {
  if (!methods.includes(req.method)) { res.setHeader('Allow', methods.join(', ')); return fail(res, 405, 'Méthode non autorisée'); }
  try { await fn(req, res); }
  catch (e) { console.error(e); fail(res, 500, /DATABASE_URL/.test(e.message) ? e.message : 'Erreur du serveur. Réessayez dans un instant.'); }
};

module.exports = { send, fail, bodyOf, ip, randomHex, esc, allow, handler };

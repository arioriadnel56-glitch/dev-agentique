const crypto = require('crypto');
const { sql, init } = require('../../lib/db');
const { send, fail, bodyOf, handler } = require('../../lib/http');
const { markPaid } = require('../../lib/registrants');

/* Appelé par le prestataire de paiement : /api/webhook/payment?secret=VOTRE_SECRET */
module.exports = handler(['POST'], async (req, res) => {
  const want = process.env.WEBHOOK_SECRET || '', got = String((req.query && req.query.secret) || '');
  const a = crypto.createHash('sha256').update(got).digest(), b = crypto.createHash('sha256').update(want).digest();
  if (!want || !crypto.timingSafeEqual(a, b)) return fail(res, 401, 'Secret invalide');
  const body = bodyOf(req);
  const email = String(body.email || body.customer?.email || body.data?.email || body.data?.customer?.email || '').trim().toLowerCase();
  const status = String(body.status || body.data?.status || 'success').toLowerCase();
  if (!/success|paid|approved|completed/.test(status)) return send(res, 200, { ok: true, ignored: true });
  await init();
  const r = (await sql()`select id from registrants where email = ${email}`)[0];
  if (!r) return fail(res, 404, 'Inscrit introuvable');
  await markPaid(r.id);
  send(res, 200, { ok: true });
});

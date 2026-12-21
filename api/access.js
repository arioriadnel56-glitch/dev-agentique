const { sql, init, getSettings } = require('../lib/db');
const { send, fail, allow, handler } = require('../lib/http');

/* Page personnelle du participant : le lien du groupe WhatsApp n'est renvoyé qu'après paiement confirmé. */
module.exports = handler(['GET'], async (req, res) => {
  if (!(await allow(req, 'access', 120, 600))) return fail(res, 429, 'Trop de demandes, réessayez dans quelques minutes');
  const t = String((req.query && req.query.t) || '');
  if (!/^[a-f0-9]{36}$/.test(t)) return fail(res, 404, 'Accès introuvable');
  await init();
  const r = (await sql()`select name, status from registrants where token = ${t}`)[0];
  if (!r) return fail(res, 404, 'Accès introuvable');
  const s = await getSettings(), paid = r.status === 'paid';
  send(res, 200, {
    status: r.status, name: r.name, title: s.title, dateLabel: s.dateLabel, timeLabel: s.timeLabel, trainer: s.trainer,
    groupLink: paid ? s.groupLink : '', formationLink: paid ? s.formationLink : ''
  });
});

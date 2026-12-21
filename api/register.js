const { sql, init, getSettings, paidCount } = require('../lib/db');
const { send, fail, bodyOf, randomHex, allow, handler } = require('../lib/http');

module.exports = handler(['POST'], async (req, res) => {
  if (!(await allow(req, 'register', 15, 3600))) return fail(res, 429, 'Trop de demandes, réessayez plus tard');
  const b = bodyOf(req);
  const name = String(b.name || '').trim().slice(0, 100);
  const email = String(b.email || '').trim().toLowerCase().slice(0, 160);
  const phone = String(b.phone || '').trim().slice(0, 30);
  if (name.length < 2) return fail(res, 400, 'Indiquez votre nom complet');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return fail(res, 400, 'Adresse e-mail invalide');
  if (phone.replace(/\D/g, '').length < 8) return fail(res, 400, 'Numéro WhatsApp invalide');

  const s = await getSettings();
  if (!s.paymentLink) return fail(res, 503, 'Les inscriptions ouvrent bientôt. Revenez dans quelques instants.');
  await init();
  const q = sql();
  const paidMsg = 'Cette adresse est déjà inscrite et payée. Vérifiez vos e-mails (et spams).';
  const found = (await q`select status from registrants where email = ${email}`)[0];
  if (found && found.status === 'paid') return fail(res, 409, paidMsg);
  if ((await paidCount()) >= s.seats) return fail(res, 409, 'Toutes les places sont prises.');

  /* Une seule requête atomique : deux envois simultanés avec la même adresse ne provoquent plus d'erreur. */
  const row = (await q`insert into registrants (id, name, email, phone, token)
    values (${randomHex(6)}, ${name}, ${email}, ${phone}, ${randomHex(18)})
    on conflict (email) do update set name = excluded.name, phone = excluded.phone
    where registrants.status <> 'paid'
    returning token`)[0];
  if (!row) return fail(res, 409, paidMsg);
  send(res, 200, { ok: true, paymentLink: s.paymentLink, token: row.token });
});

const { sql, init, getSettings, saveSettings, toReg } = require('../lib/db');
const { send, fail, bodyOf, allow, handler } = require('../lib/http');
const { isAdmin, sessionCookie, clearCookie, passwordOk } = require('../lib/auth');
const { smtpReady, markPaid, resend } = require('../lib/registrants');

const cleanCell = v => { const s = String(v ?? ''); return /^[=+\-@\t\r]/.test(s) ? "'" + s : s; };
const url = v => { v = String(v || '').trim(); if (v && !/^https?:\/\//i.test(v)) throw new Error('Les liens doivent commencer par http:// ou https://'); return v; };

module.exports = handler(['GET', 'POST', 'PUT', 'DELETE'], async (req, res) => {
  const parts = String((req.query && req.query.route) || '').split('/').filter(Boolean);
  const [a, id, action] = parts, m = req.method;

  if (a === 'login' && m === 'POST') {
    if (!process.env.ADMIN_PASSWORD) return fail(res, 500, 'ADMIN_PASSWORD manquant dans les variables d’environnement');
    if (!(await allow(req, 'login', 8, 600))) return fail(res, 429, 'Trop de tentatives, réessayez dans 10 minutes');
    if (!passwordOk(bodyOf(req).password)) return fail(res, 401, 'Mot de passe incorrect');
    res.setHeader('Set-Cookie', sessionCookie(req));
    return send(res, 200, { ok: true });
  }
  if (a === 'logout' && m === 'POST') { res.setHeader('Set-Cookie', clearCookie()); return send(res, 200, { ok: true }); }

  if (!isAdmin(req)) return fail(res, 401, 'Non autorisé');
  await init();
  const q = sql();

  if (a === 'data' && m === 'GET') {
    const rows = await q`select * from registrants order by created_at desc`;
    return send(res, 200, { settings: await getSettings(), registrants: rows.map(toReg), smtpReady: smtpReady(), webhookReady: !!process.env.WEBHOOK_SECRET, publicUrlReady: !!process.env.PUBLIC_URL });
  }

  if (a === 'settings' && m === 'PUT') {
    const b = bodyOf(req), patch = {};
    try {
      for (const k of ['title', 'subtitle', 'dateLabel', 'timeLabel', 'whatsapp', 'contactEmail', 'trainer']) if (k in b) patch[k] = String(b[k]).trim().slice(0, 200);
      if ('date' in b) {
        const d = String(b.date).trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(new Date(d + 'T12:00:00Z'))) throw new Error('Choisissez une date valide pour le compte à rebours.');
        patch.date = d;
      }
      if ('time' in b) {
        const h = String(b.time).trim() || '09:00';
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(h)) throw new Error('Heure de début invalide (format 09:00).');
        patch.time = h;
      }
      for (const k of ['priceOld', 'price']) if (k in b) patch[k] = Math.max(0, parseInt(b[k], 10) || 0);
      if ('seats' in b) patch.seats = Math.min(500, Math.max(1, parseInt(b.seats, 10) || 1));
      if ('paymentLink' in b) patch.paymentLink = url(b.paymentLink);
      if ('formationLink' in b) patch.formationLink = url(b.formationLink);
      if ('groupLink' in b) {
        const g = url(b.groupLink);
        if (g && !/^https:\/\/chat\.whatsapp\.com\//i.test(g)) throw new Error('Le lien du groupe doit commencer par https://chat.whatsapp.com/');
        patch.groupLink = g;
      }
    } catch (e) { return fail(res, 400, e.message); }
    await saveSettings(patch);
    return send(res, 200, { ok: true, settings: await getSettings() });
  }

  if (a === 'export.csv' && m === 'GET') {
    const cell = v => `"${cleanCell(v).replace(/"/g, '""')}"`;
    const rows = (await q`select * from registrants order by created_at`).map(toReg);
    const csv = [['Nom', 'Email', 'WhatsApp', 'Statut', 'Inscrit le', 'Payé le', 'Email envoyé'].map(cell).join(',')]
      .concat(rows.map(r => [r.name, r.email, r.phone, r.status === 'paid' ? 'Payé' : 'En attente', r.createdAt, r.paidAt, r.emailStatus === 'sent' ? 'Oui' : 'Non'].map(cell).join(','))).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="inscrits.csv"');
    return res.status(200).send('\ufeff' + csv);
  }

  if (a === 'registrants' && id) {
    if (m === 'DELETE' && !action) { await q`delete from registrants where id = ${id}`; return send(res, 200, { ok: true }); }
    if (m === 'POST' && action === 'paid') {
      const s = await getSettings(), cur = (await q`select status from registrants where id = ${id}`)[0];
      if (!cur) return fail(res, 404, 'Introuvable');
      if (cur.status !== 'paid') {
        const n = (await q`select count(*)::int as c from registrants where status = 'paid'`)[0].c;
        if (n >= s.seats) return fail(res, 409, `Les ${s.seats} places sont déjà attribuées.`);
      }
      return send(res, 200, { ok: true, registrant: await markPaid(id) });
    }
    if (m === 'POST' && action === 'resend') {
      const r = await resend(id);
      return r ? send(res, 200, { ok: true, registrant: r }) : fail(res, 404, 'Inscrit payé introuvable');
    }
  }
  fail(res, 404, 'Introuvable');
});

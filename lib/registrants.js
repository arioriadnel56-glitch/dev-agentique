const nodemailer = require('nodemailer');
const { sql, init, getSettings, toReg } = require('./db');
const { esc } = require('./http');

const smtpReady = () => !!process.env.SMTP_HOST;

function transport() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: +(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000
  });
}

async function sendAccessEmail(r) {
  const s = await getSettings();
  if (!smtpReady()) throw new Error('SMTP non configuré (variables d’environnement)');
  if (!s.formationLink) throw new Error('Lien de la formation absent : ajoutez-le dans les réglages');
  const from = process.env.MAIL_FROM || process.env.SMTP_USER;
  const base = (process.env.PUBLIC_URL || '').replace(/\/+$/, '');
  const accessUrl = base ? `${base}/acces?t=${r.token}` : '';
  const group = s.groupLink;

  const text = [
    `Bonjour ${r.name},`, '',
    'Votre paiement est confirmé. Voici le lien pour suivre la formation en ligne :', s.formationLink, '',
    `${s.dateLabel}, ${s.timeLabel}.`,
    group ? `\nGroupe WhatsApp privé des participants :\n${group}\nCe lien est réservé aux personnes qui ont payé : ne le partagez pas.` : '',
    accessUrl ? `\nRetrouver vos liens à tout moment :\n${accessUrl}` : '',
    '', 'À très vite,', s.trainer
  ].join('\n');

  const btn = (href, label, bg, fg) => `<p><a href="${esc(href)}" style="display:inline-block;background:${bg};color:${fg};padding:14px 22px;border-radius:999px;text-decoration:none;font-weight:bold">${label}</a></p>`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#071a4d">
    <h2 style="margin:0 0 12px">Paiement confirmé ✓</h2>
    <p>Bonjour ${esc(r.name)},</p>
    <p>Votre place pour <b>${esc(s.title)}</b> est réservée.<br>${esc(s.dateLabel)}, ${esc(s.timeLabel)}.</p>
    ${btn(s.formationLink, 'Rejoindre la formation', '#071a4d', '#fff')}
    <p style="font-size:13px;color:#4a5f8f">Ou copiez ce lien : ${esc(s.formationLink)}</p>
    ${group ? `<hr style="border:0;border-top:1px solid #d3e3f8;margin:22px 0">
    <p><b>Groupe WhatsApp privé des participants</b><br>Consignes, rappels et échanges avant la formation.</p>
    ${btn(group, 'Rejoindre le groupe WhatsApp', '#f4ee5b', '#071a4d')}
    <p style="font-size:13px;color:#4a5f8f">Ce lien est réservé aux personnes qui ont payé : merci de ne pas le partager.</p>` : ''}
    ${accessUrl ? `<p style="font-size:13px;color:#4a5f8f">Retrouver vos liens à tout moment : <a href="${esc(accessUrl)}">${esc(accessUrl)}</a></p>` : ''}
    <p>À très vite,<br>${esc(s.trainer)}</p></div>`;

  await transport().sendMail({ from: { name: s.trainer, address: from }, to: r.email, subject: `Votre accès à la formation « ${s.title} »`, text, html });
}

async function deliver(r) {
  await init();
  const q = sql();
  try {
    await sendAccessEmail(r);
    await q`update registrants set email_status = 'sent', email_error = '', email_sent_at = now() where id = ${r.id}`;
  } catch (e) {
    await q`update registrants set email_status = 'failed', email_error = ${String(e.message).slice(0, 300)} where id = ${r.id}`;
  }
  return toReg((await q`select * from registrants where id = ${r.id}`)[0]);
}

/* Confirme le paiement puis envoie l'e-mail (une seule fois : sans effet si déjà payé). */
async function markPaid(id) {
  await init();
  const q = sql();
  const rows = await q`update registrants set status = 'paid', paid_at = now() where id = ${id} and status <> 'paid' returning *`;
  if (!rows.length) { const cur = await q`select * from registrants where id = ${id}`; return toReg(cur[0]) || null; }
  return deliver(toReg(rows[0]));
}

async function resend(id) {
  await init();
  const rows = await sql()`select * from registrants where id = ${id} and status = 'paid'`;
  return rows.length ? deliver(toReg(rows[0])) : null;
}

module.exports = { smtpReady, markPaid, resend };

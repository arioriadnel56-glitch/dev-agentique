const { neon } = require('@neondatabase/serverless');

let client = null;
let ready = null;

function sql() {
  if (!client) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL manquant : ajoutez la chaîne de connexion Neon dans les variables d’environnement.');
    client = neon(process.env.DATABASE_URL);
  }
  return client;
}

/* Crée les tables au premier appel (une fois par instance). */
function init() {
  if (!ready) {
    ready = (async () => {
      const q = sql();
      await q`create table if not exists settings (key text primary key, value jsonb not null)`;
      await q`create table if not exists registrants (
        id text primary key, name text not null, email text not null unique, phone text not null default '',
        status text not null default 'pending', token text not null unique,
        created_at timestamptz not null default now(), paid_at timestamptz,
        email_status text not null default '', email_error text not null default '', email_sent_at timestamptz)`;
      await q`create table if not exists hits (k text not null, t timestamptz not null default now())`;
      await q`create index if not exists hits_k_t on hits (k, t)`;
    })().catch(e => { ready = null; throw e; });
  }
  return ready;
}

const DEFAULTS = {
  title: 'Apprendre le développement Agentique',
  subtitle: 'Sans coder, en une session, même si vous débutez.',
  date: '2027-01-08',
  time: '09:00',
  dateLabel: 'Vendredi 8 janvier 2027',
  timeLabel: '9 h GMT',
  priceOld: 15000,
  price: 10000,
  seats: 6,
  paymentLink: '',
  formationLink: '',
  groupLink: '',
  whatsapp: '',
  contactEmail: '',
  trainer: 'Adnel ARIORI'
};

async function getSettings() {
  await init();
  const rows = await sql()`select key, value from settings`;
  const s = { ...DEFAULTS };
  for (const r of rows) if (r.key in DEFAULTS) s[r.key] = r.value;
  return s;
}

async function saveSettings(patch) {
  await init();
  const q = sql();
  for (const [k, v] of Object.entries(patch)) {
    await q`insert into settings (key, value) values (${k}, ${JSON.stringify(v)}::jsonb)
            on conflict (key) do update set value = excluded.value`;
  }
}

const toReg = r => r && ({
  id: r.id, name: r.name, email: r.email, phone: r.phone, status: r.status, token: r.token,
  createdAt: r.created_at, paidAt: r.paid_at, emailStatus: r.email_status, emailError: r.email_error, emailSentAt: r.email_sent_at
});

async function paidCount() {
  await init();
  const r = await sql()`select count(*)::int as c from registrants where status = 'paid'`;
  return r[0].c;
}

module.exports = { sql, init, DEFAULTS, getSettings, saveSettings, toReg, paidCount };

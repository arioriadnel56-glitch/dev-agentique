(() => {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmt = n => Number(n).toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ');
const scrollOpt = () => ({ behavior: reduce ? 'auto' : 'smooth' });
let cfg = null, heroVis = true;

/* ---------- toast ---------- */
function toast(m){ const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3000); }

/* ---------- données publiques ---------- */
function bind(key, val){ $$(`[data-bind="${key}"]`).forEach(e => { e.textContent = val; if ('count' in e.dataset) { e.dataset.to = String(val).replace(/\D/g, ''); if (e.dataset.done) e.textContent = fmt(e.dataset.to); } }); }
function apply(c){
  cfg = c;
  document.title = `${c.title} · Formation en ligne`;
  ['dateLabel','timeLabel','subtitle','trainer','seatsMax','seatsLeft'].forEach(k => c[k] !== undefined && bind(k, c[k]));
  const dt = new Date(String(c.date || '') + 'T12:00:00Z');
  if (!isNaN(dt)) {
    const mois = dt.toLocaleDateString('fr-FR', { month: 'long', timeZone: 'UTC' });
    const court = dt.getUTCDate() + ' ' + mois;
    bind('dateShort', court);
    const ring = $('#ringTxt'); if (ring) ring.textContent = `${c.seatsMax} PLACES ✦ EN DIRECT ✦ ${court.toUpperCase()} ✦ SESSION UNIQUE ✦`;
    bind('day2', String(dt.getUTCDate()).padStart(2, '0'));
    bind('mon3', ['JAN','FÉV','MAR','AVR','MAI','JUIN','JUIL','AOÛ','SEP','OCT','NOV','DÉC'][dt.getUTCMonth()]);
  }
  $('#sticker').setAttribute('aria-label', `${c.seatsMax} places seulement`);
  structuredData(c);
  bind('priceF', fmt(c.price) + ' F');
  const now = $('#nowv'); now.dataset.to = String(c.price); if (now.dataset.done) now.textContent = fmt(c.price);
  const hasOld = c.priceOld && c.priceOld > c.price;
  $('#old').hidden = !hasOld; $('#badge').hidden = !hasOld;
  if (hasOld) { $('#old').textContent = fmt(c.priceOld) + ' F CFA'; $('#badge').textContent = '−' + fmt(c.priceOld - c.price) + ' F CFA'; }
  const left = c.seatsLeft ?? c.seatsMax;
  const full = left <= 0;
  document.body.classList.toggle('full', full);
  $('#seatsLine').textContent = full ? 'Complet' : (left < c.seatsMax ? `Plus que ${left} place${left > 1 ? 's' : ''}` : `Seulement ${c.seatsMax} places`);
  $('#seatsLeftTxt').textContent = full ? 'Toutes les places sont prises.' : (left < c.seatsMax ? `Plus que ${left} place${left > 1 ? 's' : ''} sur ${c.seatsMax}.` : 'Un petit groupe, pour un suivi de près.');
  const links = [];
  const wa = String(c.whatsapp || '').replace(/\D/g, '');
  if (wa) links.push(`<a href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`);
  if (c.contactEmail) links.push(`<a href="mailto:${encodeURI(c.contactEmail)}">${c.contactEmail.replace(/[<>&"]/g, '')}</a>`);
  $('#contacts').innerHTML = links.length ? 'Contact : ' + links.join(' · ') : '';
  startCountdown(c.date, c.time);
}

function structuredData(c){
  const start = new Date(String(c.date || '') + 'T' + (/^\d{2}:\d{2}$/.test(c.time || '') ? c.time : '09:00') + ':00Z');
  if (isNaN(start)) return;
  let el = document.getElementById('ld');
  if (!el) { el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'ld'; document.head.append(el); }
  el.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', name: c.title, startDate: start.toISOString(), eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode', eventStatus: 'https://schema.org/EventScheduled', maximumAttendeeCapacity: c.seatsMax, offers: { '@type': 'Offer', price: String(c.price), priceCurrency: 'XOF', availability: (c.seatsLeft ?? 1) > 0 ? 'https://schema.org/LimitedAvailability' : 'https://schema.org/SoldOut' } });
}
fetch('/api/public').then(r => { if (!r.ok) throw new Error('api'); return r.json(); }).then(apply).catch(() => startCountdown('2027-01-08', '09:00'));

/* ---------- compte à rebours ---------- */
let cdTimer = null, last = [];
function startCountdown(dateStr, time){
  clearInterval(cdTimer);
  const target = new Date(String(dateStr) + 'T' + (/^\d{2}:\d{2}$/.test(time || '') ? time : '09:00') + ':00Z').getTime();
  const box = $('#count');
  const tick = () => {
    const d = target - Date.now();
    if (!(d > 0)) { box.innerHTML = ''; clearInterval(cdTimer); return; }
    const v = [[Math.floor(d/864e5),'jours'],[Math.floor(d/36e5)%24,'heures'],[Math.floor(d/6e4)%60,'min'],[Math.floor(d/1e3)%60,'sec']];
    if (box.children.length !== 4) box.innerHTML = v.map(([, l]) => `<div><b></b><small>${l}</small></div>`).join('');
    v.forEach(([n], i) => { const b = box.children[i].firstChild, s = String(n).padStart(2,'0'); if (last[i] !== s) { b.textContent = s; if (last[i] !== undefined && !reduce) { b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); } last[i] = s; } });
  };
  tick(); cdTimer = setInterval(tick, 1000);
}
$('#yr').textContent = new Date().getFullYear();

/* ---------- liens internes ---------- */
$$('[data-jump]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = document.getElementById(a.dataset.jump); if (t) t.scrollIntoView(scrollOpt()); }));
$('#logo').addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, ...scrollOpt() }); });

/* ---------- défilement : progression, menu actif, étapes ---------- */
const flow = $('#flow'), steps = $$('#flow .st');
function onScroll(){
  const h = document.documentElement.scrollHeight - innerHeight;
  $('#prog').style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`;
  $('#nav').classList.toggle('sc', scrollY > 40);
  const r = flow.getBoundingClientRect();
  const p = Math.max(0, Math.min(1, (innerHeight * .7 - r.top) / (r.height + innerHeight * .1)));
  steps.forEach((s, i) => s.classList.toggle('on', reduce || i === 0 || p >= i / steps.length));
  let cur = '';
  ['how','vivre','tarif','faq'].forEach(id => { if (document.getElementById(id).getBoundingClientRect().top <= 140) cur = id; });
  $$('.nav a.l').forEach(a => a.dataset.jump === cur ? a.setAttribute('aria-current','true') : a.removeAttribute('aria-current'));
}
let tk = false;
addEventListener('scroll', () => { if (!tk) { tk = true; requestAnimationFrame(() => { tk = false; onScroll(); }); } }, { passive: true });
addEventListener('resize', onScroll); onScroll();

/* ---------- apparitions, compteurs ---------- */
function countUp(el){
  const to = +(el.dataset.to || String(el.textContent).replace(/\D/g, '')) || 0;
  el.dataset.done = '1';
  if (reduce) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), dur = 1400;
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = fmt(Math.round(to * e)); if (k < 1) requestAnimationFrame(step); else el.textContent = fmt(+el.dataset.to || to); };
  requestAnimationFrame(step);
}
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in');
  if ('count' in e.target.dataset && !e.target.dataset.done) countUp(e.target);
  io.unobserve(e.target);
}), { threshold: .2 });
$$('.rv, .sg, [data-count]').forEach(e => io.observe(e));
$$('.bento .t').forEach((c, i) => c.style.transitionDelay = (i * 70) + 'ms');

/* ---------- effets au pointeur (écran à souris uniquement) ---------- */
if (fine && !reduce) {
  const hero = $('#hero'), stage = $('#stage'), con = stage.querySelector('.console');
  hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); hero.style.setProperty('--gx', (e.clientX - r.left) + 'px'); hero.style.setProperty('--gy', (e.clientY - r.top) + 'px'); });
  stage.addEventListener('pointermove', e => { const r = stage.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; con.style.setProperty('--ry', (x * 9).toFixed(2) + 'deg'); con.style.setProperty('--rx', (-y * 7).toFixed(2) + 'deg'); });
  stage.addEventListener('pointerleave', () => { con.style.setProperty('--ry', '0deg'); con.style.setProperty('--rx', '0deg'); });
  $$('.t').forEach(c => c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); }));
  $$('.mag').forEach(b => {
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); const x = (e.clientX - r.left - r.width / 2) * .22, y = (e.clientY - r.top - r.height / 2) * .3; b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
}

/* ---------- mot-clé qui se compose ---------- */
(function(){
  const el = $('#scr'); if (!el || reduce) return;
  const word = el.textContent, chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*+', t0 = performance.now() + 1100, dur = 1000;
  el.textContent = word.replace(/./g, () => chars[Math.floor(Math.random() * chars.length)]);
  const step = t => {
    const k = Math.max(0, Math.min(1, (t - t0) / dur));
    el.textContent = word.split('').map((c, i) => i < k * word.length ? c : chars[Math.floor(Math.random() * chars.length)]).join('');
    if (k < 1) requestAnimationFrame(step); else el.textContent = word;
  };
  requestAnimationFrame(step);
})();

/* ---------- réseau d'agents en fond ---------- */
(function(){
  const c = $('#net'), x = c.getContext('2d'); let W, H, N = [], P = [];
  function init(){ const r = c.parentElement.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; c.width = W*d; c.height = H*d; x.setTransform(d,0,0,d,0,0); const n = Math.round(Math.min(50, W*H/24000)); N = Array.from({length:n}, () => ({x:Math.random()*W, y:Math.random()*H, vx:(Math.random()-.5)*.3, vy:(Math.random()-.5)*.3, r:1.2+Math.random()*1.8})); P = []; }
  function draw(move){
    x.clearRect(0,0,W,H);
    for (const n of N){ if (move){ n.x += n.vx; n.y += n.vy; if (n.x<0||n.x>W) n.vx*=-1; if (n.y<0||n.y>H) n.vy*=-1; } }
    const E = [];
    for (let i=0;i<N.length;i++) for (let j=i+1;j<N.length;j++){ const d=Math.hypot(N[i].x-N[j].x,N[i].y-N[j].y); if (d<150){ E.push([i,j]); x.strokeStyle=`rgba(124,196,255,${.24*(1-d/150)})`; x.lineWidth=1; x.beginPath(); x.moveTo(N[i].x,N[i].y); x.lineTo(N[j].x,N[j].y); x.stroke(); } }
    if (move && E.length && Math.random() < .05 && P.length < 8){ const e = E[Math.floor(Math.random()*E.length)]; P.push({a:e[0], b:e[1], t:0}); }
    P = P.filter(p => p.t < 1);
    for (const p of P){ p.t += .014; const A=N[p.a], B=N[p.b]; x.fillStyle='rgba(244,238,91,.95)'; x.beginPath(); x.arc(A.x+(B.x-A.x)*p.t, A.y+(B.y-A.y)*p.t, 2.4, 0, 7); x.fill(); }
    x.fillStyle='rgba(124,196,255,.8)'; for (const n of N){ x.beginPath(); x.arc(n.x,n.y,n.r,0,7); x.fill(); }
  }
  function loop(){ if (heroVis && !document.hidden) draw(true); requestAnimationFrame(loop); }
  init(); draw(false);
  addEventListener('resize', () => { init(); draw(false); });
  if (!reduce) loop();
})();

/* ---------- mission : des agents travaillent, en boucle ---------- */
(function(){
  const LANES = [
    {n:'Planifier', s:'écrans, données', a:0, b:1, code:['# plan de la mission','écrans : accueil, services, rendez-vous','données : clients, rendez-vous']},
    {n:'Construire', s:'le code', a:2, b:2, code:['+ page d’accueil','+ liste des services et des prix','+ formulaire de rendez-vous','+ bouton Réserver']},
    {n:'Tester', s:'comme un client', a:3, b:3, code:['✓ affichage sur téléphone','✓ choix d’un créneau','✓ confirmation envoyée','✗ bouton Réserver décalé']},
    {n:'Corriger', s:'seuls', a:3, b:4, code:['~ alignement du bouton Réserver','✓ 12 vérifications passées']},
    {n:'Livrer', s:'en ligne', a:4, b:5, code:['→ mise en ligne','✓ le site est disponible']}
  ];
  const GOAL = 'Une application de rendez-vous pour un salon de coiffure.';
  const lanesEl = $('#lanes'), pv = $('#pv'), codeEl = $('#code'), stat = $('#stat'), goalTxt = $('#goalTxt');
  lanesEl.innerHTML = LANES.map(l => `<li class="lane"><span class="dot"></span><b>${l.n}<em>${l.s}</em></b><div class="m"><u></u></div></li>`).join('');
  const L = [...lanesEl.children];
  const addLine = t => { const s = document.createElement('span'); s.className = 'ln ' + (t[0]==='+'?'add':t[0]==='✓'?'ok':t[0]==='✗'?'ko':''); s.textContent = t; codeEl.append(s); while (codeEl.children.length > 7) codeEl.firstChild.remove(); };
  const gate = async () => { while (document.hidden || !heroVis) await sleep(400); };
  function final(){ goalTxt.textContent = GOAL; L.forEach(l => { l.className = 'lane done'; }); pv.dataset.s = 5; stat.textContent = 'livré ✓'; codeEl.innerHTML = ''; ['+ formulaire de rendez-vous','✓ 12 vérifications passées','→ mise en ligne','✓ le site est disponible'].forEach(addLine); }
  async function cycle(){
    goalTxt.textContent = ''; codeEl.innerHTML = ''; pv.dataset.s = 0; stat.textContent = 'en attente';
    L.forEach(l => { l.className = 'lane'; const u = l.querySelector('u'); u.style.transition = 'none'; u.style.width = '0'; });
    await sleep(700);
    for (const ch of GOAL){ await gate(); goalTxt.textContent += ch; await sleep(34); }
    await sleep(500);
    for (let i = 0; i < LANES.length; i++){
      const d = LANES[i], el = L[i], u = el.querySelector('u'), dur = d.code.length * 520 + 300;
      await gate(); el.className = 'lane work'; stat.textContent = 'agents au travail · ' + d.n.toLowerCase(); pv.dataset.s = d.a;
      void u.offsetWidth; u.style.transition = `width ${dur}ms linear`; u.style.width = '100%';
      for (const t of d.code){ await sleep(dur / d.code.length); await gate(); addLine(t); }
      el.className = 'lane done'; pv.dataset.s = d.b; await sleep(260);
    }
    stat.textContent = 'livré ✓';
    await sleep(5200);
  }
  new IntersectionObserver(es => { heroVis = es[0].isIntersecting; }).observe($('#hero'));
  if (reduce) final(); else (async () => { while (true) await cycle(); })();
})();

/* ---------- fêtes de fin d'année : bonnet, vœux, feu d'artifice ----------
   Retirés automatiquement après cette date (changez-la ici pour prolonger ou raccourcir). */
const FESTIVE_UNTIL = Date.parse('2027-01-16T00:00:00Z');
(function(){
  if (Date.now() >= FESTIVE_UNTIL) return;
  document.body.classList.add('festive');
  const chip = $('#nyeChip');
  if (reduce) { chip.style.cursor = 'default'; chip.tabIndex = -1; return; }
  const cv = $('#fx'), g = cv.getContext('2d'), wish = $('#wish');
  const COL = ['#7cc4ff', '#f4ee5b', '#ffffff', '#2f6bff', '#cfe6ff', '#fff7a8'];
  let W = 0, H = 0, R = [], P = [], raf = 0, until = 0, nextR = 0, last = 0;
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); };
  size(); addEventListener('resize', size);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const rocket = () => R.push({ x: rnd(W * .12, W * .88), y: H + 8, vx: rnd(-.5, .5), vy: -rnd(9.5, 12.5), ty: rnd(H * .12, H * .42) });
  function boom(x, y){
    const n = W < 600 ? 44 : 78, ring = Math.random() < .4, c1 = COL[Math.floor(rnd(0, COL.length))], c2 = COL[Math.floor(rnd(0, COL.length))];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-.05, .05), s = ring ? rnd(3.6, 4.2) : rnd(.8, 5.4);
      P.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, k: rnd(.008, .016), c: i % 3 ? c1 : c2, r: rnd(1.2, 2.4) });
    }
  }
  function frame(t){
    const dt = Math.min(2.2, (t - (last || t)) / 16.7); last = t;
    if (!document.hidden) {
      if (t < until && t > nextR) { rocket(); nextR = t + rnd(320, 820); }
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
      R = R.filter(r => {
        r.x += r.vx * dt; r.y += r.vy * dt; r.vy += .17 * dt;
        g.globalAlpha = .9; g.fillStyle = '#fff7a8'; g.beginPath(); g.arc(r.x, r.y, 1.8, 0, 7); g.fill();
        if (r.vy > -1.2 || r.y <= r.ty) { boom(r.x, r.y); return false; }
        return true;
      });
      P = P.filter(p => {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(.985, dt); p.vy = p.vy * Math.pow(.985, dt) + .05 * dt; p.life -= p.k * dt;
        if (p.life <= 0) return false;
        g.globalAlpha = Math.min(1, p.life * 1.4); g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
        return true;
      });
      g.globalAlpha = 1;
    }
    if (t < until || R.length || P.length) raf = requestAnimationFrame(frame);
    else { g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); raf = 0; last = 0; }
  }
  function play(ms){
    until = performance.now() + ms; nextR = 0;
    wish.classList.remove('on'); void wish.offsetWidth; wish.classList.add('on');
    if (!raf) raf = requestAnimationFrame(frame);
  }
  chip.addEventListener('click', () => play(4500));
  let seen = false; try { seen = sessionStorage.getItem('nye2027') === '1'; sessionStorage.setItem('nye2027', '1'); } catch {}
  if (!seen) setTimeout(() => play(5200), 900);
})();

/* ---------- inscription ---------- */
const ov = $('#ov'), form = $('#form');
let lastFocus = null;
const RULES = {
  name: v => v.trim().length >= 2 ? '' : 'Indiquez votre nom complet.',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Entrez une adresse e-mail valide, par exemple nom@exemple.com.',
  phone: v => (/^\+?[\d\s().-]+$/.test(v.trim()) && v.replace(/\D/g,'').length >= 8) ? '' : 'Entrez votre numéro avec l’indicatif, par exemple +229 01 97 00 00 00.'
};
const setErr = (id, msg) => { $('#e-' + id).textContent = msg; $('#' + id).setAttribute('aria-invalid', msg ? 'true' : 'false'); };
Object.keys(RULES).forEach(id => {
  const i = $('#' + id);
  i.addEventListener('blur', () => { if (i.value) setErr(id, RULES[id](i.value)); });
  i.addEventListener('input', () => { $('#e-form').textContent = ''; if (i.getAttribute('aria-invalid') === 'true' && !RULES[id](i.value)) setErr(id, ''); });
});
function openModal(){
  if (cfg && (cfg.seatsLeft ?? 1) <= 0) { toast('Toutes les places sont prises.'); return; }
  if (cfg && cfg.paymentReady === false) { toast('Les inscriptions ouvrent bientôt.'); return; }
  lastFocus = document.activeElement; ov.classList.add('on'); document.body.style.overflow = 'hidden';
  setTimeout(() => $('#name').focus(), 50);
}
function closeModal(){ if (!ov.classList.contains('on')) return; ov.classList.remove('on'); document.body.style.overflow = ''; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
$$('[data-open]').forEach(b => b.addEventListener('click', openModal));
$('#close').addEventListener('click', closeModal);
ov.addEventListener('click', e => { if (e.target === ov) closeModal(); });
document.addEventListener('keydown', e => {
  if (!ov.classList.contains('on')) return;
  if (e.key === 'Escape') { closeModal(); return; }
  if (e.key !== 'Tab') return;
  const f = [...ov.querySelectorAll('button:not([disabled]),input')].filter(x => x.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
form.addEventListener('submit', async e => {
  e.preventDefault();
  let firstBad = null;
  Object.keys(RULES).forEach(id => { const m = RULES[id]($('#' + id).value); setErr(id, m); if (m && !firstBad) firstBad = $('#' + id); });
  if (firstBad) { firstBad.focus(); return; }
  const btn = $('#go'), err = $('#e-form');
  err.textContent = ''; btn.disabled = true; btn.innerHTML = '<span class="sp"></span>Un instant…';
  try {
    const r = await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: $('#name').value, email: $('#email').value, phone: $('#phone').value }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Une erreur est survenue. Réessayez.');
    btn.innerHTML = '<span class="sp"></span>Redirection vers le paiement…';
    try { localStorage.setItem('accessToken', d.token); } catch {}
    location.href = d.paymentLink;
  } catch (x) {
    err.textContent = x.message; btn.disabled = false; btn.textContent = 'Continuer vers le paiement';
  }
});
})();

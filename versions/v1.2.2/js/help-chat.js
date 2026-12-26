// Alluring Things by Liz: AI help chatbox (storefront + command centre).
// Talks to the Supabase Edge Function "help-chat". No secrets live here; only the public anon key from config.js.
import { CONFIG } from './config.js';

const SOURCE = document.body.dataset.helpSource === 'admin' ? 'admin' : 'storefront';
const ENDPOINT = CONFIG.SUPABASE_URL.replace(/\/$/, '') + '/functions/v1/help-chat';
const IS_DEMO = new URLSearchParams(location.search).has('demo');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Quietly remember the last few page errors so reports carry useful detail.
const errors = [];
const noteError = (msg) => { errors.push({ message: String(msg).slice(0, 300), at: new Date().toISOString() }); if (errors.length > 5) errors.shift(); };
window.addEventListener('error', (e) => noteError(e.message || (e.target && e.target.src ? 'Failed to load ' + e.target.src : 'Unknown error')), true);
window.addEventListener('unhandledrejection', (e) => noteError('Unhandled promise: ' + (e.reason && e.reason.message ? e.reason.message : e.reason)));

const COPY = SOURCE === 'admin' ? {
  title: 'Help for the command centre',
  greeting: "Hi! I'm the Alluring Things help assistant. Ask me how anything in the command centre works, or tell me if something isn't working.",
  quick: ['How do I snap and list a new piece?', 'How do I post a piece to Depop or Vinted?', 'Something in the command centre is not working'],
} : {
  title: 'Help from Alluring Things',
  greeting: "Hi, welcome to Alluring Things by Liz! I can help you find a piece, explain condition and delivery, or pass on a problem to the team.",
  quick: ['How do I reserve a piece?', 'How does delivery or pick-up work?', 'Something on the site is not working'],
};

const state = { open: false, busy: false, messages: [], suggest: false, suggestedSummary: '', view: 'chat', reported: null };

async function call(payload) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 30000);
  try {
    const r = await fetch(ENDPOINT, { method: 'POST', signal: ctrl.signal, headers: { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + CONFIG.SUPABASE_ANON_KEY }, body: JSON.stringify(payload) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok && !data.reply) throw new Error(data.error || ('HTTP ' + r.status));
    return data;
  } finally { clearTimeout(t); }
}

function mount() {
  const root = document.createElement('div');
  root.id = 'hcRoot';
  root.className = 'hc hc-' + SOURCE;
  root.innerHTML = `
    <button class="hc-fab" id="hcFab" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="hcPanel">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.9.7c0 1.6-2.4 2-2.4 3.3"/><circle cx="12" cy="16.6" r=".6" fill="currentColor"/></svg>
      <span>Help</span>
    </button>
    <section class="hc-panel" id="hcPanel" role="dialog" aria-modal="false" aria-labelledby="hcTitle" hidden>
      <header class="hc-head">
        <div><div class="hc-kicker">Alluring Things by Liz</div><b id="hcTitle">${esc(COPY.title)}</b></div>
        <button class="hc-x" id="hcClose" type="button" aria-label="Close help">&times;</button>
      </header>
      <div class="hc-body" id="hcBody" aria-live="polite"></div>
      <div class="hc-foot" id="hcFoot"></div>
    </section>`;
  document.body.appendChild(root);
  root.querySelector('#hcFab').addEventListener('click', () => toggle());
  root.querySelector('#hcClose').addEventListener('click', () => toggle(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.open) toggle(false); });
  render();
}

function toggle(force) {
  state.open = force === undefined ? !state.open : force;
  document.getElementById('hcPanel').hidden = !state.open;
  document.getElementById('hcFab').setAttribute('aria-expanded', String(state.open));
  document.getElementById('hcRoot').classList.toggle('open', state.open);
  if (state.open) { render(); setTimeout(() => document.getElementById('hcInput')?.focus({ preventScroll: true }), 50); }
}

function render() {
  const body = document.getElementById('hcBody');
  const foot = document.getElementById('hcFoot');
  if (!body) return;
  if (state.view === 'report') return renderReport(body, foot);
  if (state.view === 'done') return renderDone(body, foot);

  body.innerHTML = `<div class="hc-msg bot">${esc(COPY.greeting)}</div>` +
    (state.messages.length ? '' : `<div class="hc-quick">${COPY.quick.map(q => `<button type="button" class="hc-chip" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>`) +
    state.messages.map(m => `<div class="hc-msg ${m.role === 'user' ? 'me' : 'bot'}">${esc(m.content)}</div>`).join('') +
    (state.busy ? `<div class="hc-msg bot hc-typing" aria-label="Typing"><span></span><span></span><span></span></div>` : '');
  body.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => send(b.dataset.q)));

  foot.innerHTML = `
    <form class="hc-form" id="hcForm">
      <input class="hc-in" id="hcInput" type="text" maxlength="1000" placeholder="Type your question…" autocomplete="off" aria-label="Your message" ${state.busy ? 'disabled' : ''}>
      <button class="hc-send" type="submit" ${state.busy ? 'disabled' : ''}>Send</button>
    </form>
    <button type="button" class="hc-report ${state.suggest ? 'hot' : ''}" id="hcReportBtn">⚑ Report issue &amp; notify team</button>`;
  foot.querySelector('#hcForm').addEventListener('submit', (e) => { e.preventDefault(); const i = foot.querySelector('#hcInput'); const v = i.value.trim(); if (v) { i.value = ''; send(v); } });
  foot.querySelector('#hcReportBtn').addEventListener('click', () => { state.view = 'report'; render(); });
  body.scrollTop = body.scrollHeight;
}

function draftSummary() {
  if (state.suggestedSummary) return state.suggestedSummary;
  const users = state.messages.filter(m => m.role === 'user').map(m => m.content);
  return users.slice(-2).join(' / ').slice(0, 400);
}

function renderReport(body, foot) {
  body.innerHTML = `
    <p class="hc-lead">Tell us what's wrong and the team will be notified straight away.</p>
    <label class="hc-label" for="hcSummary">What happened?</label>
    <textarea class="hc-in hc-ta" id="hcSummary" maxlength="500" placeholder="Describe the issue">${esc(draftSummary())}</textarea>
    <div class="hc-two">
      <div><label class="hc-label" for="hcName">Name <span>(optional)</span></label><input class="hc-in" id="hcName" maxlength="80" autocomplete="name"></div>
      <div><label class="hc-label" for="hcEmail">Email <span>(optional)</span></label><input class="hc-in" id="hcEmail" type="email" maxlength="160" autocomplete="email" placeholder="If you'd like a reply"></div>
    </div>
    <p class="hc-err" id="hcErr" hidden></p>`;
  foot.innerHTML = `
    <div class="hc-actions">
      <button type="button" class="hc-back" id="hcBack">Back to chat</button>
      <button type="button" class="hc-send" id="hcSubmit">Send report</button>
    </div>`;
  foot.querySelector('#hcBack').addEventListener('click', () => { state.view = 'chat'; render(); });
  foot.querySelector('#hcSubmit').addEventListener('click', submitReport);
}

function renderDone(body, foot) {
  const r = state.reported || {};
  body.innerHTML = `<div class="hc-done"><div class="hc-tick">✓</div><b>Report received</b><p>${esc(r.reply || 'Thanks, your report has been sent to the team.')}</p>${r.ticketId && r.ticketId !== 'DEMO' ? `<p class="hc-ref">Reference: <b>${esc(String(r.ticketId).slice(0, 8).toUpperCase())}</b></p>` : ''}</div>`;
  foot.innerHTML = `<div class="hc-actions"><button type="button" class="hc-back" id="hcAgain">Back to chat</button><button type="button" class="hc-send" id="hcDoneClose">Close</button></div>`;
  foot.querySelector('#hcAgain').addEventListener('click', () => { state.view = 'chat'; state.suggest = false; render(); });
  foot.querySelector('#hcDoneClose').addEventListener('click', () => toggle(false));
}

async function send(text) {
  if (state.busy) return;
  state.messages.push({ role: 'user', content: text });
  state.busy = true; render();
  try {
    const out = await call({ mode: 'chat', source: SOURCE, pageUrl: location.href, messages: state.messages });
    state.messages.push({ role: 'assistant', content: out.reply || "Sorry, I couldn't answer that just now. You can report it below." });
    if (out.suggestReport) { state.suggest = true; if (out.suggestedSummary) state.suggestedSummary = out.suggestedSummary; }
  } catch (e) {
    state.messages.push({ role: 'assistant', content: "Sorry, I couldn't reach the help service just now. You can still tap \"Report issue & notify team\" below." });
    state.suggest = true;
  } finally { state.busy = false; render(); document.getElementById('hcInput')?.focus({ preventScroll: true }); }
}

async function submitReport() {
  const summary = document.getElementById('hcSummary').value.trim();
  const err = document.getElementById('hcErr');
  if (!summary) { err.textContent = 'Please describe the issue first.'; err.hidden = false; return; }
  const btn = document.getElementById('hcSubmit');
  btn.disabled = true; btn.textContent = 'Sending…';
  try {
    const out = await call({
      mode: 'report', source: SOURCE, pageUrl: location.href, messages: state.messages,
      reporterName: document.getElementById('hcName').value.trim() || undefined,
      reporterEmail: document.getElementById('hcEmail').value.trim() || undefined,
      summary, demo: IS_DEMO,
      clientMeta: { errors: errors.slice(-5), userAgent: navigator.userAgent.slice(0, 300), viewport: innerWidth + 'x' + innerHeight, language: navigator.language, demo: IS_DEMO },
    });
    if (!out.ok) throw new Error(out.error || 'failed');
    state.reported = out; state.view = 'done'; state.suggestedSummary = ''; render();
  } catch (e) {
    btn.disabled = false; btn.textContent = 'Send report';
    err.textContent = "Sorry, the report couldn't be sent. Please try again in a moment."; err.hidden = false;
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();

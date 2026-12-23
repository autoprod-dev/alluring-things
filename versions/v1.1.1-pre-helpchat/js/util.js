// Small shared helpers.
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = (n, dp = 0) => '$' + Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: dp, maximumFractionDigits: dp });
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36));
export const nowIso = () => new Date().toISOString();
export const daysAgo = (d) => new Date(Date.now() - d * 864e5).toISOString();
export function timeAgo(iso) {
  if (!iso) return '';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  if (s < 86400 * 7) return Math.floor(s / 86400) + 'd ago';
  return new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
}
let toastTimer;
export function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} ta.remove(); return ok; }
}
// Read a File into a downsized JPEG data URL (keeps phone photos small for upload / demo storage).
export function fileToDataUrl(file, max = 1100, q = 0.82) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => {
      const img = new Image();
      img.onerror = rej;
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', q));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
export function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
// The faint hanger-and-rail watermark from the Gemini draft.
export const WATERMARK = '<div class="watermark" aria-hidden="true"><svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#1E1B18" stroke-width="2.5"><line x1="90" y1="80" x2="90" y2="850"/><line x1="1350" y1="80" x2="1350" y2="850"/><line x1="60" y1="110" x2="1380" y2="110"/><line x1="55" y1="850" x2="125" y2="850"/><line x1="1315" y1="850" x2="1385" y2="850"/><path d="M230 110 C230 92, 248 92, 248 106 C248 116, 238 122, 238 130 L165 175 L312 175 L238 130"/><path d="M178 175 L162 490 L315 490 L298 175"/><path d="M1200 110 C1200 92, 1218 92, 1218 106 C1218 116, 1208 122, 1208 130 L1135 175 L1282 175 L1208 130"/><path d="M1148 175 L1132 520 L1285 520 L1268 175"/><path d="M720 220 C720 185, 758 185, 758 214 C758 232, 738 242, 738 258 L560 365 L916 365 L738 258" stroke-width="3"/></svg></div>';
export const STATUS_LABEL = { draft: 'Draft', listed: 'Listed', reserved: 'Reserved', sold: 'Sold' };
export const statusPill = (s) => `<span class="pill st-${s}"><span class="dot"></span>${STATUS_LABEL[s] || s}</span>`;

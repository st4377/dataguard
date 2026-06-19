/* ── utils.js — shared across all pages ─────── */

// ── TOAST ────────────────────────────────────────
window.toast = function(msg, type = 'ok', icon = '') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const icons = { ok: '✓', err: '✕', info: 'ℹ' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icon || icons[type] || '•'}</span><span>${msg}</span>`;
  root.appendChild(el);
  setTimeout(() => el.remove(), 3500);
};

// ── NAV ACTIVE STATE ──────────────────────────────
window.setActiveNav = function(id) {
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
};

// ── CSV PARSER ────────────────────────────────────
window.parseCSV = function(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return { headers: [], rows: [] };
  const headers = splitCSVLine(lines[0]).map(h => h.trim().replace(/^"|"$/g, ''));
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const vals = splitCSVLine(lines[i]);
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = (vals[idx] || '').trim().replace(/^"|"$/g, '');
    });
    rows.push(row);
  }
  return { headers, rows };
};

function splitCSVLine(line) {
  const result = [];
  let cur = '', inQ = false;
  for (const ch of line) {
    if (ch === '"') { inQ = !inQ; }
    else if (ch === ',' && !inQ) { result.push(cur); cur = ''; }
    else { cur += ch; }
  }
  result.push(cur);
  return result;
}

// ── EXPORT CSV ────────────────────────────────────
window.toCSVString = function(rows, headers) {
  const escape = v => {
    const s = String(v ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map(r => headers.map(h => escape(r[h])).join(','))].join('\n');
};

window.downloadFile = function(content, filename, mime = 'text/csv') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
};

// ── PHONE RULES ───────────────────────────────────
window.PHONE_RULES = {
  IN: { digits: 10, label: 'India',        prefix: '+91' },
  SG: { digits: 8,  label: 'Singapore',    prefix: '+65' },
  US: { digits: 10, label: 'USA',          prefix: '+1'  },
  UK: { digits: 10, label: 'UK',           prefix: '+44' },
  AU: { digits: 9,  label: 'Australia',    prefix: '+61' },
  AE: { digits: 9,  label: 'UAE',          prefix: '+971'},
  MY: { digits: 9,  label: 'Malaysia',     prefix: '+60' },
};

window.validatePhone = function(val, countries) {
  if (!val || !val.trim()) return { ok: false, reason: 'Phone is empty' };
  const stripped = val.replace(/[\s\-\+\(\)\.]/g, '');
  const digits = stripped.replace(/\D/g, '');
  for (const code of countries) {
    const rule = PHONE_RULES[code];
    if (!rule) continue;
    // allow exact digits, or digits with country code prepended
    if (digits.length === rule.digits) return { ok: true };
    // e.g. India: 91 + 10 digits = 12
    const withCode = rule.prefix.replace('+','').length + rule.digits;
    if (digits.length === withCode) return { ok: true };
  }
  const expected = countries
    .filter(c => PHONE_RULES[c])
    .map(c => `${PHONE_RULES[c].digits} digits (${PHONE_RULES[c].label})`)
    .join(' or ');
  const got = digits.length;
  return { ok: false, reason: `Expected ${expected} — got ${got} digit${got !== 1 ? 's' : ''}` };
};

// ── DATE VALIDATION ────────────────────────────────
window.DATE_FORMATS = {
  'YYYY-MM-DD':   { regex: /^\d{4}-\d{2}-\d{2}$/,   parse: s => { const [y,m,d]=s.split('-').map(Number); return {y,m,d}; }},
  'DD/MM/YYYY':   { regex: /^\d{2}\/\d{2}\/\d{4}$/,  parse: s => { const [d,m,y]=s.split('/').map(Number); return {y,m,d}; }},
  'MM/DD/YYYY':   { regex: /^\d{2}\/\d{2}\/\d{4}$/,  parse: s => { const [m,d,y]=s.split('/').map(Number); return {y,m,d}; }},
  'DD-MM-YYYY':   { regex: /^\d{2}-\d{2}-\d{4}$/,    parse: s => { const [d,m,y]=s.split('-').map(Number); return {y,m,d}; }},
  'YYYY/MM/DD':   { regex: /^\d{4}\/\d{2}\/\d{2}$/,  parse: s => { const [y,m,d]=s.split('/').map(Number); return {y,m,d}; }},
};

window.validateDate = function(val, fmt) {
  if (!val || !val.trim()) return { ok: false, reason: 'Date is empty' };
  val = val.trim();
  const spec = DATE_FORMATS[fmt];
  if (!spec) return { ok: false, reason: 'Unknown format' };
  if (!spec.regex.test(val)) return { ok: false, reason: `Expected ${fmt}` };
  const { y, m, d } = spec.parse(val);
  if (m < 1 || m > 12) return { ok: false, reason: 'Month out of range' };
  if (d < 1 || d > 31) return { ok: false, reason: 'Day out of range' };
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d)
    return { ok: false, reason: 'Invalid calendar date' };
  return { ok: true };
};

// ── EMAIL VALIDATION ──────────────────────────────
window.validateEmail = function(val) {
  if (!val || !val.trim()) return { ok: false, reason: 'Email is empty' };
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val.trim())
    ? { ok: true }
    : { ok: false, reason: 'Invalid email format' };
};

// ── AMOUNT VALIDATION ─────────────────────────────
window.validateAmount = function(val) {
  if (!val || !val.trim()) return { ok: false, reason: 'Amount is empty' };
  const n = parseFloat(val.replace(/[,$₹£€]/g, ''));
  if (isNaN(n)) return { ok: false, reason: 'Not a valid number' };
  if (n < 0)    return { ok: false, reason: 'Negative amount' };
  return { ok: true };
};

// ── COLUMN TYPE GUESSER ───────────────────────────
window.guessType = function(header) {
  const h = header.toLowerCase();
  if (/phone|mobile|contact|tel/.test(h))         return 'phone';
  if (/date|time|created|updated|timestamp/.test(h)) return 'date';
  if (/amount|price|total|value|cost|sum/.test(h))  return 'amount';
  if (/email|mail/.test(h))                          return 'email';
  if (/payment|mode|method|channel/.test(h))         return 'payment';
  if (/order.*id|id.*order|transaction|txn/.test(h)) return 'order_id';
  if (/product|item|sku|name/.test(h))               return 'product';
  if (/country|nation/.test(h))                      return 'country';
  if (/city|state|region|zip|pincode/.test(h))       return 'location';
  return 'text';
};

// ── PAYMENT MODE VALIDATOR ────────────────────────
const VALID_PAYMENT_MODES = ['upi','card','cash','netbanking','net banking','wallet','emi','credit','debit','neft','rtgs','imps','paypal','stripe'];
window.validatePayment = function(val) {
  if (!val || !val.trim()) return { ok: false, reason: 'Payment mode is empty' };
  return VALID_PAYMENT_MODES.includes(val.trim().toLowerCase())
    ? { ok: true }
    : { ok: false, reason: `Unrecognised payment mode: "${val}"` };
};

// ── SESSION STORE (pass data between pages) ────────
window.store = {
  set(key, val) { try { sessionStorage.setItem('dg_' + key, JSON.stringify(val)); } catch(e){} },
  get(key)      { try { const v = sessionStorage.getItem('dg_' + key); return v ? JSON.parse(v) : null; } catch(e){ return null; } },
  clear(key)    { sessionStorage.removeItem('dg_' + key); }
};

// ── FILE SIZE FORMATTER ───────────────────────────
window.fmtSize = function(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes/1024).toFixed(1) + ' KB';
  return (bytes/1048576).toFixed(1) + ' MB';
};

// ── NUMBER FORMATTER ──────────────────────────────
window.fmtNum = function(n) {
  return n >= 1000 ? (n/1000).toFixed(1) + 'k' : String(n);
};

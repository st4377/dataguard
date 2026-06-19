/* ── validator.js — core validation engine ─── */

/**
 * validateDataset
 * @param {Object[]} rows  - parsed CSV rows
 * @param {string[]} headers
 * @param {Object}   config - { countries, dateFormat, validatePayment, strictMode }
 * @returns {Object} { results, summary, issueMap }
 */
window.validateDataset = function(rows, headers, config) {
  const {
    countries   = ['IN'],
    dateFormat  = 'YYYY-MM-DD',
    checkPayment = true,
    strictMode  = false,
  } = config;

  const colTypes = {};
  headers.forEach(h => { colTypes[h] = guessType(h); });

  const issueMap = {};   // issue text → count
  const results  = [];

  rows.forEach((row, idx) => {
    const issues  = [];
    const rowData = { ...row };
    let   valid   = true;

    headers.forEach(h => {
      const type = colTypes[h];
      const val  = row[h];

      // ── phone ────────────────────────────────────
      if (type === 'phone') {
        const r = validatePhone(val, countries);
        if (!r.ok) {
          valid = false;
          issues.push({ col: h, sev: 'error', msg: r.reason });
          tally(issueMap, `Phone · ${r.reason}`);
        }
      }

      // ── date ─────────────────────────────────────
      else if (type === 'date') {
        const r = validateDate(val, dateFormat);
        if (!r.ok) {
          valid = false;
          issues.push({ col: h, sev: 'error', msg: `[${h}] ${r.reason}` });
          tally(issueMap, `Date · ${r.reason}`);
        }
      }

      // ── amount ───────────────────────────────────
      else if (type === 'amount') {
        const r = validateAmount(val);
        if (!r.ok) {
          valid = false;
          issues.push({ col: h, sev: 'error', msg: `[${h}] ${r.reason}` });
          tally(issueMap, `Amount · ${r.reason}`);
        }
      }

      // ── email ────────────────────────────────────
      else if (type === 'email') {
        if (val && val.trim()) {
          const r = validateEmail(val);
          if (!r.ok) {
            valid = false;
            issues.push({ col: h, sev: 'error', msg: `[${h}] ${r.reason}` });
            tally(issueMap, `Email · ${r.reason}`);
          }
        }
      }

      // ── payment mode ─────────────────────────────
      else if (type === 'payment' && checkPayment) {
        if (val && val.trim()) {
          const r = validatePayment(val);
          if (!r.ok) {
            issues.push({ col: h, sev: 'warn', msg: r.reason });
            tally(issueMap, `Payment · ${r.reason}`);
            if (strictMode) valid = false;
          }
        }
      }

      // ── order id / required fields ───────────────
      if (type === 'order_id' && (!val || !val.trim())) {
        issues.push({ col: h, sev: 'warn', msg: `[${h}] Order ID is missing` });
        tally(issueMap, 'Order ID · missing');
        if (strictMode) valid = false;
      }

      // ── duplicate detection (mark for later) ─────
      rowData['__type_' + h] = type;
    });

    rowData['_row']    = idx + 2;   // 1-indexed + header
    rowData['_valid']  = valid;
    rowData['_issues'] = issues;
    rowData['_issueSummary'] = issues.map(i => i.msg).join(' | ');
    results.push(rowData);
  });

  // ── duplicate order ID detection ──────────────────
  const orderIdCol = headers.find(h => guessType(h) === 'order_id');
  if (orderIdCol) {
    const seen = {};
    results.forEach(r => {
      const v = r[orderIdCol];
      if (!v) return;
      seen[v] = (seen[v] || 0) + 1;
    });
    Object.entries(seen).filter(([,c]) => c > 1).forEach(([v, c]) => {
      results.forEach(r => {
        if (r[orderIdCol] === v) {
          r._valid = false;
          r._issues.push({ col: orderIdCol, sev: 'error', msg: `Duplicate order ID: ${v}` });
          r._issueSummary += ` | Duplicate order ID: ${v}`;
        }
      });
      tally(issueMap, `Duplicate order ID · ${v} (${c}x)`);
    });
  }

  const validRows   = results.filter(r => r._valid);
  const invalidRows = results.filter(r => !r._valid);

  const summary = {
    total:   results.length,
    valid:   validRows.length,
    invalid: invalidRows.length,
    pct:     results.length ? Math.round(validRows.length / results.length * 100) : 0,
    issueTypes: Object.keys(issueMap).length,
    colTypes,
  };

  return { results, summary, issueMap, validRows, invalidRows };
};

function tally(map, key) { map[key] = (map[key] || 0) + 1; }

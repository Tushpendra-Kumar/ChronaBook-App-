/**
 * dataManagementService.js
 * Central data-management service. Reads from existing module storage keys.
 * Never writes sensitive auth/PIN/token data to exports.
 * No new storage architecture — reuses tushu_${userId}_${type} pattern.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  getTasks, getNotes, getExpenses, getShoppingLists, getKhataContacts,
  getGoals, getVehicles, getBills, getEmis, getFamilyEvents, getPersonalEvents,
  getWebsiteLinks, getMusic, getWorkTasks, getSavings, getDocuments, getMedicines,
  getMoviesSeries
} from './personalDataService';
import { getReminders } from './reminderService';
import { getEvents }    from './calendarService';
import { getAttachments } from './attachmentService';
import { getReportHistory } from './reportService';
import { getBackupHistory } from './backupService';

// ── Activity log ─────────────────────────────────────────────────────────────
const ACTIVITY_KEY = (uid) => `tushu_dm_activity_${uid}`;
const uuidShort = () => Date.now().toString(36) + Math.random().toString(36).slice(2,5);

export const getActivity = async (uid) => {
  try { const d = await AsyncStorage.getItem(ACTIVITY_KEY(uid)); return d ? JSON.parse(d) : []; }
  catch { return []; }
};
const logActivity = async (uid, type, detail) => {
  const list = await getActivity(uid);
  const updated = [{ id: uuidShort(), type, detail, ts: Date.now() }, ...list].slice(0, 30);
  await AsyncStorage.setItem(ACTIVITY_KEY(uid), JSON.stringify(updated));
};

// ── Safe fetch wrapper ────────────────────────────────────────────────────────
const safe = async (fn, fb=[]) => { try { const r = await fn(); return r ?? fb; } catch { return fb; } };

// ── Module definitions ────────────────────────────────────────────────────────
// Sensitive modules excluded from export (wallet credentials, vault, auth)
const SENSITIVE_KEYS = new Set(['vault_credentials','wallet_records','wallet_history','wallet_recyclebin']);

export const DATA_MODULES = [
  { key:'tasks',         label:'Daily Planner',                fn: (uid)=>getTasks(uid)       },
  { key:'work_tasks',    label:'Work Tasks',                   fn: (uid)=>getWorkTasks(uid)   },
  { key:'notes',         label:'Quick Notes',                  fn: (uid)=>getNotes(uid)       },
  { key:'expenses',      label:'Expense Tracker',              fn: (uid)=>getExpenses(uid)    },
  { key:'shopping_lists',label:'Shopping List',                fn: (uid)=>getShoppingLists(uid)},
  { key:'khata',         label:'Khata Book',                   fn: (uid)=>getKhataContacts(uid)},
  { key:'goals',         label:'Goals & Savings',              fn: (uid)=>getGoals(uid)       },
  { key:'vehicles',      label:'Vehicle Manager',              fn: (uid)=>getVehicles(uid)    },
  { key:'bills',         label:'Bills & Payments',             fn: (uid)=>getBills(uid)       },
  { key:'emis',          label:'EMI Reminder',                 fn: (uid)=>getEmis(uid)        },
  { key:'family_events', label:'Family Events',                fn: (uid)=>getFamilyEvents(uid)},
  { key:'personal_events',label:'Personal Events',            fn: (uid)=>getPersonalEvents(uid)},
  { key:'website_links', label:'Advanced Website Manager',     fn: (uid)=>getWebsiteLinks(uid)},
  { key:'my_music',      label:'My Music — Advanced',          fn: (uid)=>getMusic(uid)       },
  { key:'movies_series', label:'Movies & Series',              fn: (uid)=>getMoviesSeries(uid)},
  { key:'reminders',     label:'Advanced Reminders',           fn: (uid)=>getReminders(uid)   },
  { key:'calendar',      label:'Advanced Calendar',            fn: (uid)=>getEvents(uid)      },
  { key:'attachments',   label:'Extra Storage & Attachments',  fn: (uid)=>getAttachments(uid) },
  { key:'savings',       label:'Savings Records',              fn: (uid)=>getSavings(uid)     },
  { key:'documents',     label:'Documents',                    fn: (uid)=>getDocuments(uid)   },
  { key:'medicines',     label:'Medicines',                    fn: (uid)=>getMedicines(uid)   },
];

// ── Compute overview & per-module stats ───────────────────────────────────────
export const computeDataOverview = async (userId) => {
  const results = await Promise.all(
    DATA_MODULES.map(async (m) => {
      const data = await safe(() => m.fn(userId));
      const arr  = Array.isArray(data) ? data : (data ? [data] : []);
      const count = arr.length;
      // find latest updatedAt or createdAt
      let latest = null;
      arr.forEach(item => {
        const ts = item.updatedAt || item.createdAt || item.date;
        if (ts && (!latest || ts > latest)) latest = ts;
      });
      // rough byte estimate
      let bytes = 0;
      try { bytes = JSON.stringify(arr).length; } catch {}
      return { ...m, count, latest, bytes };
    })
  );
  const totalRecords  = results.reduce((s, r) => s + r.count, 0);
  const activeModules = results.filter(r => r.count > 0).length;
  const totalBytes    = results.reduce((s, r) => s + r.bytes, 0);
  const latestAll     = results.map(r=>r.latest).filter(Boolean).sort().pop() || null;
  return { modules: results, totalRecords, activeModules, totalBytes, latestAll };
};

// ── Format bytes ──────────────────────────────────────────────────────────────
export const fmtBytes = (b) => {
  if (!b) return '0 B';
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b/1024).toFixed(1)} KB`;
  return `${(b/1048576).toFixed(2)} MB`;
};

// ── Format date ───────────────────────────────────────────────────────────────
export const fmtTs = (ts) => {
  if (!ts) return 'Never';
  const d = new Date(ts);
  if (isNaN(d)) return 'Never';
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  return isToday
    ? `Today, ${d.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}`
    : d.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});
};

// ── Escape HTML safely ───────────────────────────────────────────────────────
const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const formatINR = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// ── Build Clean Monochrome Printable PDF / HTML Report ───────────────────────
export const buildPDFReportHTML = (moduleSections, reportTitle = 'ChronaBook Data Report') => {
  const generatedStr = new Date().toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  const sectionsHtml = moduleSections.map(sec => {
    if (sec.key === 'khata') {
      const contacts = sec.records || [];
      if (contacts.length === 0) {
        return `<div class="section"><h2>${esc(sec.label)}</h2><p class="empty">No records found.</p></div>`;
      }
      const contactCards = contacts.map(c => {
        const txns = Array.isArray(c.transactions) ? c.transactions : [];
        let given = 0, got = 0;
        const rows = txns.map(t => {
          const amt = parseFloat(t.amount) || 0;
          const isGive = t.type === 'give' || t.type === 'gave' || t.type === 'given';
          if (isGive) given += amt; else got += amt;
          const dt = t.date ? new Date(t.date).toLocaleDateString('en-IN') : '-';
          return `
            <tr>
              <td>${esc(dt)}</td>
              <td>${esc(t.note || t.description || '-')}</td>
              <td class="num neg">${isGive ? formatINR(amt) : '-'}</td>
              <td class="num pos">${!isGive ? formatINR(amt) : '-'}</td>
            </tr>`;
        }).join('');
        const net = got - given;
        const netLabel = net >= 0 ? `To Receive / Settled: ${formatINR(Math.abs(net))}` : `Pending Balance: ${formatINR(Math.abs(net))}`;
        return `
          <div class="khata-card">
            <div class="khata-head">
              <div>
                <div class="khata-name">${esc(c.name || 'Unnamed Person')}</div>
                ${c.phone ? `<div class="khata-phone">${esc(c.phone)}</div>` : ''}
              </div>
              <div class="khata-net ${net >= 0 ? 'pos' : 'neg'}">${esc(netLabel)}</div>
            </div>
            <div class="summary-row">
              <div class="pill">You Gave: <strong>${formatINR(given)}</strong></div>
              <div class="pill">You Got: <strong>${formatINR(got)}</strong></div>
              <div class="pill">Entries: <strong>${txns.length}</strong></div>
            </div>
            ${txns.length > 0 ? `
              <table>
                <thead><tr><th>Date</th><th>Note</th><th class="num">You Gave</th><th class="num">You Got</th></tr></thead>
                <tbody>${rows}</tbody>
              </table>
            ` : `<p class="empty">No transactions yet.</p>`}
          </div>`;
      }).join('');
      return `<div class="section"><h2>${esc(sec.label)}</h2>${contactCards}</div>`;
    }

    const records = Array.isArray(sec.records) ? sec.records : [];
    if (records.length === 0) {
      return `<div class="section"><h2>${esc(sec.label)}</h2><p class="empty">No records found.</p></div>`;
    }
    const skip = new Set(['id', 'user_id', 'userId', 'transactions', 'localUri', 'uri']);
    const cols = [...new Set(records.flatMap(r => (r && typeof r === 'object') ? Object.keys(r) : []))]
      .filter(k => !skip.has(k))
      .slice(0, 6);

    const head = cols.map(c => `<th>${esc(c.replace(/[_]/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase()))}</th>`).join('');
    const body = records.map(r => {
      const cells = cols.map(c => {
        let val = r[c];
        if (val && typeof val === 'object') val = Array.isArray(val) ? `${val.length} items` : JSON.stringify(val);
        return `<td>${esc(val ?? '-')}</td>`;
      }).join('');
      return `<tr>${cells}</tr>`;
    }).join('');

    return `
      <div class="section">
        <div class="sec-head">
          <h2>${esc(sec.label)}</h2>
          <span class="count">${records.length} record${records.length !== 1 ? 's' : ''}</span>
        </div>
        <table>
          <thead><tr>${head}</tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>`;
  }).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(reportTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 28px; background: #F5F5F7; color: #111216; }
    .doc { max-width: 820px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; border: 1px solid #E5E7EB; padding: 28px; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111216; padding-bottom: 16px; margin-bottom: 22px; }
    h1 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.3px; }
    .sub { color: #6B7280; font-size: 12px; margin-top: 4px; }
    .badge { background: #111216; color: #FFFFFF; font-size: 11px; font-weight: 700; padding: 5px 10px; border-radius: 999px; }
    .section { margin-bottom: 24px; }
    .sec-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
    h2 { margin: 0 0 10px; font-size: 15px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.6px; }
    .sec-head h2 { margin: 0; }
    .count { font-size: 11.5px; color: #6B7280; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 12.5px; }
    th { text-align: left; background: #F5F5F7; color: #374151; font-weight: 700; padding: 9px 10px; border: 1px solid #E5E7EB; }
    td { padding: 8px 10px; border: 1px solid #E5E7EB; vertical-align: top; word-break: break-word; }
    tr:nth-child(even) td { background: #FAFAFB; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .pos { color: #16A34A; font-weight: 700; }
    .neg { color: #DC2626; font-weight: 700; }
    .khata-card { border: 1px solid #E5E7EB; border-radius: 12px; padding: 14px; margin-bottom: 14px; }
    .khata-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 10px; }
    .khata-name { font-size: 16px; font-weight: 800; }
    .khata-phone { font-size: 12px; color: #6B7280; margin-top: 2px; }
    .khata-net { font-size: 13px; font-weight: 800; }
    .summary-row { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
    .pill { background: #F5F5F7; border: 1px solid #E5E7EB; border-radius: 8px; padding: 4px 10px; font-size: 11.5px; }
    .empty { color: #6B7280; font-size: 12.5px; font-style: italic; margin: 6px 0; }
    .footer { text-align: center; border-top: 1px solid #E5E7EB; margin-top: 24px; padding-top: 14px; font-size: 11.5px; color: #6B7280; }
    @media print { body { background: #FFFFFF; padding: 0; } .doc { border: none; padding: 10px; } }
  </style>
</head>
<body>
  <div class="doc">
    <div class="top">
      <div>
        <h1>${esc(reportTitle)}</h1>
        <div class="sub">Generated on ${esc(generatedStr)}</div>
      </div>
      <div class="badge">PDF Report</div>
    </div>
    ${sectionsHtml}
    <div class="footer">Powered by <strong>CodeByTushu</strong> · Secure. Reliable. Trusted.</div>
  </div>
</body>
</html>`;
};

// ── Export all/selected (PDF Report default + Khata Person filter) ───────────
export const exportData = async (userId, selectedKeys, format = 'PDF', options = {}) => {
  const modules = DATA_MODULES.filter(m => selectedKeys.includes(m.key) && !SENSITIVE_KEYS.has(m.key));
  const khataContactId = options?.khataContactId || null;

  if (format === 'PDF') {
    const sections = [];
    let activityNote = `Exported ${modules.length} module(s) as PDF Report`;
    for (const m of modules) {
      let records = await safe(() => m.fn(userId));
      if (!Array.isArray(records)) records = records ? [records] : [];
      if (m.key === 'khata' && khataContactId && khataContactId !== 'ALL') {
        const match = records.filter(c => c.id === khataContactId);
        records = match;
        if (match[0]?.name) {
          activityNote = `Exported Khata Book (${match[0].name}) as PDF Report`;
        }
      }
      sections.push({ key: m.key, label: m.label, records });
    }

    const title = modules.length === 1
      ? `${modules[0].label}${khataContactId && khataContactId !== 'ALL' && sections[0]?.records?.[0]?.name ? ' — ' + sections[0].records[0].name : ''} Report`
      : 'ChronaBook Full Data Report';
    const html = buildPDFReportHTML(sections, title);
    const filename = `ChronaBook_Report_${new Date().toISOString().slice(0, 10)}.html`;

    if (Platform.OS === 'web') {
      try {
        const w = window.open('', '_blank');
        if (w) {
          w.document.open();
          w.document.write(html);
          w.document.close();
          setTimeout(() => { try { w.print(); } catch {} }, 400);
        }
        await logActivity(userId, 'export', activityNote);
        return { success: true };
      } catch (e) { return { success: false, error: e.message }; }
    } else {
      try {
        const { sharePdfNative } = require('./reportService');
        const pdfFilename = `ChronaBook_Report_${new Date().toISOString().slice(0, 10)}.pdf`;
        const pdfSections = [];

        for (const sec of sections) {
          if (sec.key === 'khata') {
            if (!sec.records.length) {
              pdfSections.push({
                title: 'Khata Book',
                countLabel: '0 people',
                type: 'table',
                columns: [],
                rows: [],
                emptyText: 'No Khata Book records found.',
              });
            } else {
              for (const c of sec.records) {
                const txns = Array.isArray(c.transactions) ? c.transactions : [];
                const totalGave = txns.filter(t => t.type === 'gave' || t.type === 'GAVE').reduce((s, t) => s + (parseFloat(t.amount) || 0), 0);
                const totalGot = txns.filter(t => t.type === 'got' || t.type === 'GOT').reduce((s, t) => s + (parseFloat(t.amount) || 0), 0);
                const net = totalGave - totalGot;
                pdfSections.push({
                  title: `Khata — ${c.name || 'Person'}`,
                  countLabel: net >= 0 ? `To Receive: Rs.${net}` : `To Pay: Rs.${Math.abs(net)}`,
                  type: 'table',
                  columns: ['Date', 'Type', 'Amount', 'Note'],
                  rows: txns.map(t => [
                    t.date || (t.createdAt ? new Date(t.createdAt).toLocaleDateString('en-IN') : '-'),
                    (t.type || '').toUpperCase() === 'GAVE' ? 'You Gave' : 'You Got',
                    `Rs.${parseFloat(t.amount || 0).toLocaleString('en-IN')}`,
                    t.note || t.description || '-',
                  ]),
                  emptyText: `No transactions recorded for ${c.name || 'this person'}.`,
                });
              }
            }
          } else {
            const recs = sec.records || [];
            const rows = recs.map(r => [
              r.title || r.name || r.subject || r.label || '-',
              r.category || r.type || r.status || '-',
              r.amount !== undefined ? `Rs.${parseFloat(r.amount || 0).toLocaleString('en-IN')}` : (r.quantity || '-'),
              r.date || r.dueDate || (r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN') : '-'),
            ]);
            pdfSections.push({
              title: sec.label,
              countLabel: `${recs.length} records`,
              type: 'table',
              columns: ['Title / Item', 'Category / Status', 'Amount / Qty', 'Date'],
              rows,
              emptyText: `No records found in ${sec.label}.`,
            });
          }
        }

        const payload = {
          filename: pdfFilename,
          title,
          subtitle: `Modules included: ${sections.length}`,
          meta: `Generated: ${new Date().toLocaleString('en-IN')}`,
          footer: 'Powered by CodeByTushu · Secure. Reliable. Trusted.',
          sections: pdfSections,
        };
        const res = await sharePdfNative(payload, 'Share / Save PDF Report');
        if (res === true || res?.success === true) {
          await logActivity(userId, 'export', activityNote);
          return { success: true };
        }
        return { success: false, error: res?.error || 'Export failed.' };
      } catch (e) { return { success: false, error: e.message }; }
    }
  }

  const bundle  = { exportedAt: new Date().toISOString(), userId: 'private', version: 1, modules: {} };
  for (const m of modules) {
    bundle.modules[m.key] = await safe(() => m.fn(userId));
  }

  let content = '';
  let filename = `tushu_export_${new Date().toISOString().slice(0,10)}`;

  if (format === 'JSON') {
    content  = JSON.stringify(bundle, null, 2);
    filename += '.json';
  } else {
    const lines = [`# ChronaBook Data Export — ${bundle.exportedAt}`, ''];
    for (const [modKey, records] of Object.entries(bundle.modules)) {
      const label = DATA_MODULES.find(m=>m.key===modKey)?.label || modKey;
      lines.push(`## ${label}`);
      if (!Array.isArray(records) || records.length === 0) { lines.push('No data'); lines.push(''); continue; }
      const cols = [...new Set(records.flatMap(r=>Object.keys(r)))].filter(c=>!['id'].includes(c));
      lines.push(cols.join(','));
      records.forEach(r => lines.push(cols.map(c => `"${String(r[c]??'').replace(/"/g,'""')}"`).join(',')));
      lines.push('');
    }
    content  = lines.join('\n');
    filename += '.csv';
  }

  const mime = format === 'JSON' ? 'application/json' : 'text/csv';

  if (Platform.OS === 'web') {
    try {
      const blob = new Blob([content], { type: mime });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      await logActivity(userId, 'export', `Exported ${modules.length} module(s) as ${format}`);
      return { success: true };
    } catch (e) { return { success: false, error: e.message }; }
  } else {
    try {
      const FileSystem = require('expo-file-system');
      const Sharing    = require('expo-sharing');
      const path = FileSystem.cacheDirectory + filename;
      await FileSystem.writeAsStringAsync(path, content, { encoding: FileSystem.EncodingType.UTF8 });
      await Sharing.shareAsync(path);
      await logActivity(userId, 'export', `Exported ${modules.length} module(s) as ${format}`);
      return { success: true };
    } catch (e) { return { success: false, error: e.message }; }
  }
};

// ── Import / restore ──────────────────────────────────────────────────────────
export const validateImportBundle = (json) => {
  try {
    const parsed = typeof json === 'string' ? JSON.parse(json) : json;
    if (!parsed || typeof parsed !== 'object') return { valid: false, error: 'Invalid JSON structure.' };
    if (!parsed.version || !parsed.modules) return { valid: false, error: 'Unsupported or missing version/modules field.' };
    if (typeof parsed.modules !== 'object') return { valid: false, error: 'Invalid modules field.' };
    const knownKeys = new Set(DATA_MODULES.map(m=>m.key));
    const found = Object.keys(parsed.modules).filter(k => knownKeys.has(k));
    if (found.length === 0) return { valid: false, error: 'No supported modules found in this export file.' };
    return { valid: true, parsed, found };
  } catch { return { valid: false, error: 'File could not be parsed. Make sure it is a valid JSON export.' }; }
};

// ── Storage key overrides for modules that use non-standard key patterns ──────
// personalDataService uses: tushu_${userId}_${modKey}
// But some services use their own key patterns:
const STORAGE_KEY_OVERRIDES = {
  reminders:   (uid) => `tushu_advanced_reminders_${uid}`,
  calendar:    (uid) => `tushu_calendar_events_${uid}`,
  attachments: (uid) => `tushu_attachments_${uid}`,
};
const getStorageKey = (userId, modKey) =>
  STORAGE_KEY_OVERRIDES[modKey]
    ? STORAGE_KEY_OVERRIDES[modKey](userId)
    : `tushu_${userId}_${modKey}`;

export const importData = async (userId, bundle, strategy) => {
  let imported = 0;
  let skipped  = 0;
  for (const [modKey, records] of Object.entries(bundle.modules)) {
    if (SENSITIVE_KEYS.has(modKey)) continue;
    if (!Array.isArray(records) || records.length === 0) continue;
    const storageKey = getStorageKey(userId, modKey);
    if (strategy === 'replace') {
      await AsyncStorage.setItem(storageKey, JSON.stringify(records));
      imported += records.length;
    } else {
      // 'add' — merge avoiding duplicate IDs
      let existing = [];
      try { const d = await AsyncStorage.getItem(storageKey); existing = d ? JSON.parse(d) : []; } catch {}
      const existingIds = new Set(existing.map(r => r.id));
      const toAdd = records.filter(r => r.id && !existingIds.has(r.id));
      skipped += records.length - toAdd.length;
      imported += toAdd.length;
      if (toAdd.length > 0) await AsyncStorage.setItem(storageKey, JSON.stringify([...existing, ...toAdd]));
    }
  }
  await logActivity(userId, 'import', `Imported ${imported} records (${skipped} duplicates skipped, strategy: ${strategy})`);
  return { success: true, imported, skipped };
};

const _buildImportFns = async () => ({
  importMerge: async (key, records) => records
});

// ── Clear specific module data ─────────────────────────────────────────────────
export const clearModuleData = async (userId, moduleKey) => {
  if (SENSITIVE_KEYS.has(moduleKey)) return { success: false, error: 'Cannot clear this module from here.' };
  const storageKey = `tushu_${userId}_${moduleKey}`;
  await AsyncStorage.removeItem(storageKey);
  const label = DATA_MODULES.find(m=>m.key===moduleKey)?.label || moduleKey;
  await logActivity(userId, 'clear', `Cleared all data from ${label}`);
  return { success: true };
};

// ── Backup summary (reads backupService) ─────────────────────────────────────
export const getBackupSummary = async (userId) => {
  try {
    const history = await getBackupHistory(userId);
    if (!history || history.length === 0) return null;
    const latest = history[0];
    return { count: history.length, latest, latestDate: latest.createdAt || latest.timestamp };
  } catch { return null; }
};

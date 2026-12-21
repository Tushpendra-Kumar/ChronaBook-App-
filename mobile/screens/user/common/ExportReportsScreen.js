import React, { useContext, useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, ActivityIndicator, TextInput, Platform,
  RefreshControl, Switch, Alert, StatusBar
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemedStyles, useDarkColors } from '../../../utils/useThemedStyles';
import { useFocusEffect } from '@react-navigation/native';
import {
  ChevronLeft, ChevronDown, FileText, Download,
  Trash2, Eye, Search, Clock, CheckCircle, AlertTriangle,
  BarChart2, Plus, X
} from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import SecurityFooter from '../../../components/SecurityFooter';
import {
  REPORT_MODULES, generateReport, toCSV, toJSON, toHTML,
  downloadOnWeb, printOnWeb, shareNative, sharePdfNative, buildReportPdfPayload,
  getReportHistory, addReportToHistory, deleteReportFromHistory,
  fmtCur
} from '../../../services/reportService';
import { RANGES } from '../../../services/analyticsService';

const SMART_RANGES = RANGES.filter(r => r !== 'Custom');
const EXPORT_FORMATS = ['CSV', 'JSON', 'PDF'];

export default function ExportReportsScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
  const { user } = useContext(AuthContext);
  const [step, setStep]         = useState('home');

  // Config state
  const [selectedModule, setSelectedModule] = useState(null);
  const [range, setRange]                   = useState('This Month');
  const [customStart, setCustomStart]       = useState('');
  const [customEnd, setCustomEnd]           = useState('');
  const [customErr, setCustomErr]           = useState('');
  const [showRangePicker, setShowRangePicker] = useState(false);
  const [showModulePicker, setShowModulePicker] = useState(false);
  const [opts, setOpts] = useState({
    includeSummary: true, includeDetails: true,
    includeDates: true, includeCategories: true, includeNotes: true
  });

  // Report state
  const [report, setReport]     = useState(null);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');

  // Export state
  const [exporting, setExporting] = useState('');
  const [exportMsg, setExportMsg] = useState('');

  // History state
  const [history, setHistory]   = useState([]);
  const [histLoading, setHistLoading] = useState(true);
  const [histSearch, setHistSearch]   = useState('');
  const [refreshing, setRefreshing]   = useState(false);

  const loadHistory = useCallback(async (isRefresh=false) => {
    if (!user?.user_id) return;
    if (isRefresh) setRefreshing(true); else setHistLoading(true);
    const h = await getReportHistory(user.user_id);
    setHistory(h);
    setHistLoading(false);
    setRefreshing(false);
  }, [user?.user_id]);

  useFocusEffect(useCallback(() => { loadHistory(); }, [loadHistory]));

  // ── Display (DD/MM/YYYY) ↔ ISO (YYYY-MM-DD) helpers ──────────────────────
  const displayToISO = (disp) => {
    const digits = disp.replace(/[^0-9]/g, '');
    if (digits.length !== 8) return null;
    const d = digits.slice(0, 2), m = digits.slice(2, 4), y = digits.slice(4, 8);
    const iso = `${y}-${m}-${d}`;
    const dt = new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
    if (dt.getFullYear() !== parseInt(y) || dt.getMonth() !== parseInt(m) - 1 || dt.getDate() !== parseInt(d)) return null;
    if (parseInt(m) < 1 || parseInt(m) > 12) return null;
    return iso;
  };
  const isoToDisplay = (iso) => {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  };

  // ── Validate custom date ───────────────────────────────────────────────────
  const validateCustom = () => {
    setCustomErr('');
    if (!customStart || !customEnd) { setCustomErr('Both dates required.'); return false; }
    const isoStart = displayToISO(customStart);
    const isoEnd   = displayToISO(customEnd);
    if (!isoStart) { setCustomErr('Invalid start date. Enter as DD/MM/YYYY (e.g. 01/09/2026).'); return false; }
    if (!isoEnd)   { setCustomErr('Invalid end date. Enter as DD/MM/YYYY (e.g. 30/09/2026).'); return false; }
    if (isoStart > isoEnd) { setCustomErr('Start date must be before end date.'); return false; }
    return { isoStart, isoEnd };
  };

  // ── Generate report ────────────────────────────────────────────────────────
  const handleGenerate = async () => {
    if (!selectedModule) { setGenError('Please select a module.'); return; }
    let isoStart = customStart, isoEnd = customEnd;
    if (range === 'Custom') {
      const validated = validateCustom();
      if (!validated) return;
      isoStart = validated.isoStart;
      isoEnd   = validated.isoEnd;
    }
    setGenError('');
    setGenerating(true);
    setExportMsg('');
    try {
      const custom = { start: isoStart, end: isoEnd };
      const r = await generateReport(user.user_id, selectedModule.key, range, custom, opts);
      setReport(r);
      setStep('preview');
    } catch (e) {
      setGenError('Failed to generate report. Please try again.');
    }
    setGenerating(false);
  };

  // ── Export ─────────────────────────────────────────────────────────────────
  const handleExport = async (format) => {
    if (!report) return;
    setExporting(format);
    setExportMsg('');
    try {
      const safeName = `${report.moduleLabel.replace(/\s+/g,'_')}_${report.start}_${report.end}`;
      let result = { success: false, error: 'Export could not be completed. Please try again.' };
      if (format === 'CSV') {
        const csv = toCSV(report);
        if (Platform.OS === 'web') result = { success: downloadOnWeb(csv, `${safeName}.csv`, 'text/csv') };
        else result = await shareNative(csv, `${safeName}.csv`, 'text/csv', 'Save / Share CSV Report');
      } else if (format === 'JSON') {
        const json = toJSON(report);
        if (Platform.OS === 'web') result = { success: downloadOnWeb(json, `${safeName}.json`, 'application/json') };
        else result = await shareNative(json, `${safeName}.json`, 'application/json', 'Save / Share JSON Report');
      } else if (format === 'PDF') {
        if (Platform.OS === 'web') {
          const html = toHTML(report);
          result = { success: printOnWeb(html) };
        } else {
          const payload = buildReportPdfPayload(report, `${safeName}.pdf`);
          result = await sharePdfNative(payload, 'Save / Share PDF Report');
        }
      }
      const success = result === true || result?.success === true;
      if (success) {
        setExportMsg(`${format} exported successfully.`);
        // Save to history
        const meta = {
          reportName: `${report.moduleLabel} Report`,
          moduleKey: report.moduleKey,
          moduleLabel: report.moduleLabel,
          range: report.range,
          start: report.start, end: report.end,
          format,
          recordCount: report.details?.length || 0
        };
        const updated = await addReportToHistory(user.user_id, meta);
        setHistory(updated);
      } else {
        setExportMsg(result?.error || 'Export could not be completed. Please try again.');
      }
    } catch (e) {
      setExportMsg('Export failed: ' + (e.message || 'Unknown error'));
    }
    setExporting('');
  };

  // ── Delete history entry ───────────────────────────────────────────────────
  const handleDelete = (id, name) => {
    const doDelete = async () => {
      const updated = await deleteReportFromHistory(user.user_id, id);
      setHistory(updated !== undefined ? updated : history.filter(h => h.id !== id));
      // reload to be safe
      loadHistory();
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete "${name}"?`)) doDelete();
    } else {
      Alert.alert('Delete Report', `Delete "${name}" from history?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: doDelete }
      ]);
    }
  };

  // ── Filtered history ───────────────────────────────────────────────────────
  const filteredHistory = useMemo(() => {
    if (!histSearch) return history;
    const q = histSearch.toLowerCase();
    return history.filter(h =>
      (h.reportName||'').toLowerCase().includes(q) ||
      (h.moduleLabel||'').toLowerCase().includes(q) ||
      (h.format||'').toLowerCase().includes(q)
    );
  }, [history, histSearch]);

  const fmtTs = (ts) => {
    if (!ts) return '';
    return new Date(ts).toLocaleString('en-IN', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
  };

  // ─── RENDER ───────────────────────────────────────────────────────────────

  // PREVIEW STEP
  if (step === 'preview' && report) {
    const cols = report.details?.length > 0
      ? (report.columns || []).filter(c => c in (report.details[0] || {}))
      : [];

    return (
      <SafeAreaView style={s.safe}>
        <View style={[s.header, { paddingTop: topInset + 10 }]}>
          <TouchableOpacity onPress={() => { setStep('configure'); setExportMsg(''); }} style={s.backBtn}>
            <ChevronLeft color="#111216" size={26} />
          </TouchableOpacity>
          <Text style={s.headerTitle}>Report Preview</Text>
          <View style={{ width: 32 }} />
        </View>

        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
          <View style={s.previewMeta}>
            <Text style={s.previewModLabel}>{report.moduleLabel}</Text>
            <Text style={s.previewRange}>{report.range} · {report.start} → {report.end}</Text>
            <Text style={s.previewGenAt}>Generated: {new Date(report.generatedAt).toLocaleString()}</Text>
          </View>

          <View style={s.section}>
            <Text style={s.secTitle}>SUMMARY</Text>
            {Object.entries(report.summary || {}).map(([k, v]) => {
              if (typeof v === 'object' && v !== null) return null;
              return (
                <View key={k} style={s.sumRow}>
                  <Text style={s.sumKey}>{k.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase())}</Text>
                  <Text style={s.sumVal}>{typeof v === 'number' && v > 100 ? fmtCur(v) : String(v)}</Text>
                </View>
              );
            })}
          </View>

          {report.details?.length > 0 && (
            <View style={s.section}>
              <Text style={s.secTitle}>DETAILS ({report.details.length} records)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                <View>
                  <View style={s.tableHeader}>
                    {cols.map(c => <Text key={c} style={s.tableHead}>{c}</Text>)}
                  </View>
                  {report.details.slice(0, 50).map((row, i) => (
                    <View key={i} style={[s.tableRow, i%2===0&&s.tableRowAlt]}>
                      {cols.map(c => (
                        <Text key={c} style={s.tableCell} numberOfLines={2}>{String(row[c]??'')}</Text>
                      ))}
                    </View>
                  ))}
                  {report.details.length > 50 && (
                    <View style={s.tableRow}>
                      <Text style={[s.tableCell, {color:'#6B7280'}]}>...and {report.details.length - 50} more records (exported in full)</Text>
                    </View>
                  )}
                </View>
              </ScrollView>
            </View>
          )}

          {report.details?.length === 0 && (
            <View style={s.emptyState}>
              <FileText color="#9CA3AF" size={40} />
              <Text style={s.emptyTitle}>No records found</Text>
              <Text style={s.emptyDesc}>No data available for the selected module and period.</Text>
            </View>
          )}

          <View style={s.section}>
            <Text style={s.secTitle}>EXPORT AS</Text>
            {exportMsg ? (
              <View style={[s.exportMsg, { borderColor: exportMsg.includes('success') ? '#16A34A' : '#DC2626', backgroundColor: exportMsg.includes('success') ? '#F0FDF4' : '#FEF2F2' }]}>
                {exportMsg.includes('success')
                  ? <CheckCircle color="#16A34A" size={16} />
                  : <AlertTriangle color="#DC2626" size={16} />}
                <Text style={[s.exportMsgText, { color: exportMsg.includes('success') ? '#16A34A' : '#DC2626' }]}>{exportMsg}</Text>
              </View>
            ) : null}
            <View style={s.exportBtnsRow}>
              {EXPORT_FORMATS.map(fmt => (
                <TouchableOpacity
                  key={fmt}
                  style={[s.exportBtn, exporting === fmt && s.exportBtnDisabled]}
                  onPress={() => handleExport(fmt)}
                  disabled={!!exporting}
                >
                  {exporting === fmt
                    ? <ActivityIndicator color="#FFFFFF" size="small" />
                    : <Download color="#FFFFFF" size={17} />}
                  <Text style={s.exportBtnText}>{fmt}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {Platform.OS !== 'web' && (
              <Text style={s.platformNote}>Files will open in your device's share sheet.</Text>
            )}
            {Platform.OS === 'web' && (
              <Text style={s.platformNote}>CSV/JSON will download. PDF will open print dialog.</Text>
            )}
          </View>

          <SecurityFooter />
          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (step === 'configure') {
    return (
      <SafeAreaView style={s.safe}>
        <View style={[s.header, { paddingTop: topInset + 10 }]}>
          <TouchableOpacity onPress={() => setStep('home')} style={s.backBtn}>
            <ChevronLeft color="#111216" size={26} />
          </TouchableOpacity>
          <Text style={s.headerTitle}>Create Report</Text>
          <View style={{ width: 32 }} />
        </View>

        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

          <View style={s.section}>
            <Text style={s.secTitle}>SELECT MODULE</Text>
            <TouchableOpacity style={s.picker} onPress={() => setShowModulePicker(p=>!p)}>
              <Text style={[s.pickerText, !selectedModule && { color: '#9CA3AF' }]}>
                {selectedModule?.label || 'Choose a module...'}
              </Text>
              <ChevronDown color="#111216" size={16} />
            </TouchableOpacity>
            {showModulePicker && (
              <View style={s.pickerMenu}>
                {REPORT_MODULES.map(m => (
                  <TouchableOpacity key={m.key} style={s.pickerOpt} onPress={() => { setSelectedModule(m); setShowModulePicker(false); }}>
                    <Text style={[s.pickerOptText, selectedModule?.key===m.key && { color: '#111216', fontWeight:'700' }]}>{m.label}</Text>
                    {selectedModule?.key === m.key && <CheckCircle color="#111216" size={16} />}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          <View style={s.section}>
            <Text style={s.secTitle}>DATE RANGE</Text>
            <TouchableOpacity style={s.picker} onPress={() => setShowRangePicker(p=>!p)}>
              <Text style={s.pickerText}>{range}</Text>
              <ChevronDown color="#111216" size={16} />
            </TouchableOpacity>
            {showRangePicker && (
              <View style={s.pickerMenu}>
                {[...SMART_RANGES, 'Custom'].map(r => (
                  <TouchableOpacity key={r} style={s.pickerOpt} onPress={() => { setRange(r); setShowRangePicker(false); }}>
                    <Text style={[s.pickerOptText, range===r && { color: '#111216', fontWeight:'700' }]}>{r}</Text>
                    {range===r && <CheckCircle color="#111216" size={16} />}
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {range === 'Custom' && (
              <View style={s.customRow}>
                <TextInput
                  style={[s.custInput, {flex:1}, Platform.select({ web: { outlineStyle: 'none' } })]}
                  placeholder="Start DD/MM/YYYY" placeholderTextColor="#9CA3AF"
                  value={customStart}
                  onChangeText={v => {
                    const digits = v.replace(/[^0-9]/g, '');
                    let fmt = digits;
                    if (digits.length > 2) fmt = digits.slice(0,2) + '/' + digits.slice(2);
                    if (digits.length > 4) fmt = digits.slice(0,2) + '/' + digits.slice(2,4) + '/' + digits.slice(4,8);
                    setCustomStart(fmt);
                  }}
                  keyboardType="numeric" maxLength={10}
                />
                <TextInput
                  style={[s.custInput, {flex:1}, Platform.select({ web: { outlineStyle: 'none' } })]}
                  placeholder="End DD/MM/YYYY" placeholderTextColor="#9CA3AF"
                  value={customEnd}
                  onChangeText={v => {
                    const digits = v.replace(/[^0-9]/g, '');
                    let fmt = digits;
                    if (digits.length > 2) fmt = digits.slice(0,2) + '/' + digits.slice(2);
                    if (digits.length > 4) fmt = digits.slice(0,2) + '/' + digits.slice(2,4) + '/' + digits.slice(4,8);
                    setCustomEnd(fmt);
                  }}
                  keyboardType="numeric" maxLength={10}
                />
              </View>
            )}
            {customErr ? <Text style={s.errText}>{customErr}</Text> : null}
          </View>

          <View style={s.section}>
            <Text style={s.secTitle}>REPORT OPTIONS</Text>
            {[
              { key: 'includeDetails',    label: 'Include detailed records' },
              { key: 'includeSummary',    label: 'Include summary'          },
              { key: 'includeDates',      label: 'Include dates'            },
              { key: 'includeCategories', label: 'Include categories'       },
              { key: 'includeNotes',      label: 'Include notes/description' },
            ].map((o, i, arr) => (
              <View key={o.key} style={[s.optRow, i === arr.length - 1 && { borderBottomWidth: 0 }]}>
                <Text style={s.optLabel}>{o.label}</Text>
                <Switch
                  value={opts[o.key]}
                  onValueChange={v => setOpts(prev=>({...prev,[o.key]:v}))}
                  trackColor={{ false: '#D1D5DB', true: '#111216' }}
                  thumbColor="#FFFFFF"
                />
              </View>
            ))}
          </View>

          {genError ? <Text style={s.errText}>{genError}</Text> : null}
          <TouchableOpacity
            style={[s.generateBtn, generating && s.generateBtnDisabled]}
            onPress={handleGenerate}
            disabled={generating}
          >
            {generating
              ? <ActivityIndicator color="#FFFFFF" size="small" />
              : <Eye color="#FFFFFF" size={18} />}
            <Text style={s.generateBtnText}>{generating ? 'Generating...' : 'Preview Report'}</Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        <View style={{ width: 32 }} />
        <Text style={s.headerTitle}>Export & Reports</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadHistory(true)} tintColor="#111216" />}
      >

        <View style={s.heroCard}>
          <View style={s.heroIconWrap}>
            <BarChart2 color={dc.icon('#111216')} size={26} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.heroTitle}>Reports & Exports</Text>
            <Text style={s.heroSub}>Generate reports from your actual app data and export in CSV, JSON or PDF format.</Text>
          </View>
        </View>

        <TouchableOpacity style={s.createBtn} onPress={() => { setStep('configure'); setGenError(''); setExportMsg(''); }}>
          <Plus color="#FFFFFF" size={20} />
          <Text style={s.createBtnText}>Create New Report</Text>
        </TouchableOpacity>

        <View style={s.section}>
          <Text style={s.secTitle}>AVAILABLE MODULES</Text>
          <View style={s.moduleGrid}>
            {REPORT_MODULES.map(m => (
              <TouchableOpacity key={m.key} style={s.moduleChip}
                onPress={() => { setSelectedModule(m); setStep('configure'); setGenError(''); setExportMsg(''); }}>
                <Text style={s.moduleChipText}>{m.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.secTitle}>EXPORT FORMATS</Text>
          {[
            { fmt:'CSV',  desc:'Structured spreadsheet data, compatible with Excel & Google Sheets.' },
            { fmt:'JSON', desc:'Structured JSON data, ideal for developers and data processing.' },
            { fmt:'PDF',  desc:'Printable report. On web, opens print dialog to save as PDF.' },
          ].map(f => (
            <View key={f.fmt} style={s.fmtRow}>
              <View style={s.fmtBadge}><Text style={s.fmtBadgeText}>{f.fmt}</Text></View>
              <Text style={s.fmtDesc}>{f.desc}</Text>
            </View>
          ))}
        </View>

        <View style={s.section}>
          <Text style={s.secTitle}>RECENT REPORTS</Text>
          <View style={s.searchBar}>
            <Search color="#6B7280" size={16} />
            <TextInput
              style={s.searchInput}
              placeholder="Search reports..."
              placeholderTextColor="#9CA3AF"
              value={histSearch}
              onChangeText={setHistSearch}
            />
            {histSearch ? <TouchableOpacity onPress={() => setHistSearch('')}><X color="#6B7280" size={16} /></TouchableOpacity> : null}
          </View>

          {histLoading ? (
            <ActivityIndicator color={dc.icon('#111216')} size="small" style={{ marginVertical: 20 }} />
          ) : filteredHistory.length === 0 ? (
            <View style={s.emptyState}>
              <Clock color="#9CA3AF" size={36} />
              <Text style={s.emptyTitle}>{histSearch ? 'No matching reports' : 'No reports yet'}</Text>
              <Text style={s.emptyDesc}>{histSearch ? 'Try a different search term.' : 'Create your first report using the button above.'}</Text>
            </View>
          ) : (
            filteredHistory.map(h => (
              <View key={h.id} style={s.histCard}>
                <View style={s.histLeft}>
                  <View style={s.histIconWrap}><FileText color={dc.icon('#111216')} size={18} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.histName} numberOfLines={1}>{h.reportName}</Text>
                    <Text style={s.histMeta}>{h.moduleLabel} · {h.range}</Text>
                    <Text style={s.histMeta}>{h.start} → {h.end}</Text>
                    <View style={s.histBadgeRow}>
                      <View style={s.histFmtBadge}><Text style={s.histFmtText}>{h.format}</Text></View>
                      <Text style={s.histDate}>{fmtTs(h.createdAt)}</Text>
                    </View>
                  </View>
                </View>
                <TouchableOpacity style={s.histDeleteBtn} onPress={() => handleDelete(h.id, h.reportName)}>
                  <Trash2 color="#DC2626" size={18} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        <SecurityFooter />
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const COL_W = 110;
const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F5F7' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB', backgroundColor: '#FFFFFF'
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#111216' },
  backBtn: { padding: 4 },
  scroll: { padding: 16, paddingBottom: 60 },

  heroCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, marginBottom: 14
  },
  heroIconWrap: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#F2F2F7', justifyContent: 'center', alignItems: 'center' },
  heroTitle: { fontSize: 17, fontWeight: '800', color: '#111216', marginBottom: 3 },
  heroSub: { fontSize: 13, color: '#6B7280', lineHeight: 19 },

  createBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#111216', borderRadius: 13, padding: 15, marginBottom: 14
  },
  createBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15.5 },

  section: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 15, marginBottom: 12 },
  secTitle: { fontSize: 11, color: '#6B7280', fontWeight: '800', letterSpacing: 1.2, marginBottom: 12 },

  moduleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moduleChip: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7'
  },
  moduleChipText: { fontSize: 12.5, color: '#111216', fontWeight: '600' },

  fmtRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  fmtBadge: { backgroundColor: '#111216', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 4, minWidth: 46, alignItems: 'center' },
  fmtBadgeText: { color: '#FFFFFF', fontWeight: '800', fontSize: 11.5 },
  fmtDesc: { flex: 1, fontSize: 13, color: '#6B7280', lineHeight: 19 },

  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#F5F5F7', borderRadius: 12, borderWidth: 1,
    borderColor: '#E5E7EB', paddingHorizontal: 12, height: 42, marginBottom: 12
  },
  searchInput: { flex: 1, color: '#111216', fontSize: 14 },

  histCard: {
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: '#F5F5F7', borderRadius: 12, borderWidth: 1,
    borderColor: '#E5E7EB', padding: 12, marginBottom: 8
  },
  histLeft: { flex: 1, flexDirection: 'row', gap: 10 },
  histIconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB', justifyContent: 'center', alignItems: 'center' },
  histName: { fontSize: 14, fontWeight: '700', color: '#111216', marginBottom: 3 },
  histMeta: { fontSize: 12, color: '#6B7280' },
  histBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5 },
  histFmtBadge: { backgroundColor: '#111216', borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  histFmtText: { fontSize: 10.5, color: '#FFFFFF', fontWeight: '700' },
  histDate: { fontSize: 11, color: '#6B7280' },
  histDeleteBtn: { padding: 6 },

  picker: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#F5F5F7', borderRadius: 12, borderWidth: 1,
    borderColor: '#E5E7EB', paddingHorizontal: 14, paddingVertical: 13
  },
  pickerText: { fontSize: 14, color: '#111216', fontWeight: '500' },
  pickerMenu: { backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden', marginTop: 6 },
  pickerOpt: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 13, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  pickerOptText: { fontSize: 14, color: '#111216' },

  customRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  custInput: { backgroundColor: '#F5F5F7', borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 12, paddingVertical: 10, color: '#111216', fontSize: 13 },
  errText: { color: '#DC2626', fontSize: 13, marginTop: 6, fontWeight: '600' },

  optRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  optLabel: { fontSize: 14, color: '#111216' },

  generateBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: '#111216', borderRadius: 13, padding: 15, marginTop: 14
  },
  generateBtnDisabled: { opacity: 0.6 },
  generateBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15.5 },

  previewMeta: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, marginBottom: 12 },
  previewModLabel: { fontSize: 18, fontWeight: '800', color: '#111216', marginBottom: 4 },
  previewRange: { fontSize: 13, color: '#111216', fontWeight: '600' },
  previewGenAt: { fontSize: 12, color: '#6B7280', marginTop: 4 },

  sumRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  sumKey: { fontSize: 13, color: '#6B7280' },
  sumVal: { fontSize: 13, color: '#111216', fontWeight: '700' },

  tableHeader: { flexDirection: 'row', backgroundColor: '#F2F2F7', borderRadius: 6, marginBottom: 2 },
  tableHead: { width: COL_W, padding: 8, fontSize: 11, color: '#111216', fontWeight: '800' },
  tableRow: { flexDirection: 'row' },
  tableRowAlt: { backgroundColor: '#F9FAFB' },
  tableCell: { width: COL_W, padding: 8, fontSize: 12, color: '#111216' },

  exportBtnsRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  exportBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#111216', borderRadius: 10, paddingVertical: 12 },
  exportBtnDisabled: { opacity: 0.6 },
  exportBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  exportMsg: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, borderWidth: 1, padding: 10, marginBottom: 8 },
  exportMsgText: { fontSize: 13, fontWeight: '600', flex: 1 },
  platformNote: { fontSize: 12, color: '#6B7280', marginTop: 8, textAlign: 'center' },

  emptyState: { alignItems: 'center', paddingVertical: 28 },
  emptyTitle: { fontSize: 16, color: '#111216', fontWeight: '700', marginTop: 12, marginBottom: 4 },
  emptyDesc: { fontSize: 13, color: '#6B7280', textAlign: 'center', lineHeight: 19 },
});

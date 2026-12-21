import React, { useContext, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, ActivityIndicator, Alert, Platform,
  TextInput, StatusBar
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemedStyles, useDarkColors } from '../../../utils/useThemedStyles';
import { useFocusEffect } from '@react-navigation/native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import {
  Database, Download, Upload, Trash2,
  ChevronRight, Search, FileText, CheckCircle, AlertTriangle,
  Clock, Shield, Server, RefreshCw, X
} from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import SecurityFooter from '../../../components/SecurityFooter';
import {
  DATA_MODULES, computeDataOverview, exportData,
  clearModuleData,
  getBackupSummary, getActivity, fmtBytes, fmtTs
} from '../../../services/dataManagementService';
import { getKhataContacts } from '../../../services/personalDataService';

const TABS = ['Overview', 'Export', 'Manage', 'Activity'];

const OverviewTab = ({ loading, stats, onModuleClick }) => {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const ic = dc.icon('#111216');
  if (loading) return <View style={s.center}><ActivityIndicator color={ic} size="large" /></View>;
  if (!stats) return null;

  return (
    <View style={s.tabContent}>
      <View style={s.statsGrid}>
        <View style={s.statBox}>
          <Database color={ic} size={20} />
          <Text style={s.statVal}>{stats.totalRecords}</Text>
          <Text style={s.statLbl}>Total Records</Text>
        </View>
        <View style={s.statBox}>
          <Server color={ic} size={20} />
          <Text style={s.statVal}>{stats.activeModules}</Text>
          <Text style={s.statLbl}>Active Modules</Text>
        </View>
        <View style={s.statBox}>
          <Shield color={ic} size={20} />
          <Text style={s.statVal}>{fmtBytes(stats.totalBytes)}</Text>
          <Text style={s.statLbl}>Storage Used</Text>
        </View>
        <View style={s.statBox}>
          <Clock color={ic} size={20} />
          <Text style={s.statVal}>{fmtTs(stats.latestAll).split(',')[0]}</Text>
          <Text style={s.statLbl}>Last Updated</Text>
        </View>
      </View>

      <Text style={s.secTitle}>MODULE BREAKDOWN</Text>
      {stats.modules.sort((a,b) => b.count - a.count).map(m => (
        <TouchableOpacity key={m.key} style={s.modRow} onPress={() => onModuleClick(m)}>
          <View style={s.modIcon}><Database color={ic} size={16} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.modName}>{m.label}</Text>
            {m.count > 0 ? (
              <Text style={s.modSub}>{m.count} records · {fmtTs(m.latest)}</Text>
            ) : (
              <Text style={s.modSubEmpty}>No data</Text>
            )}
          </View>
          <ChevronRight color="#9CA3AF" size={16} />
        </TouchableOpacity>
      ))}
    </View>
  );
};

const ExportTab = ({ user, onExportDone }) => {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const [mode, setMode] = useState('specific'); // all | specific
  const [selected, setSelected] = useState(new Set(['khata']));
  const [khataContacts, setKhataContacts] = useState([]);
  const [selectedKhataId, setSelectedKhataId] = useState('ALL');
  const [exporting, setExporting] = useState(false);
  const [msg, setMsg] = useState(null);

  React.useEffect(() => {
    if (user?.user_id) {
      getKhataContacts(user.user_id)
        .then(list => setKhataContacts(Array.isArray(list) ? list : []))
        .catch(() => setKhataContacts([]));
    }
  }, [user?.user_id]);

  const toggleSelect = (key) => {
    const next = new Set(selected);
    if (next.has(key)) next.delete(key); else next.add(key);
    setSelected(next);
  };

  const showKhataPicker = (mode === 'all' || selected.has('khata')) && khataContacts.length > 0;

  const doExport = async () => {
    const keys = mode === 'all' ? DATA_MODULES.map(m => m.key) : Array.from(selected);
    if (keys.length === 0) { setMsg({ err: true, text: 'Select at least one module.' }); return; }
    setExporting(true);
    setMsg(null);
    const res = await exportData(user.user_id, keys, 'PDF', { khataContactId: selectedKhataId });
    if (res.success) {
      setMsg({ err: false, text: 'Clean PDF report generated! You can save or share it on WhatsApp.' });
      if (onExportDone) onExportDone();
    } else {
      setMsg({ err: true, text: res.error || 'Export failed.' });
    }
    setExporting(false);
  };

  return (
    <View style={s.tabContent}>
      <Text style={s.pText}>
        Download a clean, shareable PDF report of your records (hisaab) to share on WhatsApp, email, or print.
      </Text>

      <Text style={s.secTitle}>EXPORT FORMAT</Text>
      <View style={s.selBox}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={s.modIcon}><FileText color={dc.icon('#111216')} size={18} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.modName}>PDF Report (Clean & Shareable)</Text>
            <Text style={s.modSub}>Easy to read on any phone — no technical files.</Text>
          </View>
        </View>
      </View>

      <Text style={s.secTitle}>CHOOSE MODULE</Text>
      <View style={s.fmtRow}>
        {[{ k: 'specific', l: 'Select Module' }, { k: 'all', l: 'All Data' }].map(m => (
          <TouchableOpacity key={m.k} style={[s.fmtBtn, mode === m.k && s.fmtBtnOn]} onPress={() => setMode(m.k)}>
            <Text style={[s.fmtText, mode === m.k && s.fmtTextOn]}>{m.l}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {mode === 'specific' && (
        <View style={s.selBox}>
          <View style={s.selHead}>
            <Text style={s.selHeadText}>Available Modules</Text>
            <TouchableOpacity onPress={() => setSelected(new Set(DATA_MODULES.map(x => x.key)))}>
              <Text style={s.selActText}>Select All</Text>
            </TouchableOpacity>
          </View>
          {DATA_MODULES.map(m => (
            <TouchableOpacity key={m.key} style={s.chkRow} onPress={() => toggleSelect(m.key)}>
              <View style={[s.chk, selected.has(m.key) && s.chkOn]}>
                {selected.has(m.key) && <CheckCircle color="#FFFFFF" size={14} />}
              </View>
              <Text style={s.chkLabel}>{m.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {showKhataPicker && (
        <View style={s.selBox}>
          <Text style={[s.selHeadText, { marginBottom: 10 }]}>Khata Book — Select Person</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <TouchableOpacity
              style={[s.tabBtn, selectedKhataId === 'ALL' && s.tabBtnOn]}
              onPress={() => setSelectedKhataId('ALL')}
            >
              <Text style={[s.tabText, selectedKhataId === 'ALL' && s.tabTextOn]}>All People</Text>
            </TouchableOpacity>
            {khataContacts.map(c => (
              <TouchableOpacity
                key={c.id}
                style={[s.tabBtn, selectedKhataId === c.id && s.tabBtnOn]}
                onPress={() => setSelectedKhataId(c.id)}
              >
                <Text style={[s.tabText, selectedKhataId === c.id && s.tabTextOn]}>{c.name || 'Person'}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {msg && (
        <View style={[s.msgBox, msg.err ? s.msgErr : s.msgOk]}>
          {msg.err ? <AlertTriangle color="#DC2626" size={16} /> : <CheckCircle color="#16A34A" size={16} />}
          <Text style={[s.msgText, msg.err ? { color: '#DC2626' } : { color: '#16A34A' }]}>{msg.text}</Text>
        </View>
      )}

      <TouchableOpacity style={[s.primaryBtn, exporting && { opacity: 0.6 }]} onPress={doExport} disabled={exporting}>
        {exporting ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Download color="#FFFFFF" size={18} />}
        <Text style={s.primaryBtnText}>{exporting ? 'Preparing PDF...' : 'Download / Share PDF Report'}</Text>
      </TouchableOpacity>
    </View>
  );
};

// ── IMPORT TAB
const ImportTab = ({ user, onImportDone }) => {
  const [file, setFile] = useState(null);
  const [bundle, setBundle] = useState(null);
  const [strategy, setStrategy] = useState('add'); // add | replace
  const [importing, setImporting] = useState(false);
  const [msg, setMsg] = useState(null);

  const pickFile = async () => {
    try {
      setMsg(null); setFile(null); setBundle(null);
      let content = null, name = '';
      if (Platform.OS === 'web') {
        const input = document.createElement('input');
        input.type = 'file'; input.accept = '.json,application/json';
        input.onchange = (e) => {
          const f = e.target.files[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = (ev) => {
            const str = ev.target.result;
            const val = validateImportBundle(str);
            if (!val.valid) { setMsg({ err: true, text: val.error }); return; }
            setFile({ name: f.name, size: f.size });
            setBundle(val.parsed);
          };
          reader.readAsText(f);
        };
        input.click();
      } else {
        const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
        if (res.canceled || !res.assets || res.assets.length === 0) return;
        const f = res.assets[0];
        const str = await FileSystem.readAsStringAsync(f.uri);
        const val = validateImportBundle(str);
        if (!val.valid) { setMsg({ err: true, text: val.error }); return; }
        setFile({ name: f.name, size: f.size });
        setBundle(val.parsed);
      }
    } catch (e) {
      setMsg({ err: true, text: 'Failed to read file.' });
    }
  };

  const doImport = async () => {
    if (!bundle) return;
    const execute = async () => {
      setImporting(true); setMsg(null);
      const res = await importData(user.user_id, bundle, strategy);
      if (res.success) {
        setMsg({ err: false, text: `Successfully imported ${res.imported} records. Skipped ${res.skipped} duplicates.` });
        setFile(null); setBundle(null);
        if (onImportDone) onImportDone();
      } else {
        setMsg({ err: true, text: res.error || 'Import failed.' });
      }
      setImporting(false);
    };

    if (strategy === 'replace') {
      if (Platform.OS === 'web') {
        if (window.confirm('This will OVERWRITE your existing data for the imported modules. Continue?')) execute();
      } else {
        Alert.alert('Overwrite Warning', 'This will OVERWRITE existing data for the imported modules. Continue?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Continue', style: 'destructive', onPress: execute }
        ]);
      }
    } else {
      execute();
    }
  };

  return (
    <View style={s.tabContent}>
      <Text style={s.pText}>Restore previously exported data. Only valid Tushu JSON export files are supported.</Text>

      <TouchableOpacity style={s.pickFileBtn} onPress={pickFile}>
        <Upload color="#111216" size={24} />
        <Text style={s.pickFileText}>{file ? 'Select Different File' : 'Select JSON Export File'}</Text>
      </TouchableOpacity>

      {file && bundle && (
        <View style={s.fileInfo}>
          <FileText color="#111216" size={20} />
          <View style={{ flex: 1 }}>
            <Text style={s.fileName}>{file.name}</Text>
            <Text style={s.fileMeta}>Version {bundle.version} · {Object.keys(bundle.modules).length} modules</Text>
          </View>
        </View>
      )}

      {msg && (
        <View style={[s.msgBox, msg.err ? s.msgErr : s.msgOk]}>
          {msg.err ? <AlertTriangle color="#DC2626" size={16} /> : <CheckCircle color="#16A34A" size={16} />}
          <Text style={[s.msgText, msg.err ? {color:'#DC2626'} : {color:'#16A34A'}]}>{msg.text}</Text>
        </View>
      )}

      {bundle && (
        <View style={s.stratBox}>
          <Text style={s.secTitle}>IMPORT STRATEGY</Text>
          <View style={s.fmtRow}>
            {[{k:'add',l:'Add / Merge (Safe)'}, {k:'replace',l:'Replace Existing'}].map(m => (
              <TouchableOpacity key={m.k} style={[s.fmtBtn, strategy===m.k && s.fmtBtnOn]} onPress={() => setStrategy(m.k)}>
                <Text style={[s.fmtText, strategy===m.k && s.fmtTextOn]}>{m.l}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={s.stratDesc}>
            {strategy === 'add' ? 'Adds new records and skips exact duplicates. Safe for existing data.' : 'WARNING: Deletes existing data for imported modules before importing.'}
          </Text>

          <TouchableOpacity style={[s.primaryBtn, importing && { opacity: 0.6 }]} onPress={doImport} disabled={importing}>
            {importing ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Upload color="#FFFFFF" size={18} />}
            <Text style={s.primaryBtnText}>{importing ? 'Importing...' : 'Start Import'}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

// ── MANAGE TAB
const ManageTab = ({ user, stats, onClearDone }) => {
  const s = useThemedStyles(baseStyles);
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState(null);

  if (!stats) return null;

  const mods = stats.modules.filter(m => m.count > 0 && m.label.toLowerCase().includes(search.toLowerCase()));

  const handleClear = (mod) => {
    const doIt = async () => {
      setMsg(null);
      const res = await clearModuleData(user.user_id, mod.key);
      if (res.success) {
        setMsg({ err: false, text: `${mod.label} data cleared.` });
        if (onClearDone) onClearDone();
      } else {
        setMsg({ err: true, text: res.error || 'Failed to clear data.' });
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Are you SURE you want to clear all data in ${mod.label}? This is irreversible.`)) doIt();
    } else {
      Alert.alert('Clear Data', `Are you SURE you want to clear all data in ${mod.label}? This is irreversible.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear Data', style: 'destructive', onPress: doIt }
      ]);
    }
  };

  return (
    <View style={s.tabContent}>
      <Text style={s.pText}>Permanently delete data from specific modules. This action is irreversible unless you have a backup.</Text>
      
      {msg && (
        <View style={[s.msgBox, msg.err ? s.msgErr : s.msgOk]}>
          <Text style={[s.msgText, msg.err ? {color:'#DC2626'} : {color:'#16A34A'}]}>{msg.text}</Text>
        </View>
      )}

      <View style={s.searchBar}>
        <Search color="#6B7280" size={16} />
        <TextInput style={s.searchInput} placeholder="Search modules..." placeholderTextColor="#9CA3AF" value={search} onChangeText={setSearch} />
      </View>

      <Text style={s.secTitle}>ACTIVE MODULES</Text>
      {mods.length === 0 ? <Text style={s.pText}>No active modules to clear.</Text> : mods.map(m => (
        <View key={m.key} style={s.clearRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.clearName}>{m.label}</Text>
            <Text style={s.clearSub}>{m.count} records · {fmtBytes(m.bytes)}</Text>
          </View>
          <TouchableOpacity style={s.clearBtn} onPress={() => handleClear(m)}>
            <Trash2 color="#DC2626" size={16} />
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
};

const ActivityTab = ({ activities }) => {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  return (
  <View style={s.tabContent}>
    {activities.length === 0 ? (
      <Text style={s.pText}>No recent data management activity.</Text>
    ) : activities.map(a => (
      <View key={a.id} style={s.actRow}>
        <View style={s.actIcon}>
          {a.type === 'export' ? <Download color={dc.icon('#111216')} size={16} /> :
           a.type === 'import' ? <Upload color="#16A34A" size={16} /> :
           <Trash2 color="#DC2626" size={16} />}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.actDetail}>{a.detail}</Text>
          <Text style={s.actTime}>{new Date(a.ts).toLocaleString()}</Text>
        </View>
      </View>
    ))}
  </View>
  );
};

export default function AdvancedDataManagementScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
  const { user } = useContext(AuthContext);
  const [tab, setTab] = useState('Overview');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [activities, setActivities] = useState([]);
  const [backupSum, setBackupSum] = useState(null);

  const loadAll = useCallback(async () => {
    if (!user?.user_id) return;
    setLoading(true);
    try {
      const [st, acts, bk] = await Promise.all([
        computeDataOverview(user.user_id),
        getActivity(user.user_id),
        getBackupSummary(user.user_id)
      ]);
      setStats(st); setActivities(acts); setBackupSum(bk);
    } catch {}
    setLoading(false);
  }, [user?.user_id]);

  useFocusEffect(useCallback(() => { loadAll(); }, [loadAll]));

  // Module detail sheet
  const [detailMod, setDetailMod] = useState(null);

  return (
    <SafeAreaView style={s.safe}>
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        <View style={{ width: 28 }} />
        <Text style={s.headerTitle}>Data Management</Text>
        <TouchableOpacity onPress={loadAll} style={s.refreshBtn}><RefreshCw color={dc.icon('#111216')} size={20} /></TouchableOpacity>
      </View>

      <View style={{ backgroundColor: dc.card, borderBottomWidth: 1, borderBottomColor: dc.border }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabScroll}>
          {TABS.map(t => (
            <TouchableOpacity key={t} style={[s.tabBtn, tab===t && s.tabBtnOn]} onPress={() => setTab(t)}>
              <Text style={[s.tabText, tab===t && s.tabTextOn]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {tab === 'Overview' && <OverviewTab loading={loading} stats={stats} onModuleClick={setDetailMod} />}
        {tab === 'Export'   && <ExportTab user={user} stats={stats} onExportDone={loadAll} />}
        {tab === 'Manage'   && <ManageTab user={user} stats={stats} onClearDone={loadAll} />}
        {tab === 'Activity' && <ActivityTab activities={activities} />}

        {tab === 'Overview' && backupSum && (
          <View style={s.bkupWidget}>
            <Text style={[s.secTitle, { marginTop: 0 }]}>BACKUP STATUS</Text>
            <View style={s.bkupRow}>
              <View style={s.bkupIcon}><Shield color="#16A34A" size={20} /></View>
              <View>
                <Text style={s.bkupName}>Advanced Backup & Sync</Text>
                <Text style={s.bkupSub}>Last backed up: {fmtTs(backupSum.latestDate)}</Text>
              </View>
            </View>
          </View>
        )}

        <SecurityFooter />
        <View style={{ height: 40 }} />
      </ScrollView>

      {detailMod && (
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setDetailMod(null)}
          style={s.overlay}
        >
          <TouchableOpacity activeOpacity={1} onPress={() => {}} style={s.sheet}>
            <View style={s.sheetHead}>
              <Text style={s.sheetTitle}>{detailMod.label}</Text>
              <TouchableOpacity onPress={() => setDetailMod(null)}><X color={dc.icon('#111216')} size={22} /></TouchableOpacity>
            </View>
            <View style={s.sheetBody}>
              <View style={s.sheetStatRow}>
                <Text style={s.sheetStatLbl}>Total Records</Text>
                <Text style={s.sheetStatVal}>{detailMod.count}</Text>
              </View>
              <View style={s.sheetStatRow}>
                <Text style={s.sheetStatLbl}>Storage Size</Text>
                <Text style={s.sheetStatVal}>{fmtBytes(detailMod.bytes)}</Text>
              </View>
              <View style={s.sheetStatRow}>
                <Text style={s.sheetStatLbl}>Last Updated</Text>
                <Text style={s.sheetStatVal}>{fmtTs(detailMod.latest)}</Text>
              </View>
              <Text style={s.sheetNote}>Tap anywhere outside to close. Use the Export tab to download a clean PDF report.</Text>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      )}

    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F5F7' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#E5E7EB', backgroundColor: '#FFFFFF' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#111216' },
  backBtn: { padding: 4 }, refreshBtn: { padding: 4 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  
  tabScroll: { paddingHorizontal: 16, paddingVertical: 11, gap: 8 },
  tabBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7' },
  tabBtnOn: { backgroundColor: '#111216', borderColor: '#111216' },
  tabText: { fontSize: 13, color: '#6B7280', fontWeight: '600' },
  tabTextOn: { color: '#FFFFFF', fontWeight: '700' },

  scroll: { padding: 16 },
  tabContent: { flex: 1 },
  secTitle: { fontSize: 11, color: '#6B7280', fontWeight: '800', letterSpacing: 1.1, marginBottom: 12, marginTop: 14 },
  pText: { fontSize: 13.5, color: '#6B7280', lineHeight: 20, marginBottom: 12 },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10, justifyContent: 'space-between' },
  statBox: { width: '48.3%', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, alignItems: 'center' },
  statVal: { fontSize: 18, fontWeight: '800', color: '#111216', marginTop: 8, marginBottom: 3 },
  statLbl: { fontSize: 11.5, color: '#6B7280', fontWeight: '600' },

  modRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', padding: 14, marginBottom: 8 },
  modIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#F2F2F7', justifyContent: 'center', alignItems: 'center' },
  modName: { fontSize: 14.5, fontWeight: '700', color: '#111216' },
  modSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  modSubEmpty: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },

  fmtRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  fmtBtn: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#FFFFFF' },
  fmtBtnOn: { backgroundColor: '#111216', borderColor: '#111216' },
  fmtText: { fontSize: 14, color: '#111216', fontWeight: '600' },
  fmtTextOn: { color: '#FFFFFF', fontWeight: '700' },

  selBox: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', padding: 14, marginBottom: 16 },
  selHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  selHeadText: { fontSize: 14, fontWeight: '700', color: '#111216' },
  selActText: { fontSize: 13, color: '#111216', fontWeight: '700' },
  chkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  chk: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: '#D1D5DB', justifyContent: 'center', alignItems: 'center' },
  chkOn: { backgroundColor: '#111216', borderColor: '#111216' },
  chkLabel: { fontSize: 14, color: '#111216' },

  msgBox: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 16 },
  msgOk: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  msgErr: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  msgText: { fontSize: 13, fontWeight: '600', flex: 1 },

  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#111216', borderRadius: 13, paddingVertical: 15, marginTop: 10 },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },

  pickFileBtn: { borderStyle: 'dashed', borderWidth: 2, borderColor: '#D1D5DB', borderRadius: 16, padding: 28, alignItems: 'center', backgroundColor: '#FFFFFF', marginBottom: 16 },
  pickFileText: { color: '#111216', fontWeight: '700', marginTop: 10, fontSize: 14 },
  fileInfo: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#E5E7EB', marginBottom: 16 },
  fileName: { fontSize: 14, fontWeight: '700', color: '#111216' },
  fileMeta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  stratBox: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, marginTop: 8 },
  stratDesc: { fontSize: 12, color: '#DC2626', fontStyle: 'italic', marginBottom: 14, lineHeight: 18 },

  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 12, height: 44, marginBottom: 12 },
  searchInput: { flex: 1, color: '#111216', fontSize: 14, ...Platform.select({ web: { outlineStyle: 'none' } }) },
  clearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', padding: 14, marginBottom: 8 },
  clearName: { fontSize: 14.5, fontWeight: '700', color: '#111216' },
  clearSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  clearBtn: { padding: 10, backgroundColor: '#FEF2F2', borderRadius: 10, borderWidth: 1, borderColor: '#FECACA' },

  actRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', padding: 14, marginBottom: 8 },
  actIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#F2F2F7', justifyContent: 'center', alignItems: 'center' },
  actDetail: { fontSize: 13.5, color: '#111216', fontWeight: '600' },
  actTime: { fontSize: 11.5, color: '#6B7280', marginTop: 3 },

  bkupWidget: { marginTop: 18, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 16 },
  bkupRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bkupIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: '#F0FDF4', justifyContent: 'center', alignItems: 'center' },
  bkupName: { fontSize: 14.5, fontWeight: '700', color: '#111216' },
  bkupSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },

  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(17,18,22,0.55)', justifyContent: 'center', padding: 20, zIndex: 100 },
  sheet: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB' },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 18, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  sheetTitle: { fontSize: 17, fontWeight: '800', color: '#111216' },
  sheetBody: { padding: 18 },
  sheetStatRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  sheetStatLbl: { fontSize: 13, color: '#6B7280' },
  sheetStatVal: { fontSize: 14, color: '#111216', fontWeight: '700' },
  sheetNote: { fontSize: 12, color: '#6B7280', marginTop: 16, textAlign: 'center', fontStyle: 'italic', lineHeight: 18 },
});

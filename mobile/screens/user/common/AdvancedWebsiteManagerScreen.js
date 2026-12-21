import React, { useContext, useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, TextInput, Modal, ActivityIndicator,
  Alert, Platform, Linking, FlatList, KeyboardAvoidingView, StatusBar
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemedStyles, useDarkColors } from '../../../utils/useThemedStyles';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import { useFocusEffect } from '@react-navigation/native';
import {
  Plus, Search, X, Globe, Star, ExternalLink,
  Edit3, Trash2, ChevronDown, Filter, ArrowUpDown,
  CheckCircle
} from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import SecurityFooter from '../../../components/SecurityFooter';
import {
  getWebsiteLinks, addWebsiteLink, updateWebsiteLink, deleteWebsiteLink
} from '../../../services/personalDataService';

// ── Constants ─────────────────────────────────────────────────────────────────
const CATEGORIES = ['All', 'Entertainment', 'Work', 'Education', 'Finance', 'Shopping', 'Tools', 'Social', 'Personal', 'Other'];
const SORT_OPTIONS = [
  { key: 'newest',    label: 'Recently Added'   },
  { key: 'updated',   label: 'Recently Updated'  },
  { key: 'az',        label: 'Name A–Z'          },
  { key: 'za',        label: 'Name Z–A'          },
  { key: 'favorites', label: 'Favorites First'   },
];

// ── URL helpers ───────────────────────────────────────────────────────────────
const normalizeURL = (input) => {
  const trimmed = (input || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^www\./i.test(trimmed)) return `https://${trimmed}`;
  // bare domain like "example.com"
  if (/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z]{2,})+/i.test(trimmed)) return `https://${trimmed}`;
  return '';
};

const isValidURL = (url) => {
  if (!url) return false;
  try { new URL(url); return true; } catch { return false; }
};

const getDomain = (url) => {
  try { return new URL(url).hostname.replace(/^www\./i, ''); } catch { return url; }
};

const openURL = async (url) => {
  try {
    if (Platform.OS === 'web') { window.open(url, '_blank', 'noopener,noreferrer'); return true; }
    const ok = await Linking.canOpenURL(url);
    if (ok) { await Linking.openURL(url); return true; }
    return false;
  } catch { return false; }
};

// ── Empty & No-results states ─────────────────────────────────────────────────
const EmptyState = ({ onAdd }) => {
  const s = useThemedStyles(baseStyles);
  return (
  <View style={s.emptyWrap}>
    <Globe color="#9CA3AF" size={50} />
    <Text style={s.emptyTitle}>No websites saved yet</Text>
    <Text style={s.emptySub}>Add your useful websites and keep them ready for later.</Text>
    <TouchableOpacity style={s.emptyBtn} onPress={onAdd}>
      <Plus color="#FFFFFF" size={18} /><Text style={s.emptyBtnText}>Add Website</Text>
    </TouchableOpacity>
  </View>
  );
};

const NoResults = ({ onClear }) => {
  const s = useThemedStyles(baseStyles);
  return (
  <View style={s.emptyWrap}>
    <Search color="#9CA3AF" size={44} />
    <Text style={s.emptyTitle}>No websites found</Text>
    <Text style={s.emptySub}>Try a different keyword or reset the filter.</Text>
    <TouchableOpacity style={s.emptyBtn} onPress={onClear}>
      <X color="#FFFFFF" size={16} /><Text style={s.emptyBtnText}>Clear Filter</Text>
    </TouchableOpacity>
  </View>
  );
};

// ── Add/Edit Modal ─────────────────────────────────────────────────────────────
const FORM_INIT = { name: '', url: '', purpose: '', category: 'Personal', notes: '' };

const AddEditModal = ({ visible, editing, onClose, onSave }) => {
  const s = useThemedStyles(baseStyles);
  const m = useThemedStyles(baseM);
  const dc = useDarkColors();
  const [form, setForm]     = useState(FORM_INIT);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [showCatPicker, setShowCatPicker] = useState(false);

  React.useEffect(() => {
    if (visible) {
      setForm(editing ? { name: editing.name||'', url: editing.url||'', purpose: editing.purpose||'', category: editing.category||'Personal', notes: editing.notes||'' } : FORM_INIT);
      setErrors({});
      setSaving(false);
      setShowCatPicker(false);
    }
  }, [visible, editing]);

  const field = (key, val) => setForm(p => ({ ...p, [key]: val }));

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Website name is required.';
    const normalized = normalizeURL(form.url);
    if (!form.url.trim()) errs.url = 'URL is required.';
    else if (!normalized || !isValidURL(normalized)) errs.url = 'Enter a valid URL (e.g. https://example.com)';
    return errs;
  };

  const handleSave = async () => {
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    setSaving(true);
    await onSave({ ...form, url: normalizeURL(form.url) });
    setSaving(false);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={m.overlay}>
          <View style={m.sheet}>
            <View style={m.header}>
              <Text style={m.title}>{editing ? 'Edit Website' : 'Add Website'}</Text>
              <TouchableOpacity onPress={onClose}><X color={dc.icon('#111216')} size={22} /></TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={m.label}>Website Name <Text style={m.req}>*</Text></Text>
              <TextInput style={[m.input, errors.name && m.inputErr]} placeholder="e.g. Netflix" placeholderTextColor="#9CA3AF" value={form.name} onChangeText={v => field('name', v)} maxLength={100} />
              {errors.name ? <Text style={m.errText}>{errors.name}</Text> : null}

              <Text style={m.label}>Website URL <Text style={m.req}>*</Text></Text>
              <TextInput style={[m.input, errors.url && m.inputErr]} placeholder="https://example.com or www.example.com" placeholderTextColor="#9CA3AF" value={form.url} onChangeText={v => { field('url', v); if (errors.url) setErrors(p=>({...p,url:''})); }} autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={500} />
              {errors.url ? <Text style={m.errText}>{errors.url}</Text> : null}

              <Text style={m.label}>Purpose / Description</Text>
              <TextInput style={m.input} placeholder="What is this website for?" placeholderTextColor="#9CA3AF" value={form.purpose} onChangeText={v => field('purpose', v)} maxLength={200} />

              <Text style={m.label}>Category</Text>
              <TouchableOpacity style={[m.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]} onPress={() => setShowCatPicker(p => !p)}>
                <Text style={{ color: dc.text, fontSize: 14, fontWeight: '500' }}>{form.category}</Text>
                <ChevronDown color={dc.muted} size={16} />
              </TouchableOpacity>
              {showCatPicker && (
                <View style={m.catMenu}>
                  {CATEGORIES.filter(c => c !== 'All').map(cat => (
                    <TouchableOpacity key={cat} style={m.catOpt} onPress={() => { field('category', cat); setShowCatPicker(false); }}>
                      <Text style={[m.catOptText, form.category === cat && { color: dc.text, fontWeight: '700' }]}>{cat}</Text>
                      {form.category === cat && <CheckCircle color={dc.text} size={15} />}
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <Text style={m.label}>Notes (optional)</Text>
              <TextInput style={[m.input, { height: 80, textAlignVertical: 'top' }]} placeholder="Additional notes..." placeholderTextColor="#9CA3AF" value={form.notes} onChangeText={v => field('notes', v)} multiline maxLength={500} />

              <TouchableOpacity style={[m.saveBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving}>
                {saving ? <ActivityIndicator color="#FFFFFF" size="small" /> : <CheckCircle color="#FFFFFF" size={18} />}
                <Text style={m.saveBtnText}>{saving ? 'Saving...' : editing ? 'Update Website' : 'Save Website'}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const WebsiteCard = ({ item, onOpen, onEdit, onDelete, onFavorite }) => {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  return (
  <View style={s.card}>
    <View style={s.cardTop}>
      <View style={s.cardIconWrap}>
        <Globe color={dc.icon('#111216')} size={21} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.cardName} numberOfLines={1}>{item.name}</Text>
        <Text style={s.cardDomain} numberOfLines={1}>{getDomain(item.url)}</Text>
      </View>
      <TouchableOpacity style={s.favBtn} onPress={() => onFavorite(item)}>
        <Star color={item.favorite ? dc.icon('#111216') : '#9CA3AF'} size={18} fill={item.favorite ? dc.icon('#111216') : 'none'} />
      </TouchableOpacity>
    </View>

    {item.purpose ? <Text style={s.cardPurpose} numberOfLines={2}>{item.purpose}</Text> : null}

    <View style={s.cardMeta}>
      <View style={s.catBadge}><Text style={s.catBadgeText}>{item.category || 'Other'}</Text></View>
      {item.notes ? <Text style={s.cardNotes} numberOfLines={1}>{item.notes}</Text> : null}
    </View>

    <View style={s.cardActions}>
      <TouchableOpacity style={s.openBtn} onPress={() => onOpen(item)}>
        <ExternalLink color="#FFFFFF" size={15} />
        <Text style={s.openBtnText}>Open</Text>
      </TouchableOpacity>
      <TouchableOpacity style={s.iconBtn} onPress={() => onEdit(item)}>
        <Edit3 color={dc.icon('#111216')} size={16} />
      </TouchableOpacity>
      <TouchableOpacity style={[s.iconBtn, { backgroundColor: dc.isDark ? 'rgba(220,38,38,0.18)' : '#FEF2F2', borderColor: dc.isDark ? 'rgba(220,38,38,0.40)' : '#FECACA' }]} onPress={() => onDelete(item)}>
        <Trash2 color="#DC2626" size={16} />
      </TouchableOpacity>
    </View>
  </View>
  );
};

export default function AdvancedWebsiteManagerScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
  const { user } = useContext(AuthContext);
  const [websites, setWebsites] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort]         = useState('newest');
  const [showSort, setShowSort] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing]   = useState(null);

  const load = useCallback(async () => {
    if (!user?.user_id) return;
    setLoading(true);
    try {
      const data = await getWebsiteLinks(user.user_id);
      setWebsites(Array.isArray(data) ? data : []);
    } catch { setWebsites([]); }
    setLoading(false);
  }, [user?.user_id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Filtered + sorted list
  const displayed = useMemo(() => {
    let list = [...websites];
    // category filter
    if (category !== 'All') list = list.filter(w => w.category === category);
    // search
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(w =>
        (w.name||'').toLowerCase().includes(q) ||
        (w.url||'').toLowerCase().includes(q) ||
        (w.purpose||'').toLowerCase().includes(q) ||
        (w.notes||'').toLowerCase().includes(q)
      );
    }
    // sort
    switch (sort) {
      case 'updated':   list.sort((a,b) => (b.updatedAt||b.createdAt||'').localeCompare(a.updatedAt||a.createdAt||'')); break;
      case 'az':        list.sort((a,b) => (a.name||'').localeCompare(b.name||'')); break;
      case 'za':        list.sort((a,b) => (b.name||'').localeCompare(a.name||'')); break;
      case 'favorites': list.sort((a,b) => (b.favorite?1:0)-(a.favorite?1:0)); break;
      default:          list.sort((a,b) => (b.createdAt||'').localeCompare(a.createdAt||'')); break;
    }
    return list;
  }, [websites, category, search, sort]);

  // ── Actions ──────────────────────────────────────────────────────────────
  const handleSave = async (form) => {
    try {
      if (editing) {
        await updateWebsiteLink(user.user_id, editing.id, { ...form, updatedAt: new Date().toISOString() });
      } else {
        await addWebsiteLink(user.user_id, form);
      }
      await load();
      setModalVisible(false);
      setEditing(null);
    } catch (e) {}
  };

  const handleEdit = (item) => { setEditing(item); setModalVisible(true); };

  const handleDelete = (item) => {
    const doDelete = async () => {
      try { await deleteWebsiteLink(user.user_id, item.id); await load(); } catch {}
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete "${item.name}"?`)) doDelete();
    } else {
      Alert.alert('Delete Website', `Delete "${item.name}"?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: doDelete }
      ]);
    }
  };

  const handleFavorite = async (item) => {
    try {
      await updateWebsiteLink(user.user_id, item.id, { favorite: !item.favorite, updatedAt: new Date().toISOString() });
      await load();
    } catch {}
  };

  const handleOpen = async (item) => {
    const ok = await openURL(item.url);
    if (!ok) {
      if (Platform.OS === 'web') window.alert('Could not open the URL. Please check it is valid.');
      else Alert.alert('Cannot Open', 'Could not open the URL. Please check it is valid.');
    }
  };

  const resetFilters = () => { setSearch(''); setCategory('All'); };

  const isFiltered = search.trim() || category !== 'All';

  return (
    <SafeAreaView style={s.safe}>
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        <View style={{ width: 28 }} />
        <Text style={s.headerTitle}>Website & Link Manager</Text>
        <TouchableOpacity style={s.addIconBtn} onPress={() => { setEditing(null); setModalVisible(true); }}>
          <Plus color="#111216" size={24} />
        </TouchableOpacity>
      </View>

      <View style={s.searchWrap}>
        <View style={s.searchBar}>
          <Search color="#6B7280" size={18} />
          <TextInput
            style={s.searchInput}
            placeholder="Search websites, links or purpose..."
            placeholderTextColor="#9CA3AF"
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {search ? <TouchableOpacity onPress={() => setSearch('')}><X color="#6B7280" size={16} /></TouchableOpacity> : null}
        </View>
        <View style={s.controlRow}>
          <TouchableOpacity style={s.ctrlBtn} onPress={() => { setShowFilter(p=>!p); setShowSort(false); }}>
            <Filter color="#111216" size={14} />
            <Text style={s.ctrlBtnText}>{category}</Text>
            <ChevronDown color="#6B7280" size={12} />
          </TouchableOpacity>
          <TouchableOpacity style={s.ctrlBtn} onPress={() => { setShowSort(p=>!p); setShowFilter(false); }}>
            <ArrowUpDown color="#111216" size={14} />
            <Text style={s.ctrlBtnText}>{SORT_OPTIONS.find(o=>o.key===sort)?.label || 'Sort'}</Text>
            <ChevronDown color="#6B7280" size={12} />
          </TouchableOpacity>
          <Text style={s.countText}>{displayed.length} site{displayed.length !== 1 ? 's' : ''}</Text>
        </View>

        {showFilter && (
          <View style={s.dropdown}>
            {CATEGORIES.map(cat => (
              <TouchableOpacity key={cat} style={s.dropOpt} onPress={() => { setCategory(cat); setShowFilter(false); }}>
                <Text style={[s.dropOptText, category===cat && { color: '#111216', fontWeight:'700' }]}>{cat}</Text>
                {category===cat && <CheckCircle color="#111216" size={14} />}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {showSort && (
          <View style={s.dropdown}>
            {SORT_OPTIONS.map(o => (
              <TouchableOpacity key={o.key} style={s.dropOpt} onPress={() => { setSort(o.key); setShowSort(false); }}>
                <Text style={[s.dropOptText, sort===o.key && { color: '#111216', fontWeight:'700' }]}>{o.label}</Text>
                {sort===o.key && <CheckCircle color="#111216" size={14} />}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {loading ? (
        <View style={s.centerState}>
          <ActivityIndicator color="#111216" size="large" />
        </View>
      ) : websites.length === 0 ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <EmptyState onAdd={() => { setEditing(null); setModalVisible(true); }} />
          <SecurityFooter />
        </ScrollView>
      ) : displayed.length === 0 ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <NoResults onClear={resetFilters} />
          <SecurityFooter />
        </ScrollView>
      ) : (
        <FlatList
          data={displayed}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <WebsiteCard
              item={item}
              onOpen={handleOpen}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onFavorite={handleFavorite}
            />
          )}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListFooterComponent={<><SecurityFooter /><View style={{height:40}}/></>}
        />
      )}

      <AddEditModal
        visible={modalVisible}
        editing={editing}
        onClose={() => { setModalVisible(false); setEditing(null); }}
        onSave={handleSave}
      />
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F5F7' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB', backgroundColor: '#FFFFFF'
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#111216', flex: 1, textAlign: 'center' },
  backBtn: { padding: 4 },
  addIconBtn: { padding: 4 },

  searchWrap: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6, zIndex: 20 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB',
    paddingHorizontal: 14, height: 46, marginBottom: 8
  },
  searchInput: { flex: 1, color: '#111216', fontSize: 14, ...Platform.select({ web: { outlineStyle: 'none' } }) },

  controlRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  ctrlBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB',
    paddingHorizontal: 12, paddingVertical: 7
  },
  ctrlBtnText: { fontSize: 12.5, color: '#111216', fontWeight: '600', maxWidth: 100 },
  countText: { marginLeft: 'auto', fontSize: 12, color: '#6B7280', fontWeight: '600' },

  dropdown: {
    position: 'absolute', top: 100, left: 16, right: 16, zIndex: 100,
    backgroundColor: '#FFFFFF', borderRadius: 12,
    borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 6
  },
  dropOpt: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 13, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6'
  },
  dropOptText: { fontSize: 14, color: '#111216' },

  list: { padding: 16, paddingBottom: 20 },

  card: {
    backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB',
    padding: 15, marginBottom: 10
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  cardIconWrap: { width: 42, height: 42, borderRadius: 12, backgroundColor: '#F2F2F7', justifyContent: 'center', alignItems: 'center' },
  cardName: { fontSize: 15.5, fontWeight: '700', color: '#111216' },
  cardDomain: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  favBtn: { padding: 4 },
  cardPurpose: { fontSize: 13, color: '#6B7280', lineHeight: 18, marginBottom: 8 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' },
  catBadge: { backgroundColor: '#F2F2F7', borderRadius: 6, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 8, paddingVertical: 3 },
  catBadgeText: { fontSize: 11, color: '#111216', fontWeight: '700' },
  cardNotes: { fontSize: 12, color: '#6B7280', flex: 1 },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  openBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#111216', borderRadius: 10, paddingVertical: 10
  },
  openBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 },
  iconBtn: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', justifyContent: 'center', alignItems: 'center' },

  centerState: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingVertical: 60 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#111216', marginTop: 14, marginBottom: 6 },
  emptySub: { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20, marginBottom: 22 },
  emptyBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#111216', borderRadius: 12, paddingHorizontal: 22, paddingVertical: 12 },
  emptyBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14.5 },
});

const baseM = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(17,18,22,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '92%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 18, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  title: { fontSize: 18, fontWeight: '800', color: '#111216' },
  label: { fontSize: 12.5, color: '#6B7280', marginTop: 14, marginBottom: 6, fontWeight: '700' },
  req: { color: '#DC2626' },
  input: { backgroundColor: '#F5F5F7', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 14, paddingVertical: 12, color: '#111216', fontSize: 14, ...Platform.select({ web: { outlineStyle: 'none' } }) },
  inputErr: { borderColor: '#DC2626' },
  errText: { color: '#DC2626', fontSize: 12, marginTop: 4, fontWeight: '600' },
  catMenu: { backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', marginTop: 6, overflow: 'hidden' },
  catOpt: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  catOptText: { fontSize: 14, color: '#111216' },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#111216', borderRadius: 13, paddingVertical: 15, marginTop: 22 },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15.5 },
});

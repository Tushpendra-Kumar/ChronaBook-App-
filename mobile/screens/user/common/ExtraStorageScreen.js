import React, { useContext, useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView,
  Modal, TextInput, Alert, ActivityIndicator, Platform, StatusBar, KeyboardAvoidingView
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import {
  Paperclip, Upload, Trash2, FileText, Image as ImageIcon,
  Search, Filter, HardDrive, CloudOff, ChevronDown, ChevronUp,
  PenLine
} from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import SecurityFooter from '../../../components/SecurityFooter';
import {
  getAttachments, addAttachment, deleteAttachment, updateAttachment,
  getStorageStats, formatBytes, pickFile, MODULES
} from '../../../services/attachmentService';

const SORT_OPTIONS = ['Newest First', 'Oldest First', 'Name A–Z', 'Largest First'];
const FILTER_OPTIONS = ['All', 'Images', 'Documents', 'Recent', 'Largest Files'];

export default function ExtraStorageScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
  const { user } = useContext(AuthContext);

  const [attachments, setAttachments] = useState([]);
  const [stats, setStats] = useState({ totalFiles: 0, totalSize: 0, imageCount: 0, docCount: 0 });
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  // Search / Filter / Sort
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [activeSort, setActiveSort] = useState('Newest First');
  const [showSortMenu, setShowSortMenu] = useState(false);

  // Add Attachment Modal
  const [addModal, setAddModal] = useState(false);
  const [pendingFile, setPendingFile] = useState(null);
  const [pendingDesc, setPendingDesc] = useState('');
  const [pendingModule, setPendingModule] = useState('General / Personal');
  const [showModulePicker, setShowModulePicker] = useState(false);

  // Detail Modal
  const [detailItem, setDetailItem] = useState(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editMode, setEditMode] = useState(false);

  const load = useCallback(async () => {
    if (!user?.user_id) return;
    setLoading(true);
    const list = await getAttachments(user.user_id);
    setAttachments(list);
    const s = await getStorageStats(user.user_id);
    setStats(s);
    setLoading(false);
  }, [user?.user_id]);

  useEffect(() => { load(); }, [load]);

  const handlePickFile = async () => {
    try {
      const file = await pickFile();
      if (!file) return;
      setPendingFile(file);
      setPendingDesc('');
      setPendingModule('General / Personal');
      setAddModal(true);
    } catch (e) {
      if (Platform.OS === 'web') window.alert('Error: ' + e.message);
      else Alert.alert('Error', e.message);
    }
  };

  const handleSaveAttachment = async () => {
    if (!pendingFile) return;
    setUploading(true);
    try {
      const fileData = { ...pendingFile, description: pendingDesc, module: pendingModule };
      await addAttachment(user.user_id, fileData);
      setAddModal(false);
      setPendingFile(null);
      load();
    } catch (e) {
      if (e.message === 'DUPLICATE') {
        const proceed = Platform.OS === 'web'
          ? window.confirm('A similar file already exists. Add anyway?')
          : await new Promise(res => Alert.alert('Duplicate File', 'A similar file already exists. Add anyway?', [
              { text: 'Cancel', onPress: () => res(false), style: 'cancel' },
              { text: 'Add Anyway', onPress: () => res(true) }
            ]));
        if (proceed) {
          // Force add by temporarily renaming
          const forceFile = { ...pendingFile, name: pendingFile.name + '_copy', description: pendingDesc, module: pendingModule };
          await addAttachment(user.user_id, forceFile);
          setAddModal(false);
          setPendingFile(null);
          load();
        }
      } else {
        if (Platform.OS === 'web') window.alert('Upload failed: ' + e.message);
        else Alert.alert('Upload Failed', e.message);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = (item) => {
    const doDelete = async () => {
      await deleteAttachment(user.user_id, item.id);
      setDetailItem(null);
      load();
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Delete this attachment permanently?\n\nThis action cannot be undone.')) doDelete();
    } else {
      Alert.alert(
        'Delete Attachment',
        'Delete this attachment permanently?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: doDelete }
        ]
      );
    }
  };

  const handleSaveEdit = async () => {
    if (!detailItem) return;
    const updated = await updateAttachment(user.user_id, detailItem.id, {
      name: editName.trim() || detailItem.name,
      description: editDesc
    });
    setDetailItem(updated);
    setEditMode(false);
    load();
  };

  const openDetail = (item) => {
    setDetailItem(item);
    setEditName(item.name);
    setEditDesc(item.description || '');
    setEditMode(false);
  };

  // Filter + Sort + Search
  const filteredAndSorted = (() => {
    let list = [...attachments];

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(a =>
        a.name.toLowerCase().includes(q) ||
        (a.description && a.description.toLowerCase().includes(q)) ||
        (a.module && a.module.toLowerCase().includes(q))
      );
    }

    // Filter
    if (activeFilter === 'Images') list = list.filter(a => a.type && a.type.startsWith('image/'));
    else if (activeFilter === 'Documents') list = list.filter(a => !a.type || !a.type.startsWith('image/'));
    else if (activeFilter === 'Recent') list = list.filter(a => Date.now() - a.uploadedAt < 7 * 24 * 60 * 60 * 1000);
    else if (activeFilter === 'Largest Files') list = list.sort((a, b) => (b.size || 0) - (a.size || 0));

    // Sort
    if (activeSort === 'Newest First') list.sort((a, b) => b.uploadedAt - a.uploadedAt);
    else if (activeSort === 'Oldest First') list.sort((a, b) => a.uploadedAt - b.uploadedAt);
    else if (activeSort === 'Name A–Z') list.sort((a, b) => a.name.localeCompare(b.name));
    else if (activeSort === 'Largest First') list.sort((a, b) => (b.size || 0) - (a.size || 0));

    return list;
  })();

  const formatDate = (ts) => new Date(ts).toLocaleDateString() + ' ' + new Date(ts).toLocaleTimeString();

  const getFileIcon = (type, color = '#111216', size = 22) => {
    if (type && type.startsWith('image/')) return <ImageIcon color={color} size={size} />;
    return <FileText color={color} size={size} />;
  };

  return (
    <SafeAreaView style={s.safe}>
      {/* HEADER */}
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        <View style={{ width: 28 }} />
        <Text style={s.headerTitle}>Extra Storage & Attachments</Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView contentContainerStyle={s.scroll}>

        {/* STORAGE OVERVIEW */}
        <View style={s.storageCard}>
          <View style={s.storageRow}>
            <View style={s.storageIconWrap}><HardDrive color="#FFFFFF" size={22} /></View>
            <View style={s.storageTextWrap}>
              <Text style={s.storageLabel}>Storage Used</Text>
              <Text style={s.storageValue}>{formatBytes(stats.totalSize)}</Text>
            </View>
            <View style={s.storageTextWrap}>
              <Text style={s.storageLabel}>Total Files</Text>
              <Text style={s.storageValue}>{stats.totalFiles}</Text>
            </View>
          </View>

          <View style={s.storageDivider} />

          <View style={s.storageRow}>
            <View style={s.storageIconWrap}><CloudOff color="#9CA3AF" size={20} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.storageLabel}>Cloud Storage</Text>
              <Text style={[s.storageValue, { color: '#9CA3AF', fontSize: 12, fontWeight: '500' }]}>
                Local device storage active. Cloud integration pending setup.
              </Text>
            </View>
          </View>

          <View style={s.storageBreakRow}>
            <View style={s.storageBreakItem}>
              <ImageIcon color="#9CA3AF" size={15} />
              <Text style={s.storageBreakText}>{stats.imageCount} Images</Text>
            </View>
            <View style={s.storageBreakItem}>
              <FileText color="#9CA3AF" size={15} />
              <Text style={s.storageBreakText}>{stats.docCount} Documents</Text>
            </View>
          </View>
        </View>

        {/* ADD BUTTON */}
        <TouchableOpacity style={s.addBtn} onPress={handlePickFile}>
          <Upload color="#FFFFFF" size={19} />
          <Text style={s.addBtnText}>Add Attachment</Text>
        </TouchableOpacity>

        {/* SEARCH */}
        <View style={s.searchRow}>
          <Search color="#6B7280" size={18} style={s.searchIcon} />
          <TextInput
            style={s.searchInput}
            placeholder="Search by name, description or module..."
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* FILTERS */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filterScroll}>
          {FILTER_OPTIONS.map(f => (
            <TouchableOpacity
              key={f}
              style={[s.filterChip, activeFilter === f && s.filterChipActive]}
              onPress={() => setActiveFilter(f)}
            >
              <Text style={[s.filterChipText, activeFilter === f && s.filterChipTextActive]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* SORT */}
        <TouchableOpacity style={s.sortRow} onPress={() => setShowSortMenu(!showSortMenu)}>
          <Filter color="#6B7280" size={15} />
          <Text style={s.sortText}>Sort: {activeSort}</Text>
          {showSortMenu ? <ChevronUp color="#6B7280" size={15} /> : <ChevronDown color="#6B7280" size={15} />}
        </TouchableOpacity>
        {showSortMenu && (
          <View style={s.sortMenu}>
            {SORT_OPTIONS.map(opt => (
              <TouchableOpacity key={opt} style={s.sortOption} onPress={() => { setActiveSort(opt); setShowSortMenu(false); }}>
                <Text style={[s.sortOptionText, activeSort === opt && { color: '#111216', fontWeight: '700' }]}>{opt}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* ATTACHMENT LIST */}
        {loading ? (
          <ActivityIndicator color="#111216" size="large" style={{ marginTop: 40 }} />
        ) : filteredAndSorted.length === 0 ? (
          <View style={s.emptyState}>
            <Paperclip size={44} color="#9CA3AF" />
            <Text style={s.emptyTitle}>
              {searchQuery || activeFilter !== 'All' ? 'No results found' : 'No attachments yet'}
            </Text>
            <Text style={s.emptyDesc}>
              {searchQuery || activeFilter !== 'All'
                ? 'Try adjusting your search or filter.'
                : 'Keep your important files connected to the things you manage.'}
            </Text>
            {!searchQuery && activeFilter === 'All' && (
              <TouchableOpacity style={s.emptyCTA} onPress={handlePickFile}>
                <Text style={s.emptyCTAText}>Add Attachment</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          filteredAndSorted.map(item => (
            <TouchableOpacity key={item.id} style={s.attachCard} onPress={() => openDetail(item)}>
              <View style={s.attachIconWrap}>{getFileIcon(item.type)}</View>
              <View style={s.attachInfo}>
                <Text style={s.attachName} numberOfLines={1}>{item.name}</Text>
                <Text style={s.attachMeta}>{formatBytes(item.size)} • {item.module}</Text>
                {item.description ? <Text style={s.attachDesc} numberOfLines={1}>{item.description}</Text> : null}
              </View>
              <TouchableOpacity onPress={() => handleDelete(item)} style={{ padding: 8 }}>
                <Trash2 color="#DC2626" size={18} />
              </TouchableOpacity>
            </TouchableOpacity>
          ))
        )}

        <View style={{ height: 40 }} />
        <SecurityFooter />
      </ScrollView>

      {/* ===================== ADD ATTACHMENT MODAL ===================== */}
      <Modal visible={addModal} transparent animationType="slide" statusBarTranslucent onRequestClose={() => { setAddModal(false); setPendingFile(null); }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.overlay}>
          <View style={s.modalBox}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Add Attachment</Text>
              <TouchableOpacity onPress={() => { setAddModal(false); setPendingFile(null); }}>
                <Text style={s.modalClose}>Cancel</Text>
              </TouchableOpacity>
            </View>

            {pendingFile && (
              <View style={s.filePreviewCard}>
                <View style={s.filePreviewIcon}>{getFileIcon(pendingFile.type)}</View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={s.filePreviewName} numberOfLines={2}>{pendingFile.name}</Text>
                  <Text style={s.filePreviewMeta}>{formatBytes(pendingFile.size)} • {pendingFile.type}</Text>
                </View>
              </View>
            )}

            <Text style={s.inputLabel}>Description (optional)</Text>
            <TextInput
              style={s.textInput}
              placeholder="Add a note about this file..."
              placeholderTextColor="#9CA3AF"
              value={pendingDesc}
              onChangeText={setPendingDesc}
              multiline
              numberOfLines={2}
            />

            <Text style={s.inputLabel}>Associated Module</Text>
            <TouchableOpacity style={s.modulePicker} onPress={() => setShowModulePicker(true)}>
              <Text style={s.modulePickerText}>{pendingModule}</Text>
              <ChevronDown color="#6B7280" size={18} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.saveBtn, uploading && { opacity: 0.6 }]}
              onPress={handleSaveAttachment}
              disabled={uploading}
            >
              {uploading ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={s.saveBtnText}>Save Attachment</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ===================== MODULE PICKER MODAL ===================== */}
      <Modal visible={showModulePicker} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setShowModulePicker(false)}>
        <View style={s.overlay}>
          <View style={[s.modalBox, { height: '70%' }]}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Select Module</Text>
              <TouchableOpacity onPress={() => setShowModulePicker(false)}>
                <Text style={s.modalClose}>Done</Text>
              </TouchableOpacity>
            </View>
            <ScrollView>
              {MODULES.map(m => (
                <TouchableOpacity
                  key={m}
                  style={[s.moduleOption, pendingModule === m && s.moduleOptionActive]}
                  onPress={() => { setPendingModule(m); setShowModulePicker(false); }}
                >
                  <Text style={[s.moduleOptionText, pendingModule === m && { color: '#111216', fontWeight: '700' }]}>{m}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ===================== DETAIL MODAL ===================== */}
      <Modal visible={!!detailItem} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setDetailItem(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.overlay}>
          <View style={[s.modalBox, { height: '75%' }]}>
            {detailItem && (
              <>
                <View style={s.modalHeader}>
                  <Text style={s.modalTitle} numberOfLines={1}>File Details</Text>
                  <TouchableOpacity onPress={() => setDetailItem(null)}>
                    <Text style={s.modalClose}>Close</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView>
                  <View style={s.detailPreview}>
                    {detailItem.type && detailItem.type.startsWith('image/') && detailItem.uri ? (
                      Platform.OS === 'web' ? (
                        <View style={s.detailImgBox}>
                          <img src={detailItem.uri} style={{ width: '100%', height: 180, objectFit: 'contain', borderRadius: 8 }} alt={detailItem.name} />
                        </View>
                      ) : (
                        <View style={s.detailImgBox}>
                          <ImageIcon color="#111216" size={56} />
                          <Text style={{ color: '#6B7280', marginTop: 8, fontSize: 12 }}>Open with native viewer</Text>
                        </View>
                      )
                    ) : (
                      <View style={s.detailImgBox}>
                        <FileText color="#111216" size={56} />
                      </View>
                    )}
                  </View>

                  {editMode ? (
                    <>
                      <Text style={s.inputLabel}>Filename</Text>
                      <TextInput
                        style={s.textInput}
                        value={editName}
                        onChangeText={setEditName}
                        placeholderTextColor="#9CA3AF"
                      />
                      <Text style={s.inputLabel}>Description</Text>
                      <TextInput
                        style={s.textInput}
                        value={editDesc}
                        onChangeText={setEditDesc}
                        placeholder="Add a description..."
                        placeholderTextColor="#9CA3AF"
                        multiline
                        numberOfLines={3}
                      />
                      <View style={s.detailActions}>
                        <TouchableOpacity style={s.detailSaveBtn} onPress={handleSaveEdit}>
                          <Text style={s.detailSaveBtnText}>Save</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={s.detailCancelBtn} onPress={() => setEditMode(false)}>
                          <Text style={s.detailCancelBtnText}>Cancel</Text>
                        </TouchableOpacity>
                      </View>
                    </>
                  ) : (
                    <>
                      {[
                        { label: 'Filename', value: detailItem.name },
                        { label: 'File Type', value: detailItem.type },
                        { label: 'File Size', value: formatBytes(detailItem.size) },
                        { label: 'Uploaded', value: formatDate(detailItem.uploadedAt) },
                        { label: 'Module', value: detailItem.module },
                        { label: 'Description', value: detailItem.description || '—' }
                      ].map(r => (
                        <View key={r.label} style={s.infoRow}>
                          <Text style={s.infoRowLabel}>{r.label}</Text>
                          <Text style={s.infoRowValue}>{r.value}</Text>
                        </View>
                      ))}

                      <View style={s.detailActions}>
                        <TouchableOpacity style={s.detailEditBtn} onPress={() => setEditMode(true)}>
                          <PenLine color="#111216" size={16} />
                          <Text style={s.detailEditBtnText}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={s.detailDeleteBtn} onPress={() => handleDelete(detailItem)}>
                          <Trash2 color="#DC2626" size={16} />
                          <Text style={s.detailDeleteBtnText}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    </>
                  )}
                </ScrollView>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#111216', letterSpacing: 0.1 },
  backBtn: { padding: 4 },
  scroll: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 40 },

  storageCard: { 
    backgroundColor: '#111216', borderRadius: 20, 
    padding: 18, marginBottom: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12, shadowRadius: 12, elevation: 4
  },
  storageRow: { flexDirection: 'row', alignItems: 'center' },
  storageIconWrap: { width: 44, height: 44, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  storageTextWrap: { flex: 1 },
  storageLabel: { fontSize: 10.5, color: '#9CA3AF', fontWeight: '800', letterSpacing: 1.4, textTransform: 'uppercase', marginBottom: 2 },
  storageValue: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  storageDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.12)', marginVertical: 14 },
  storageBreakRow: { flexDirection: 'row', gap: 20, marginTop: 12 },
  storageBreakItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  storageBreakText: { fontSize: 12, color: '#D1D5DB' },

  addBtn: { backgroundColor: '#111216', borderRadius: 13, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 16, gap: 8 },
  addBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },

  searchRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 12, marginBottom: 12 },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, height: 42, color: '#111216', fontSize: 14, ...Platform.select({ web: { outlineStyle: 'none' } }) },

  filterScroll: { marginBottom: 10 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', marginRight: 8, backgroundColor: '#FFFFFF' },
  filterChipActive: { backgroundColor: '#111216', borderColor: '#111216' },
  filterChipText: { fontSize: 13, color: '#6B7280', fontWeight: '600' },
  filterChipTextActive: { color: '#FFFFFF', fontWeight: '700' },

  sortRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, marginBottom: 4 },
  sortText: { flex: 1, fontSize: 13, color: '#6B7280', fontWeight: '500' },
  sortMenu: { backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', marginBottom: 12, overflow: 'hidden' },
  sortOption: { paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  sortOptionText: { fontSize: 14, color: '#111216' },

  attachCard: { 
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', 
    borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1
  },
  attachIconWrap: { width: 44, height: 44, borderRadius: 13, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  attachInfo: { flex: 1 },
  attachName: { fontSize: 14.5, fontWeight: '700', color: '#111216', marginBottom: 3 },
  attachMeta: { fontSize: 12, color: '#6B7280', marginBottom: 2 },
  attachDesc: { fontSize: 12, color: '#6B7280', fontStyle: 'italic' },

  emptyState: { paddingTop: 50, alignItems: 'center', paddingHorizontal: 24 },
  emptyTitle: { fontSize: 17, color: '#111216', fontWeight: '700', marginTop: 14, marginBottom: 6 },
  emptyDesc: { fontSize: 13.5, color: '#6B7280', textAlign: 'center', lineHeight: 20 },
  emptyCTA: { marginTop: 20, backgroundColor: '#111216', paddingHorizontal: 26, paddingVertical: 12, borderRadius: 12 },
  emptyCTAText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14.5 },

  overlay: { flex: 1, backgroundColor: 'rgba(17,18,22,0.55)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, color: '#111216', fontWeight: '800', flex: 1 },
  modalClose: { fontSize: 15, color: '#6B7280', fontWeight: '600' },

  filePreviewCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F5F5F7', borderRadius: 12, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  filePreviewIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  filePreviewName: { fontSize: 14, color: '#111216', fontWeight: '700', marginBottom: 2 },
  filePreviewMeta: { fontSize: 12, color: '#6B7280' },

  inputLabel: { fontSize: 12, color: '#6B7280', fontWeight: '700', letterSpacing: 0.4, marginBottom: 6, marginTop: 14 },
  textInput: { backgroundColor: '#F5F5F7', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 14, paddingVertical: 11, color: '#111216', fontSize: 14 },

  modulePicker: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F5F5F7', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 14, paddingVertical: 12 },
  modulePickerText: { fontSize: 14, color: '#111216', fontWeight: '500' },

  saveBtn: { backgroundColor: '#111216', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 20 },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },

  moduleOption: { paddingVertical: 14, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  moduleOptionActive: { backgroundColor: '#F5F5F7', borderRadius: 8 },
  moduleOptionText: { fontSize: 15, color: '#111216' },

  detailPreview: { alignItems: 'center', marginBottom: 16 },
  detailImgBox: { backgroundColor: '#F5F5F7', borderRadius: 14, padding: 20, alignItems: 'center', width: '100%', borderWidth: 1, borderColor: '#E5E7EB' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  infoRowLabel: { fontSize: 13, color: '#6B7280', flex: 1 },
  infoRowValue: { fontSize: 13, color: '#111216', fontWeight: '600', flex: 2, textAlign: 'right' },
  detailActions: { flexDirection: 'row', gap: 10, marginTop: 20, marginBottom: 8 },
  detailEditBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2F2F7', paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', gap: 6 },
  detailEditBtnText: { color: '#111216', fontWeight: '700', fontSize: 14 },
  detailDeleteBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FEF2F2', paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#FECACA', gap: 6 },
  detailDeleteBtnText: { color: '#DC2626', fontWeight: '700', fontSize: 14 },
  detailSaveBtn: { flex: 1, backgroundColor: '#111216', alignItems: 'center', paddingVertical: 12, borderRadius: 12 },
  detailSaveBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  detailCancelBtn: { flex: 1, backgroundColor: '#F2F2F7', alignItems: 'center', paddingVertical: 12, borderRadius: 12 },
  detailCancelBtnText: { color: '#111216', fontWeight: '600', fontSize: 14 }
});

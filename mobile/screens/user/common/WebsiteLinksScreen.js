import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, Modal, SafeAreaView, ScrollView, Platform, Linking } from 'react-native';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import { AuthContext } from '../../../context/AuthContext';
import { getWebsiteLinks, addWebsiteLink, updateWebsiteLink, deleteWebsiteLink } from '../../../services/personalDataService';
import SecurityFooter from '../../../components/SecurityFooter';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';
import { Link, Search, Trash2, Plus, X, ExternalLink } from 'lucide-react-native';

export default function WebsiteLinksScreen() {
  const s = useThemedStyles(baseStyles);
  const { user } = useContext(AuthContext);
  const userId = user?.user_id || user?.id;
  const keyboardHeight = useKeyboardHeight();
  const [links, setLinks] = useState([]);
  const [search, setSearch] = useState('');
  
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [deleteItemId, setDeleteItemId] = useState(null);
  
  const [form, setForm] = useState({ name: '', url: '', description: '', category: '' });
  const [editItem, setEditItem] = useState(null);

  useEffect(() => { if (userId) load(); }, [userId]);
  const load = async () => { try { setLinks(await getWebsiteLinks(userId) || []); } catch { setLinks([]); } };

  const handleSave = async () => {
    if (!form.name.trim() || !form.url.trim()) return;
    let finalUrl = form.url.trim();
    if (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://')) {
      finalUrl = 'https://' + finalUrl;
    }
    const data = { ...form, url: finalUrl };
    if (editItem) {
      await updateWebsiteLink(userId, editItem.id, data);
    } else {
      await addWebsiteLink(userId, data);
    }
    setIsModalVisible(false); setEditItem(null); setForm({ name: '', url: '', description: '', category: '' }); load();
  };

  const openLink = (url) => Linking.openURL(url).catch(() => alert('Could not open the link'));
  const filtered = links.filter(n => (n.name+n.url+n.description+n.category).toLowerCase().includes(search.toLowerCase()));

  return (
    <SafeAreaView style={s.container}>
      <ParticleBackground />
      <View style={s.searchWrap}><Search size={20} color={C.textMuted} style={{marginRight:8}} /><TextInput style={s.searchInput} placeholderTextColor={C.textMuted} placeholder="Search websites..." value={search} onChangeText={setSearch} /></View>
      <FlatList
        data={filtered}
        keyExtractor={i => i.id}
        contentContainerStyle={s.listContent}
        ListFooterComponent={<SecurityFooter style={{marginTop: 24}}/>}
        ListEmptyComponent={<View style={s.empty}><Link size={48} color={C.textMuted} /><Text style={s.emptyT}>No Links</Text><Text style={s.emptyS}>Tap '+' to save a website</Text></View>}
        renderItem={({ item }) => (
          <View style={s.card}>
            <TouchableOpacity style={{flex: 1}} onPress={() => {setEditItem(item); setForm(item); setIsModalVisible(true);}}>
              <Text style={s.title}>{item.name}</Text>
              {item.category ? <Text style={s.cat}>{item.category}</Text> : null}
              {item.description ? <Text style={s.desc}>{item.description}</Text> : null}
              <Text style={s.url} numberOfLines={1}>{item.url}</Text>
            </TouchableOpacity>
            <View style={s.actions}>
              <TouchableOpacity onPress={() => openLink(item.url)} style={s.actionBtn}><ExternalLink size={20} color="#111216"/></TouchableOpacity>
              <TouchableOpacity onPress={() => setDeleteItemId(item.id)} style={[s.actionBtn, { backgroundColor: '#FEF2F2' }]}><Trash2 size={20} color="#DC2626"/></TouchableOpacity>
            </View>
          </View>
        )}
      />
      <TouchableOpacity style={s.fab} onPress={() => {setEditItem(null); setForm({name:'', url:'', description:'', category:''}); setIsModalVisible(true);}} activeOpacity={0.85}>
        <Plus size={26} color="#FFFFFF" strokeWidth={2.5} />
      </TouchableOpacity>
      
      <Modal visible={isModalVisible} animationType="slide" transparent statusBarTranslucent onRequestClose={() => setIsModalVisible(false)}>
        <View style={[s.modalOverlay, { paddingBottom: keyboardHeight }]}>
          <View style={s.modalContent}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>{editItem ? 'Edit Link' : 'Add Link'}</Text>
              <TouchableOpacity onPress={() => setIsModalVisible(false)}><X size={24} color="#6B7280"/></TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <TextInput style={s.input} placeholderTextColor="#8E8E93" placeholder="Website Name *" value={form.name} onChangeText={t => setForm({...form, name: t})} />
              <TextInput style={s.input} placeholderTextColor="#8E8E93" placeholder="URL (e.g., example.com) *" value={form.url} onChangeText={t => setForm({...form, url: t})} autoCapitalize="none" keyboardType="url" />
              <TextInput style={s.input} placeholderTextColor="#8E8E93" placeholder="Description/Purpose" value={form.description} onChangeText={t => setForm({...form, description: t})} />
              <TextInput style={s.input} placeholderTextColor="#8E8E93" placeholder="Category" value={form.category} onChangeText={t => setForm({...form, category: t})} />
              <TouchableOpacity style={[s.saveBtn, (!form.name || !form.url) && {opacity:0.85}]} onPress={handleSave}><Text style={[s.saveBtnText, { color: '#FFFFFF' }]}>Save</Text></TouchableOpacity>
              <View style={{height: 16}} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Delete Modal */}
      <Modal visible={!!deleteItemId} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setDeleteItemId(null)}>
        <View style={s.alertOverlay}>
          <View style={s.alertBox}>
            <Text style={s.alertTitle}>Delete Link</Text>
            <Text style={s.alertMessage}>Are you sure you want to delete this website?</Text>
            <View style={s.alertBtns}>
              <TouchableOpacity style={s.alertCancel} onPress={() => setDeleteItemId(null)}><Text style={s.alertCancelText}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity style={s.alertDelete} onPress={async () => { await deleteWebsiteLink(userId, deleteItemId); setDeleteItemId(null); load(); }}><Text style={s.alertDeleteText}>Delete</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F7' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', margin: 16, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 12 },
  searchInput: { flex: 1, color: '#111216', paddingVertical: 12, fontSize: 15, outlineStyle: 'none' },
  listContent: { padding: 16, paddingBottom: 100 },
  empty: { alignItems: 'center', marginTop: 80 }, emptyT: { color: '#111216', fontSize: 18, fontWeight: '800', marginVertical: 8 }, emptyS: { color: '#6B7280' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, marginBottom: 12, flexDirection: 'row', alignItems: 'center' },
  title: { color: '#111216', fontSize: 16, fontWeight: '700' },
  desc: { color: '#6B7280', fontSize: 13, marginTop: 4 },
  cat: { color: '#111216', fontSize: 11, fontWeight: '700', marginTop: 4, backgroundColor: '#F2F2F7', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  url: { color: '#0284C7', fontSize: 12, marginTop: 6 },
  actions: { flexDirection: 'row', marginLeft: 10 },
  actionBtn: { padding: 10, marginLeft: 6, backgroundColor: '#F2F2F7', borderRadius: 10 },
  fab: { position: 'absolute', bottom: 24, right: 24, backgroundColor: '#111216', width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 32, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }, modalTitle: { color: '#111216', fontSize: 20, fontWeight: '800' },
  input: { backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, color: '#111216', padding: 14, fontSize: 15, marginBottom: 12, outlineStyle: 'none' },
  saveBtn: { padding: 16, borderRadius: 12, backgroundColor: '#111216', alignItems: 'center', marginTop: 10 }, saveBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  alertOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  alertBox: { backgroundColor: '#FFFFFF', width: '100%', maxWidth: 340, borderRadius: 20, padding: 24, borderWidth: 1, borderColor: '#E5E7EB' },
  alertTitle: { fontSize: 18, fontWeight: '800', color: '#111216', marginBottom: 10 }, alertMessage: { fontSize: 14, color: '#6B7280', marginBottom: 20, lineHeight: 20 },
  alertBtns: { flexDirection: 'row', gap: 12 }, alertCancel: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center' }, alertCancelText: { color: '#111216', fontWeight: '700' },
  alertDelete: { flex: 1, backgroundColor: '#DC2626', padding: 14, borderRadius: 12, alignItems: 'center' }, alertDeleteText: { color: '#FFFFFF', fontWeight: '800' }
});

import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, Modal, SafeAreaView, ScrollView, Platform, Alert } from 'react-native';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import { AuthContext } from '../../../context/AuthContext';
import { getVaultCredentials, addVaultCredential, updateVaultCredential, deleteVaultCredential } from '../../../services/personalDataService';
import SecurityFooter from '../../../components/SecurityFooter';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';
import { Lock, Search, Trash2, Plus, X, Eye, EyeOff } from 'lucide-react-native';

export default function PasswordVaultScreen() {
  const s = useThemedStyles(baseStyles);
  const { user } = useContext(AuthContext);
  const userId = user?.user_id || user?.id;
  const keyboardHeight = useKeyboardHeight();
  const [credentials, setCredentials] = useState([]);
  const [search, setSearch] = useState('');
  
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [deleteItemId, setDeleteItemId] = useState(null);
  
  const [form, setForm] = useState({ service: '', username: '', password: '', note: '' });
  const [editItem, setEditItem] = useState(null);
  const [visiblePasswords, setVisiblePasswords] = useState({});

  useEffect(() => { if (userId) load(); }, [userId]);
  const load = async () => { try { setCredentials(await getVaultCredentials(userId) || []); } catch { setCredentials([]); } };

  const handleSave = async () => {
    if (!form.service.trim()) return Alert.alert('Validation', 'Please enter a Service/Website Name.');
    if (!form.password.trim()) return Alert.alert('Validation', 'Please enter a Password.');
    try {
      const cleanForm = {
        service: form.service.trim(),
        username: (form.username || '').trim(),
        password: form.password,
        note: (form.note || '').trim(),
      };
      if (editItem) {
        await updateVaultCredential(userId, editItem.id, cleanForm);
      } else {
        await addVaultCredential(userId, cleanForm);
      }
      setIsModalVisible(false);
      setEditItem(null);
      setForm({ service: '', username: '', password: '', note: '' });
      await load();
    } catch (e) {
      Alert.alert('Error', 'Could not save credential: ' + (e?.message || 'Unknown error'));
    }
  };

  const toggleVisibility = (id) => setVisiblePasswords(p => ({...p, [id]: !p[id]}));

  const filtered = credentials.filter(n => ((n.service || '') + (n.username || '')).toLowerCase().includes(search.toLowerCase()));

  return (
    <SafeAreaView style={s.container}>
      <ParticleBackground />
      <View style={s.searchWrap}><Search size={20} color={C.textMuted} style={{marginRight:8}} /><TextInput style={s.searchInput} placeholderTextColor={C.textMuted} placeholder="Search services..." value={search} onChangeText={setSearch} /></View>
      <FlatList
        data={filtered}
        keyExtractor={(i, idx) => i?.id || String(idx)}
        contentContainerStyle={s.listContent}
        ListFooterComponent={<SecurityFooter style={{marginTop: 24}}/>}
        ListEmptyComponent={<View style={s.empty}><Lock size={48} color={C.textMuted} /><Text style={s.emptyT}>Vault is Empty</Text><Text style={s.emptyS}>Tap '+' to save credentials securely</Text></View>}
        renderItem={({ item }) => (
          <View style={s.card}>
            <TouchableOpacity style={{flex: 1}} onPress={() => {setEditItem(item); setForm(item); setIsModalVisible(true);}}>
              <Text style={s.title}>{item.service}</Text>
              {item.username ? <Text style={s.user}>{item.username}</Text> : null}
              <View style={s.pwdWrap}>
                <Text style={s.pwd}>{visiblePasswords[item.id] ? item.password : '••••••••••••'}</Text>
                <TouchableOpacity onPress={() => toggleVisibility(item.id)} style={{padding: 5}}>
                  {visiblePasswords[item.id] ? <EyeOff size={16} color={C.textMuted}/> : <Eye size={16} color={C.textMuted}/>}
                </TouchableOpacity>
              </View>
              {item.note ? <Text style={s.note}>{item.note}</Text> : null}
            </TouchableOpacity>
            <View style={s.actions}>
              <TouchableOpacity onPress={() => setDeleteItemId(item.id)} style={s.actionBtn}><Trash2 size={20} color={C.error}/></TouchableOpacity>
            </View>
          </View>
        )}
      />
      <TouchableOpacity style={s.fab} onPress={() => {setEditItem(null); setForm({service:'', username:'', password:'', note:''}); setIsModalVisible(true);}} activeOpacity={0.85}>
        <Plus size={26} color="#FFFFFF" strokeWidth={2.5} />
      </TouchableOpacity>
      
      <Modal visible={isModalVisible} animationType="slide" transparent statusBarTranslucent onRequestClose={() => setIsModalVisible(false)}>
        <View style={[s.modalOverlay, { paddingBottom: keyboardHeight }]}>
          <View style={s.modalContent}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>{editItem ? 'Edit Credential' : 'Add Credential'}</Text>
              <TouchableOpacity onPress={() => setIsModalVisible(false)}><X size={24} color="#6B7280"/></TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <TextInput style={s.input} placeholderTextColor="#8E8E93" placeholder="Service/Website Name *" value={form.service} onChangeText={t => setForm({...form, service: t})} />
              <TextInput style={s.input} placeholderTextColor="#8E8E93" placeholder="Username / Email" value={form.username} onChangeText={t => setForm({...form, username: t})} autoCapitalize="none" />
              <View style={s.pwdInputWrap}>
                <TextInput style={[s.input, { flex: 1, marginBottom: 0, borderWidth: 0 }]} placeholderTextColor="#8E8E93" placeholder="Password *" value={form.password} onChangeText={t => setForm({...form, password: t})} secureTextEntry={!visiblePasswords['modal']} />
                <TouchableOpacity onPress={() => setVisiblePasswords(p => ({...p, 'modal': !p['modal']}))} style={{ paddingHorizontal: 14 }}>
                  {visiblePasswords['modal'] ? <EyeOff size={20} color="#6B7280"/> : <Eye size={20} color="#6B7280"/>}
                </TouchableOpacity>
              </View>
              <TextInput style={s.input} placeholderTextColor="#8E8E93" placeholder="Notes" value={form.note} onChangeText={t => setForm({...form, note: t})} />
              <TouchableOpacity style={[s.saveBtn, (!form.service || !form.password) && {opacity:0.85}]} onPress={handleSave}><Text style={[s.saveBtnText, { color: '#FFFFFF' }]}>Save Securely</Text></TouchableOpacity>
              <View style={{height: 16}} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={!!deleteItemId} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setDeleteItemId(null)}>
        <View style={s.alertOverlay}>
          <View style={s.alertBox}>
            <Text style={s.alertTitle}>Delete Credential</Text>
            <Text style={s.alertMessage}>Are you sure you want to permanently delete this credential?</Text>
            <View style={s.alertBtns}>
              <TouchableOpacity style={s.alertCancel} onPress={() => setDeleteItemId(null)}><Text style={s.alertCancelText}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity style={s.alertDelete} onPress={async () => { await deleteVaultCredential(userId, deleteItemId); setDeleteItemId(null); load(); }}><Text style={s.alertDeleteText}>Delete</Text></TouchableOpacity>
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
  user: { color: '#6B7280', fontSize: 13, marginTop: 4 },
  pwdWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F2F2F7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', marginTop: 8 },
  pwd: { color: '#111216', fontSize: 14, fontWeight: '700', marginRight: 10, letterSpacing: 2 },
  note: { color: '#6B7280', fontSize: 12, marginTop: 8, fontStyle: 'italic' },
  actions: { flexDirection: 'row', marginLeft: 10 },
  actionBtn: { padding: 10, marginLeft: 5, backgroundColor: '#FEF2F2', borderRadius: 8 },
  fab: { position: 'absolute', bottom: 24, right: 24, backgroundColor: '#111216', width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 32, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }, modalTitle: { color: '#111216', fontSize: 20, fontWeight: '800' },
  input: { backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, color: '#111216', padding: 14, fontSize: 15, marginBottom: 12, outlineStyle: 'none' },
  pwdInputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, marginBottom: 12 },
  saveBtn: { padding: 16, borderRadius: 12, backgroundColor: '#111216', alignItems: 'center', marginTop: 10 }, saveBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  alertOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  alertBox: { backgroundColor: '#FFFFFF', width: '100%', maxWidth: 340, borderRadius: 20, padding: 24, borderWidth: 1, borderColor: '#E5E7EB' },
  alertTitle: { fontSize: 18, fontWeight: '800', color: '#111216', marginBottom: 10 }, alertMessage: { fontSize: 14, color: '#6B7280', marginBottom: 20, lineHeight: 20 },
  alertBtns: { flexDirection: 'row', gap: 12 }, alertCancel: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center' }, alertCancelText: { color: '#111216', fontWeight: '700' },
  alertDelete: { flex: 1, backgroundColor: '#DC2626', padding: 14, borderRadius: 12, alignItems: 'center' }, alertDeleteText: { color: '#FFFFFF', fontWeight: '800' }
});

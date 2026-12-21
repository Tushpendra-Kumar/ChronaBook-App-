import React, { useState, useEffect, useContext, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Modal, SafeAreaView, KeyboardAvoidingView, Platform, ScrollView, Alert, FlatList } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { AuthContext } from '../../../context/AuthContext';
import { getKhataContacts, addKhataContact, deleteKhataContact, getKhataBalance } from '../../../services/personalDataService';
import SecurityFooter from '../../../components/SecurityFooter';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import { useThemedStyles, useDarkColors } from '../../../utils/useThemedStyles';
import { BookOpen, Users, CheckCircle2, Trash2, Plus, X, UserPlus, ArrowUpRight, ArrowDownLeft, ChevronRight } from 'lucide-react-native';

export default function KhataScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const { user } = useContext(AuthContext);
  const activeUserId = user?.user_id || user?.id || user?.email || 'default_user';
  
  const [contacts, setContacts] = useState([]);
  const [deleteId, setDeleteId] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const keyboardHeight = useKeyboardHeight();

  const load = useCallback(async () => {
    try {
      const data = await getKhataContacts(activeUserId);
      setContacts(Array.isArray(data) ? data : []);
    } catch (e) {
      console.warn('[KhataScreen] load error:', e);
      setContacts([]);
    }
  }, [activeUserId]);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleAdd = async () => {
    const trimmed = (name || '').trim();
    if (!trimmed) {
      if (Platform.OS === 'web') window.alert('Please enter a contact name.');
      else Alert.alert('Contact Name Required', 'Please enter a person or business name.');
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      await addKhataContact(activeUserId, trimmed);
      setName('');
      setModalVisible(false);
      await load();
    } catch (e) {
      console.warn('[KhataScreen] handleAdd error:', e);
      if (Platform.OS === 'web') window.alert('Failed to save contact.');
      else Alert.alert('Error', 'Failed to save contact. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteKhataContact(activeUserId, deleteId);
      setDeleteId(null);
      await load();
    } catch (e) {
      console.warn('[KhataScreen] delete error:', e);
    }
  };

  const totalBalance = contacts.reduce((sum, c) => sum + getKhataBalance(c), 0);

  const renderContactCard = (item) => {
    const bal = getKhataBalance(item);
    const isPositive = bal >= 0;
    const isZero = bal === 0;
    const initial = (item.name && item.name.length > 0) ? item.name[0].toUpperCase() : '?';
    const entryCount = Array.isArray(item.entries) ? item.entries.length : 0;

    return (
      <TouchableOpacity 
        key={item.id}
        style={s.card} 
        onPress={() => navigation.navigate('KhataContact', { contactId: item.id, userId: activeUserId })} 
        activeOpacity={0.78}
      >
        <View style={s.contactAvatar}>
          <Text style={s.contactInitial}>{initial}</Text>
        </View>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={s.contactName} numberOfLines={1}>{item.name}</Text>
          <Text style={s.entryCount}>{entryCount} {entryCount === 1 ? 'transaction' : 'transactions'}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', marginRight: 10 }}>
          <Text style={[s.balance, { color: isZero ? C.textSecondary : isPositive ? C.success : C.error }]}>
            {isZero ? '' : (isPositive ? '+' : '-')}₹{Math.abs(bal).toLocaleString('en-IN')}
          </Text>
          <Text style={s.balanceLabel}>{isZero ? 'Settled' : (isPositive ? 'will receive' : 'will give')}</Text>
        </View>
        <TouchableOpacity 
          onPress={() => setDeleteId(item.id)} 
          style={s.deleteBtn}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Trash2 size={18} color="rgba(239, 68, 68, 0.75)" />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={s.safe}>
      <ParticleBackground />
      
      {/* Sleek Action Bar */}
      <View style={s.actionBar}>
        <View style={{ flex: 1 }}>
          <Text style={s.actionTitle}>Khata Ledger</Text>
          <Text style={s.actionSub}>Personal & Business accounts</Text>
        </View>
        <TouchableOpacity 
          style={[s.addBtn, dc.isDark && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }]} 
          onPress={() => setModalVisible(true)}
          activeOpacity={0.82}
        >
          <UserPlus size={15} color={dc.isDark ? '#111216' : '#FFFFFF'} strokeWidth={2.4} style={{ marginRight: 6 }} />
          <Text style={[s.addBtnText, dc.isDark && { color: '#111216' }]}>Add Person</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Total Net Balance Hero Card */}
        <View style={s.totalCard}>
          <Text style={s.totalLabel}>NET BALANCE</Text>
          <Text style={[s.totalAmount, { color: totalBalance === 0 ? '#FFFFFF' : totalBalance > 0 ? '#4ADE80' : '#F87171' }]}>
            {totalBalance === 0 ? '' : (totalBalance > 0 ? '+' : '-')}₹{Math.abs(totalBalance).toLocaleString('en-IN')}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
            {totalBalance === 0 ? (
              <CheckCircle2 size={16} color="#9CA3AF" style={{ marginRight: 6 }} />
            ) : totalBalance > 0 ? (
              <ArrowDownLeft size={16} color="#4ADE80" style={{ marginRight: 6 }} />
            ) : (
              <ArrowUpRight size={16} color="#F87171" style={{ marginRight: 6 }} />
            )}
            <Text style={s.totalSub}>
              {totalBalance === 0 ? 'All accounts fully settled' : totalBalance > 0 ? 'Overall you will receive' : 'Overall you will give'}
            </Text>
          </View>
        </View>

        {/* Contacts Section */}
        <View style={{ paddingHorizontal: 16, marginTop: 6 }}>
          <View style={s.sectionHeaderRow}>
            <Text style={s.sectionTitle}>CONTACTS</Text>
            <View style={s.badgePill}>
              <Text style={s.badgePillText}>{contacts.length}</Text>
            </View>
          </View>

          {contacts.length === 0 ? (
            <View style={s.emptyContainer}>
              <View style={s.emptyIconCircle}>
                <Users size={36} color={C.gold} />
              </View>
              <Text style={s.emptyText}>No contacts added yet</Text>
              <Text style={s.emptySub}>Tap "+ Add Person" above to create your first ledger entry.</Text>
            </View>
          ) : (
            contacts.map(renderContactCard)
          )}
        </View>

        <SecurityFooter style={{ marginTop: 36 }} />
      </ScrollView>

      {/* Add Contact Modal - Non-freezing, Clean Overlay */}
      <Modal 
        visible={modalVisible} 
        animationType="fade" 
        transparent 
        statusBarTranslucent
        onRequestClose={() => { if (!saving) setModalVisible(false); }}
      >
        <KeyboardAvoidingView 
          style={[s.modalOverlay, Platform.OS === 'android' && keyboardHeight > 0 && { paddingBottom: keyboardHeight }]} 
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <TouchableOpacity 
            style={StyleSheet.absoluteFill} 
            activeOpacity={1} 
            onPress={() => { if (!saving) setModalVisible(false); }} 
          />
          <View style={s.modalContent}>
            <View style={s.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={s.modalIconWrap}>
                  <UserPlus size={18} color={dc.icon('#111216')} />
                </View>
                <Text style={s.modalTitle}>Add Contact</Text>
              </View>
              <TouchableOpacity 
                onPress={() => { if (!saving) setModalVisible(false); }}
                style={{ padding: 6 }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={20} color={C.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={s.label}>PERSON OR BUSINESS NAME *</Text>
            <TextInput 
              style={s.input} 
              placeholderTextColor={C.textMuted} 
              value={name} 
              onChangeText={setName} 
              placeholder="e.g. Rahul Sharma" 
              editable={!saving}
            />

            <TouchableOpacity 
              style={[s.saveBtn, dc.isDark && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }, saving && { opacity: 0.7 }]} 
              onPress={handleAdd}
              disabled={saving}
              activeOpacity={0.82}
            >
              <Text style={[s.saveBtnText, dc.isDark && { color: '#111216' }]}>{saving ? 'Saving Contact...' : 'Save Contact'}</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal 
        visible={!!deleteId} 
        animationType="fade" 
        transparent
        onRequestClose={() => setDeleteId(null)}
      >
        <View style={s.alertOverlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setDeleteId(null)} />
          <View style={s.alertBox}>
            <Text style={s.alertTitle}>Delete Contact</Text>
            <Text style={s.alertMessage}>Are you sure you want to permanently delete this contact and all their ledger entries?</Text>
            <View style={s.alertBtns}>
              <TouchableOpacity style={s.alertCancel} onPress={() => setDeleteId(null)} activeOpacity={0.8}>
                <Text style={s.alertCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.alertDelete} onPress={confirmDelete} activeOpacity={0.8}>
                <Text style={s.alertDeleteText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F5F7' },
  actionBar: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    paddingHorizontal: 20, 
    paddingVertical: 14, 
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1, 
    borderBottomColor: 'rgba(0, 0, 0, 0.06)' 
  },
  actionTitle: { color: '#111216', fontSize: 18, fontWeight: '800', letterSpacing: -0.2 },
  actionSub: { color: '#6E6E73', fontSize: 12, marginTop: 2 },
  addBtn: { 
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111216', 
    paddingHorizontal: 16, 
    paddingVertical: 9, 
    borderRadius: 20, 
  },
  addBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  scrollContent: { paddingBottom: 100 },
  totalCard: { 
    margin: 16, 
    padding: 22, 
    borderRadius: 20, 
    backgroundColor: '#111216', 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 5,
    alignItems: 'center' 
  },
  totalLabel: { color: '#9CA3AF', fontSize: 11, letterSpacing: 1.8, fontWeight: '800', textTransform: 'uppercase', marginBottom: 8 },
  totalAmount: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  totalSub: { color: '#D1D5DB', fontSize: 13, fontWeight: '500' },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, paddingHorizontal: 4 },
  sectionTitle: { color: '#6E6E73', fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1.8 },
  badgePill: { backgroundColor: '#E5E7EB', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  badgePillText: { color: '#111216', fontSize: 11, fontWeight: '700' },
  card: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#FFFFFF', 
    padding: 14, 
    borderRadius: 16, 
    marginBottom: 10, 
    borderWidth: 1, 
    borderColor: 'rgba(0, 0, 0, 0.06)',
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, 
    shadowRadius: 8, 
    elevation: 2,
  },
  contactAvatar: { 
    width: 44, 
    height: 44, 
    borderRadius: 13, 
    backgroundColor: '#111216', 
    alignItems: 'center', 
    justifyContent: 'center' 
  },
  contactInitial: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  contactName: { color: '#111216', fontSize: 16, fontWeight: '700' },
  entryCount: { color: '#6E6E73', fontSize: 12, marginTop: 2 },
  balance: { fontSize: 15, fontWeight: '800' },
  balanceLabel: { color: '#6E6E73', fontSize: 11, marginTop: 2 },
  deleteBtn: { padding: 8, marginLeft: 2 },
  emptyContainer: { 
    alignItems: 'center', 
    justifyContent: 'center', 
    paddingVertical: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.06)',
    marginTop: 8,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyText: { color: '#111216', fontSize: 17, fontWeight: '700', marginBottom: 6 },
  emptySub: { color: '#6E6E73', fontSize: 13, textAlign: 'center', paddingHorizontal: 32, lineHeight: 18 },
  modalOverlay: { 
    flex: 1, 
    backgroundColor: 'rgba(0,0,0,0.45)', 
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalContent: { 
    backgroundColor: '#FFFFFF', 
    padding: 24, 
    borderRadius: 22, 
    borderWidth: 1, 
    borderColor: 'rgba(0, 0, 0, 0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 8,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalIconWrap: { width: 32, height: 32, borderRadius: 9, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  modalTitle: { color: '#111216', fontSize: 19, fontWeight: '800' },
  label: { color: '#4B5563', marginBottom: 8, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  input: { 
    backgroundColor: '#F2F2F7', 
    borderWidth: 1, 
    borderColor: 'rgba(0, 0, 0, 0.08)', 
    borderRadius: 14, 
    color: '#111216', 
    paddingHorizontal: 16, 
    paddingVertical: 14,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 22, 
    outlineStyle: 'none' 
  },
  saveBtn: { 
    backgroundColor: '#111216', 
    paddingVertical: 15, 
    borderRadius: 14, 
    alignItems: 'center', 
  },
  saveBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  alertOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  alertBox: { 
    backgroundColor: '#FFFFFF', 
    width: '100%', 
    borderRadius: 22, 
    padding: 24, 
    borderWidth: 1, 
    borderColor: 'rgba(0, 0, 0, 0.08)' 
  },
  alertTitle: { fontSize: 19, fontWeight: '800', color: '#111216', marginBottom: 10 },
  alertMessage: { fontSize: 14, color: '#4B5563', marginBottom: 22, lineHeight: 22 },
  alertBtns: { flexDirection: 'row', gap: 12 },
  alertCancel: { flex: 1, paddingVertical: 13, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(0, 0, 0, 0.12)', alignItems: 'center', backgroundColor: '#F2F2F7' },
  alertCancelText: { color: '#111216', fontWeight: '700' },
  alertDelete: { flex: 1, backgroundColor: '#DC2626', paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
  alertDeleteText: { color: '#FFFFFF', fontWeight: '700' }
});

import React, { useState, useEffect, useContext } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, Modal, SafeAreaView, Platform, ScrollView, Alert
} from 'react-native';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import { AuthContext } from '../../../context/AuthContext';
import KhataLinker, { handleKhataIntegration } from '../../../components/KhataLinker';
import { isValidDate, toStorageDate, toDisplayDate, formatDateInput } from '../../../utils/dateFormatter';
import { getBills, addBill, updateBill, deleteBill } from '../../../services/personalDataService';
import SecurityFooter from '../../../components/SecurityFooter';
import ParticleBackground from '../../../components/ParticleBackground';
import { C } from '../../../constants/theme';
import { FileText, Plus, ChevronLeft, Trash2, Edit3, Zap, Droplet, Wifi, Home, Smartphone, MonitorPlay, ShieldPlus, MoreHorizontal, CheckCircle2, Clock } from 'lucide-react-native';

const CATEGORIES = ['Electricity', 'Water', 'Internet', 'Rent', 'Mobile', 'Subscription', 'Insurance', 'Other'];

export default function BillsPaymentsScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const { user } = useContext(AuthContext);
  const userId = user?.user_id || user?.id;
  const keyboardHeight = useKeyboardHeight();
  
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  // Form State
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Electricity');
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState('Unpaid');
  const [paymentDate, setPaymentDate] = useState('');
  const [khataData, setKhataData] = useState(null);
  const [notes, setNotes] = useState('');
  
  // Delete Modal State
  const [deleteId, setDeleteId] = useState(null);

  useEffect(() => { load(); }, []);
  const load = async () => {
    setLoading(true);
    setBills(await getBills(userId) || []);
    setLoading(false);
  };

  const getTodayStr = () => new Date().toISOString().split('T')[0];

  const getComputedStatus = (bill) => {
    if (bill.status === 'Paid') return 'Paid';
    if (bill.dueDate && bill.dueDate < getTodayStr()) return 'Overdue';
    return 'Unpaid';
  };

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setAmount('');
    setCategory('Electricity');
    setDueDate(toDisplayDate(getTodayStr()));
    setStatus('Unpaid');
    setPaymentDate('');
    setKhataData(null);
    setNotes('');
    setModalVisible(true);
  };

  const openEditModal = (b) => {
    setEditingId(b.id);
    setName(b.name || '');
    setAmount(b.amount ? String(b.amount) : '');
    setCategory(b.category || 'Electricity');
    setDueDate(toDisplayDate(b.dueDate));
    setStatus(b.status || 'Unpaid');
    setPaymentDate(toDisplayDate(b.paymentDate));
    setNotes(b.notes || '');
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!name.trim()) return alertMsg('Bill name is required.');
    
    const amt = parseFloat(amount);
    if (!amount || isNaN(amt) || amt < 0) return alertMsg('Please enter a valid amount.');
    if (!dueDate) return alertMsg('Due Date is required.');
    if (!isValidDate(dueDate)) return alertMsg('Please enter a valid Due Date (DD/MM/YYYY).');
    if (status === 'Paid' && paymentDate && !isValidDate(paymentDate)) return alertMsg('Please enter a valid Payment Date (DD/MM/YYYY).');

    const payload = { 
      name: name.trim(), 
      amount: amt, 
      category, 
      dueDate: toStorageDate(dueDate), 
      status, 
      paymentDate: status === 'Paid' ? (toStorageDate(paymentDate) || getTodayStr()) : '',
      notes: notes.trim() 
    };
    
    try {
      if (editingId) {
        await updateBill(userId, editingId, payload);
      } else {
        const saved = await addBill(userId, payload);
        if (khataData?.enabled && saved?.id) {
          try {
            await handleKhataIntegration(userId, khataData, amt, name.trim(), saved.id, 'Bills & Payments');
          } catch (e) { console.warn('[Bills] Khata link error:', e); }
        }
      }
      setModalVisible(false);
      await load();
    } catch (e) {
      alertMsg('Could not save bill: ' + (e?.message || 'Unknown error'));
    }
  };

  const markAsPaid = async (bill) => {
    await updateBill(userId, bill.id, { status: 'Paid', paymentDate: getTodayStr() });
    load();
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    await deleteBill(userId, deleteId);
    setDeleteId(null);
    load();
  };
  
  const alertMsg = (msg) => {
    if (Platform.OS === 'web') window.alert(msg);
    else Alert.alert('Validation', msg);
  };

  const getIcon = (cat) => {
    const size = 20;
    switch(cat) {
      case 'Electricity': return <Zap size={size} color="#111216" />;
      case 'Water': return <Droplet size={size} color="#0284C7" />;
      case 'Internet': return <Wifi size={size} color="#16A34A" />;
      case 'Rent': return <Home size={size} color="#DC2626" />;
      case 'Mobile': return <Smartphone size={size} color="#7C3AED" />;
      case 'Subscription': return <MonitorPlay size={size} color="#EA580C" />;
      case 'Insurance': return <ShieldPlus size={size} color="#4B5563" />;
      default: return <MoreHorizontal size={size} color="#6B7280" />;
    }
  };

  // Process Bills for rendering
  const processedBills = bills.map(b => ({ ...b, computedStatus: getComputedStatus(b) }));
  
  const totalUnpaid = processedBills
    .filter(b => b.computedStatus !== 'Paid')
    .reduce((sum, b) => sum + (b.amount || 0), 0);

  const filteredBills = processedBills.filter(b => {
    if (filter === 'All') return true;
    return b.computedStatus === filter;
  }).sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || '')));

  const renderItem = ({ item }) => {
    const isPaid = item.computedStatus === 'Paid';
    const isOverdue = item.computedStatus === 'Overdue';
    
    return (
      <View style={[s.card, isPaid && s.cardPaid, isOverdue && s.cardOverdue]}>
        <View style={s.cardHeader}>
          <View style={[s.iconBox, isPaid && {backgroundColor:'#F3F4F6'}]}>{getIcon(item.category)}</View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[s.cardTitle, isPaid && s.textMuted]}>{item.name}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 2, alignItems: 'center' }}>
              <Clock size={10} color={isOverdue ? '#DC2626' : '#6B7280'} />
              <Text style={{ fontSize: 12, color: isOverdue ? '#DC2626' : '#6B7280', fontWeight: isOverdue ? '700' : '500' }}>
                Due: {toDisplayDate(item.dueDate)}
              </Text>
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[s.amount, isPaid && s.textMuted]}>{'₹'}{(Number(item.amount) || 0).toLocaleString('en-IN')}</Text>
            <Text style={[s.statusBadge, 
              isPaid ? { color: '#16A34A' } : isOverdue ? { color: '#DC2626' } : { color: '#111216' }
            ]}>{item.computedStatus}</Text>
          </View>
        </View>
        
        {item.paymentDate && isPaid ? (
          <Text style={s.paidOnText}>Paid on: {toDisplayDate(item.paymentDate)}</Text>
        ) : null}
        
        {item.notes ? (
          <Text style={s.notesText} numberOfLines={2}>{item.notes}</Text>
        ) : null}
        
        <View style={s.cardActions}>
          {!isPaid && (
            <TouchableOpacity onPress={() => markAsPaid(item)} style={[s.actionBtn, { borderColor: '#BBF7D0', backgroundColor: '#F0FDF4', flex: 1.5 }]}>
              <CheckCircle2 size={14} color="#16A34A" />
              <Text style={[s.actionText, { color: '#16A34A' }]}>Mark Paid</Text>
            </TouchableOpacity>
          )}
          
          <TouchableOpacity onPress={() => openEditModal(item)} style={s.actionBtn}>
            <Edit3 size={14} color="#111216" />
            <Text style={s.actionText}>Edit</Text>
          </TouchableOpacity>
          
          <TouchableOpacity onPress={() => setDeleteId(item.id)} style={[s.actionBtn, { borderColor: '#FECACA', backgroundColor: '#FEF2F2' }]}>
            <Trash2 size={14} color="#DC2626" />
            <Text style={[s.actionText, { color: '#DC2626' }]}>Delete</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={s.safe}>
      <ParticleBackground />
      <View style={s.topActionRow}>
        <TouchableOpacity style={s.addBtnTop} onPress={openAddModal} activeOpacity={0.85}>
          <Text style={s.addBtnTextTop}>+ Add Bill</Text>
        </TouchableOpacity>
      </View>

      <View style={s.totalCard}>
        <Text style={s.totalLabel}>Total Unpaid Bills</Text>
        <Text style={s.totalAmount}>{'₹'}{totalUnpaid.toLocaleString('en-IN')}</Text>
      </View>

      <View style={s.filters}>
        {['All', 'Unpaid', 'Paid', 'Overdue'].map(f => (
          <TouchableOpacity key={f} style={[s.filterTab, filter === f && s.filterActive]} onPress={() => setFilter(f)}>
            <Text style={[s.filterText, filter === f && { color: '#FFFFFF' }]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filteredBills}
        keyExtractor={(item, idx) => String(item?.id || idx)}
        contentContainerStyle={s.list}
        renderItem={renderItem}
        ListEmptyComponent={
          !loading ? (
            <View style={s.empty}>
              <FileText size={48} color={C.textMuted} />
              <Text style={s.emptyText}>No {filter.toLowerCase()} bills</Text>
              <Text style={s.emptySub}>{filter === 'All' ? 'Tap "+ Add" to create your first bill.' : 'No bills found for this category.'}</Text>
            </View>
          ) : null
        }
        ListFooterComponent={<SecurityFooter style={{ marginTop: 24 }} />}
      />

      

      {/* Add / Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent statusBarTranslucent onRequestClose={() => setModalVisible(false)}>
        <View style={[s.overlay, { paddingBottom: keyboardHeight }]}>
          <View style={s.modal}>
            <View style={s.modalDrag} />
            <Text style={s.modalTitle}>{editingId ? 'Edit Bill' : 'Add Bill'}</Text>
            
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={s.label}>BILL / PAYMENT NAME *</Text>
              <TextInput style={s.input} value={name} onChangeText={setName} placeholder="e.g. Electricity Bill" placeholderTextColor="#8E8E93" />
              
              <Text style={s.label}>AMOUNT ({'₹'}) *</Text>
              <TextInput style={s.input} value={amount} onChangeText={setAmount} placeholder="e.g. 1250" keyboardType="numeric" placeholderTextColor="#8E8E93" />
              
              <Text style={s.label}>CATEGORY</Text>
              <View style={s.gridRow}>
                {CATEGORIES.map(c => (
                  <TouchableOpacity key={c} style={[s.gridBtn, category === c && s.gridBtnActive]} onPress={() => setCategory(c)}>
                    <Text style={[s.gridBtnText, category === c && s.gridBtnTextActive]}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>DUE DATE *</Text>
                  <TextInput style={s.input} value={dueDate} onChangeText={(t) => setDueDate(formatDateInput(t))} placeholder="DD/MM/YYYY" placeholderTextColor="#8E8E93" keyboardType="numeric" maxLength={10} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>STATUS</Text>
                  <View style={[s.gridRow, { marginTop: 0 }]}>
                    {['Unpaid', 'Paid'].map(st => (
                      <TouchableOpacity key={st} style={[s.gridBtn, { flex: 1, paddingHorizontal: 0, alignItems: 'center' }, status === st && s.gridBtnActive]} onPress={() => setStatus(st)}>
                        <Text style={[s.gridBtnText, status === st && s.gridBtnTextActive]}>{st}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
              
              {!editingId && <KhataLinker userId={userId} onChange={setKhataData} />}
              {status === 'Paid' && (
                <View>
                  <Text style={s.label}>PAYMENT DATE (OPTIONAL)</Text>
                  <TextInput style={s.input} value={paymentDate} onChangeText={(t) => setPaymentDate(formatDateInput(t))} placeholder="DD/MM/YYYY" placeholderTextColor="#8E8E93" keyboardType="numeric" maxLength={10} />
                </View>
              )}

              <Text style={s.label}>NOTES (OPTIONAL)</Text>
              <TextInput style={[s.input, { height: 70, textAlignVertical: 'top' }]} value={notes} onChangeText={setNotes} placeholder="Any specific details..." placeholderTextColor="#8E8E93" multiline />
              
              <View style={s.modalBtns}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => setModalVisible(false)}><Text style={s.cancelText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={s.saveBtn} onPress={handleSave}><Text style={s.saveText}>Save Bill</Text></TouchableOpacity>
              </View>
              <View style={{ height: 20 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal visible={!!deleteId} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setDeleteId(null)}>
        <View style={s.alertOverlay}>
          <View style={s.alertBox}>
            <Text style={s.alertTitle}>Delete this bill?</Text>
            <Text style={s.alertMessage}>Are you sure you want to permanently delete this bill?</Text>
            <View style={s.alertBtns}>
              <TouchableOpacity style={s.alertCancel} onPress={() => setDeleteId(null)}>
                <Text style={s.alertCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.alertDelete} onPress={confirmDelete}>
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
  topActionRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  addBtnTop: { backgroundColor: '#111216', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20 },
  addBtnTextTop: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  
  totalCard: { margin: 16, marginTop: 8, marginBottom: 0, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  totalLabel: { fontSize: 12, color: '#6B7280', fontWeight: '700', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 },
  totalAmount: { fontSize: 36, fontWeight: '800', color: '#111216', letterSpacing: -1 },
  
  filters: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  filterTab: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB' },
  filterActive: { backgroundColor: '#111216', borderColor: '#111216' },
  filterText: { fontSize: 13, color: '#6B7280', fontWeight: '600' },
  
  list: { padding: 16, paddingBottom: 100 },
  
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden' },
  cardPaid: { opacity: 0.7, borderColor: '#BBF7D0' },
  cardOverdue: { borderColor: '#FECACA' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  iconBox: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#F2F2F7', justifyContent: 'center', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#111216', marginBottom: 2 },
  amount: { fontSize: 18, fontWeight: '800', color: '#111216' },
  statusBadge: { fontSize: 11, fontWeight: '700', marginTop: 4, textTransform: 'uppercase', letterSpacing: 1 },
  textMuted: { color: '#9CA3AF', textDecorationLine: 'line-through' },
  
  paidOnText: { fontSize: 12, color: '#16A34A', paddingHorizontal: 16, paddingBottom: 8, fontWeight: '600' },
  notesText: { fontSize: 12, color: '#6B7280', paddingHorizontal: 16, paddingBottom: 12 },
  
  cardActions: { flexDirection: 'row', padding: 12, borderTopWidth: 1, borderTopColor: '#F2F2F7', backgroundColor: '#FAFAFA', gap: 8 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#FFFFFF', gap: 6 },
  actionText: { color: '#111216', fontSize: 13, fontWeight: '700' },
  
  empty: { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 18, fontWeight: '800', color: '#111216' },
  emptySub: { fontSize: 14, color: '#6B7280' },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 24, paddingBottom: 32, maxHeight: '90%' },
  modalDrag: { width: 40, height: 4, backgroundColor: '#D1D5DB', borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#111216', marginBottom: 8 },
  
  label: { fontSize: 11, fontWeight: '700', color: '#6B7280', letterSpacing: 1.2, marginBottom: 8, marginTop: 14 },
  input: { backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, padding: 14, fontSize: 15, color: '#111216', outlineStyle: 'none' },
  
  gridRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gridBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7' },
  gridBtnActive: { borderColor: '#111216', backgroundColor: '#111216' },
  gridBtnText: { color: '#6B7280', fontWeight: '600', fontSize: 13 },
  gridBtnTextActive: { color: '#FFFFFF', fontWeight: '700' },
  
  modalBtns: { flexDirection: 'row', gap: 12, marginTop: 28 },
  cancelBtn: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center' },
  cancelText: { color: '#111216', fontWeight: '700', fontSize: 15 },
  saveBtn: { flex: 1, backgroundColor: '#111216', padding: 14, borderRadius: 12, alignItems: 'center' },
  saveText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  
  alertOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  alertBox: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 24, width: '100%', maxWidth: 340, borderWidth: 1, borderColor: '#E5E7EB' },
  alertTitle: { color: '#111216', fontSize: 18, fontWeight: '800', marginBottom: 8 },
  alertMessage: { color: '#6B7280', fontSize: 14, marginBottom: 24, lineHeight: 20 },
  alertBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  alertCancel: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#F2F2F7', borderRadius: 8 },
  alertCancelText: { color: '#111216', fontWeight: '700', fontSize: 14 },
  alertDelete: { backgroundColor: '#DC2626', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
  alertDeleteText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 }
});

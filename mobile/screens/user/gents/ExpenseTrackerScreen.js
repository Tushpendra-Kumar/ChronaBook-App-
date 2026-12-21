import React, { useState, useEffect, useContext } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, Modal, SafeAreaView, Alert, ScrollView, Platform
} from 'react-native';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import { AuthContext } from '../../../context/AuthContext';
import KhataLinker, { handleKhataIntegration } from '../../../components/KhataLinker';
import { isValidDate, toStorageDate, toDisplayDate, formatDateInput } from '../../../utils/dateFormatter';
import { getExpenses, addExpense, deleteExpense } from '../../../services/personalDataService';
import SecurityFooter from '../../../components/SecurityFooter';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';
import { Utensils, Car, ShoppingBag, ReceiptText, Stethoscope, Tv, MoreHorizontal, Wallet, ChevronLeft } from 'lucide-react-native';

const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Bills', 'Medical', 'Entertainment', 'Other'];

const getCatIcon = (category, color) => {
  const size = 20;
  switch (category) {
    case 'Food': return <Utensils size={size} color={color} />;
    case 'Transport': return <Car size={size} color={color} />;
    case 'Shopping': return <ShoppingBag size={size} color={color} />;
    case 'Bills': return <ReceiptText size={size} color={color} />;
    case 'Medical': return <Stethoscope size={size} color={color} />;
    case 'Entertainment': return <Tv size={size} color={color} />;
    default: return <MoreHorizontal size={size} color={color} />;
  }
};

const CAT_COLORS = { Food: '#FF7043', Transport: '#42A5F5', Shopping: '#AB47BC', Bills: '#FFA726', Medical: '#EF5350', Entertainment: '#EC407A', Other: '#78909C' };

export default function ExpenseTrackerScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const { user } = useContext(AuthContext);
  const userId = user?.user_id || user?.id;
  const keyboardHeight = useKeyboardHeight();
  const [expenses, setExpenses] = useState([]);
  const [deleteId, setDeleteId] = useState(null);
  const [filter, setFilter] = useState('All');
  const [modalVisible, setModalVisible] = useState(false);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [description, setDescription] = useState('');
  // Initialize date in display format DD/MM/YYYY
  const todayDisplay = (() => {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  })();
  const [date, setDate] = useState(todayDisplay);

  useEffect(() => { load(); }, []);
  const load = async () => setExpenses(await getExpenses(userId) || []);

  const handleSave = async () => {
    const amt = parseFloat(amount);
    if (!amount || isNaN(amt) || amt <= 0) {
      if (Platform.OS === 'web') window.alert('Please enter a valid numeric amount greater than 0.');
      else Alert.alert('Error', 'Please enter a valid numeric amount greater than 0.');
      return;
    }
    if (!date || !isValidDate(date)) {
      if (Platform.OS === 'web') window.alert('Please enter a valid date in DD/MM/YYYY format.');
      else Alert.alert('Error', 'Please enter a valid date in DD/MM/YYYY format.');
      return;
    }

    await addExpense(userId, { amount: amt, category, description: description.trim(), date: toStorageDate(date) });
    setAmount(''); setDescription(''); setDate(todayDisplay); setModalVisible(false);
    load();
  };


  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteExpense(userId, deleteId); 
      load();
    } catch(e) {}
    setDeleteId(null);
  };

  const today = new Date().toISOString().split('T')[0];
  const thisMonth = today.slice(0, 7);
  const filtered = expenses.filter(e => {
    if (filter === 'Today') return e.date === today;
    if (filter === 'This Month') return e.date?.startsWith(thisMonth);
    return true;
  });

  const totalFiltered = filtered.reduce((s, e) => s + e.amount, 0);

  // Category breakdown
  const catBreakdown = CATEGORIES.map(c => ({
    cat: c, total: filtered.filter(e => e.category === c).reduce((s, e) => s + e.amount, 0)
  })).filter(c => c.total > 0).sort((a, b) => b.total - a.total);

  const renderItem = ({ item }) => (
    <View style={s.card}>
      <View style={[s.catIcon, { backgroundColor: CAT_COLORS[item.category] + '22' }]}>
        {getCatIcon(item.category, CAT_COLORS[item.category])}
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={s.catLabel}>{item.category}</Text>
        {item.description ? <Text style={s.desc}>{item.description}</Text> : null}
        <Text style={s.eDate}>{toDisplayDate(item.date)}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={s.eAmount}>-{'₹'}{item.amount.toLocaleString('en-IN')}</Text>
        <TouchableOpacity onPress={() => setDeleteId(item.id)}>
          <Text style={{ color: C.error, fontSize: 12, marginTop: 4, fontWeight: 'bold' }}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={s.safe}>
      <ParticleBackground />
      <View style={s.topActionRow}>
        <TouchableOpacity style={s.addBtn} onPress={() => setModalVisible(true)} activeOpacity={0.85}>
          <Text style={s.addBtnText}>+ Add Expense</Text>
        </TouchableOpacity>
      </View>

      {/* Total */}
      <View style={s.totalCard}>
        <Text style={s.totalLabel}>{filter === 'Today' ? 'TODAY' : filter === 'This Month' ? 'THIS MONTH' : 'TOTAL'} SPENT</Text>
        <Text style={s.totalAmount}>{'₹'}{totalFiltered.toLocaleString('en-IN')}</Text>
      </View>

      {/* Filter */}
      <View style={s.filters}>
        {['All', 'Today', 'This Month'].map(f => (
          <TouchableOpacity key={f} style={[s.filterTab, filter === f && s.filterActive]} onPress={() => setFilter(f)}>
            <Text style={[s.filterText, filter === f && { color: '#FFFFFF' }]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Category breakdown */}
      {catBreakdown.length > 0 && (
        <View style={s.breakdown}>
          {catBreakdown.map(c => (
            <View key={c.cat} style={s.breakdownRow}>
              {getCatIcon(c.cat, CAT_COLORS[c.cat])}
              <Text style={s.breakdownCat}>{c.cat}</Text>
              <Text style={s.breakdownAmt}>{'₹'}{c.total.toLocaleString('en-IN')}</Text>
            </View>
          ))}
        </View>
      )}

      <FlatList
        data={filtered} keyExtractor={i => i.id} renderItem={renderItem}
        contentContainerStyle={s.list}
        ListEmptyComponent={
          <View style={s.empty}>
            <Wallet size={48} color={C.textMuted} />
            <Text style={s.emptyText}>No expenses yet</Text>
          </View>
        }
        ListFooterComponent={<SecurityFooter style={{ marginTop: 24 }} />}
      />

      <Modal visible={modalVisible} animationType="slide" transparent statusBarTranslucent onRequestClose={() => setModalVisible(false)}>
        <View style={[s.overlay, { paddingBottom: keyboardHeight }]}>
          <View style={s.modal}>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={s.modalTitle}>Add Expense</Text>
              
              <Text style={s.label}>AMOUNT ({'₹'})</Text>
              <TextInput style={s.input} value={amount} onChangeText={setAmount}
                placeholder="e.g. 250" placeholderTextColor="#8E8E93" keyboardType="numeric" />
                
              <Text style={s.label}>CATEGORY</Text>
              <View style={s.catGrid}>
                {CATEGORIES.map(c => (
                  <TouchableOpacity key={c} style={[s.catBtn, category === c && { borderColor: '#111216', backgroundColor: '#111216' }]}
                    onPress={() => setCategory(c)}>
                    {getCatIcon(c, category === c ? '#FFFFFF' : '#6B7280')}
                    <Text style={[s.catBtnText, category === c && { color: '#FFFFFF' }]}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              
              <Text style={s.label}>DESCRIPTION (OPTIONAL)</Text>
              <TextInput style={s.input} value={description} onChangeText={setDescription}
                placeholder="What was this for?" placeholderTextColor="#8E8E93" />
                
              <Text style={s.label}>DATE</Text>
              <TextInput style={s.input} value={date} onChangeText={(t) => setDate(formatDateInput(t))} placeholder="DD/MM/YYYY" placeholderTextColor="#8E8E93" keyboardType="numeric" maxLength={10} />
              
              <View style={s.modalBtns}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => setModalVisible(false)}><Text style={s.cancelText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={s.saveBtn} onPress={handleSave}><Text style={s.saveText}>Save</Text></TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal visible={!!deleteId} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setDeleteId(null)}>
        <View style={s.alertOverlay}>
          <View style={s.alertBox}>
            <Text style={s.alertTitle}>Delete Expense?</Text>
            <Text style={s.alertMessage}>This expense will be permanently deleted.</Text>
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
  addBtn: { backgroundColor: '#111216', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20 },
  addBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  totalCard: { margin: 16, marginTop: 8, marginBottom: 0, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  totalLabel: { fontSize: 10, color: '#6B7280', fontWeight: '700', letterSpacing: 2, marginBottom: 6 },
  totalAmount: { fontSize: 36, fontWeight: '800', color: '#DC2626', letterSpacing: -1 },
  filters: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  filterTab: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB' },
  filterActive: { backgroundColor: '#111216', borderColor: '#111216' },
  filterText: { fontSize: 12, color: '#6B7280', fontWeight: '600' },
  breakdown: { marginHorizontal: 16, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: '#E5E7EB' },
  breakdownRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5 },
  breakdownCat: { flex: 1, fontSize: 13, color: '#4B5563', fontWeight: '500' },
  breakdownAmt: { fontSize: 13, color: '#111216', fontWeight: '700' },
  list: { padding: 16, paddingBottom: 32 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: '#E5E7EB' },
  catIcon: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  catLabel: { fontSize: 14, fontWeight: '700', color: '#111216' },
  desc: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  eDate: { fontSize: 11, color: '#9CA3AF', marginTop: 3 },
  eAmount: { fontSize: 16, fontWeight: '800', color: '#DC2626' },
  empty: { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 16, fontWeight: '700', color: '#111216' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 32, maxHeight: '90%' },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#111216', marginBottom: 8 },
  label: { fontSize: 10, fontWeight: '700', color: '#6B7280', letterSpacing: 1.2, marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, padding: 14, fontSize: 14, color: '#111216', outlineStyle: 'none' },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7', flexDirection: 'row', alignItems: 'center', gap: 6 },
  catBtnText: { fontSize: 12, fontWeight: '600', color: '#6B7280' },
  modalBtns: { flexDirection: 'row', gap: 12, marginTop: 20 },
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

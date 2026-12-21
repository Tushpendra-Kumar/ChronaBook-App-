import React, { useState, useEffect, useContext } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, Modal, SafeAreaView, Platform, ScrollView, Alert
} from 'react-native';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import { AuthContext } from '../../../context/AuthContext';
import { isValidDate, toStorageDate, toDisplayDate, formatDateInput } from '../../../utils/dateFormatter';
import { getGoals, addGoal, updateGoal, deleteGoal } from '../../../services/personalDataService';
import SecurityFooter from '../../../components/SecurityFooter';
import ParticleBackground from '../../../components/ParticleBackground';
import { C } from '../../../constants/theme';
import { Target, Plus, ChevronLeft, Trash2, Edit3, PlusCircle, CheckCircle2 } from 'lucide-react-native';

export default function GoalsSavingsScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const { user } = useContext(AuthContext);
  const userId = user?.user_id || user?.id;
  const keyboardHeight = useKeyboardHeight();
  
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All'); // All, In Progress, Completed
  
  // Modals
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [addFundsVisible, setAddFundsVisible] = useState(false);
  const [activeGoal, setActiveGoal] = useState(null);
  const [fundsToAdd, setFundsToAdd] = useState('');
  
  // Form State
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [savedAmount, setSavedAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [description, setDescription] = useState('');
  
  // Delete State
  const [deleteId, setDeleteId] = useState(null);

  useEffect(() => { load(); }, []);
  
  const load = async () => {
    setLoading(true);
    setGoals(await getGoals(userId) || []);
    setLoading(false);
  };

  const alertMsg = (msg) => {
    if (Platform.OS === 'web') window.alert(msg);
    else Alert.alert('Validation', msg);
  };

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setTargetAmount('');
    setSavedAmount('0');
    setTargetDate('');
    setDescription('');
    setModalVisible(true);
  };

  const openEditModal = (g) => {
    setEditingId(g.id);
    setName(g.name || '');
    setTargetAmount(g.targetAmount ? String(g.targetAmount) : '');
    setSavedAmount(g.savedAmount ? String(g.savedAmount) : '0');
    setTargetDate(toDisplayDate(g.targetDate));
    setDescription(g.description || '');
    setModalVisible(true);
  };

  const handleSaveGoal = async () => {
    if (!name.trim()) return alertMsg('Goal Name is required.');
    
    const tAmt = parseFloat(targetAmount);
    if (!targetAmount || isNaN(tAmt) || tAmt <= 0) return alertMsg('Target Amount must be greater than 0.');
    
    if (targetDate && !isValidDate(targetDate)) return alertMsg('Please enter a valid Target Date (DD/MM/YYYY).');
    let sAmt = parseFloat(savedAmount) || 0;
    if (sAmt < 0) return alertMsg('Saved Amount cannot be negative.');
    if (sAmt > tAmt) return alertMsg('Saved Amount cannot exceed Target Amount.');

    const payload = {
      name: name.trim(),
      targetAmount: tAmt,
      savedAmount: sAmt,
      targetDate: toStorageDate(targetDate),
      description: description.trim()
    };
    
    try {
      if (editingId) {
        await updateGoal(userId, editingId, payload);
      } else {
        await addGoal(userId, payload);
      }
      setModalVisible(false);
      await load();
    } catch (e) {
      alertMsg('Could not save goal: ' + (e?.message || 'Unknown error'));
    }
  };

  const openAddFunds = (g) => {
    setActiveGoal(g);
    setFundsToAdd('');
    setAddFundsVisible(true);
  };

  const handleAddFunds = async () => {
    if (!activeGoal) return;
    const addAmt = parseFloat(fundsToAdd);
    if (isNaN(addAmt) || addAmt <= 0) return alertMsg('Please enter a valid amount greater than 0.');
    
    const remaining = activeGoal.targetAmount - (activeGoal.savedAmount || 0);
    if (addAmt > remaining) return alertMsg(`You can only add up to ₹${remaining}.`);
    
    const newSaved = (activeGoal.savedAmount || 0) + addAmt;
    await updateGoal(userId, activeGoal.id, { savedAmount: newSaved });
    setAddFundsVisible(false);
    load();
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    await deleteGoal(userId, deleteId);
    setDeleteId(null);
    load();
  };

  const getComputedStatus = (g) => {
    const saved = g.savedAmount || 0;
    const target = g.targetAmount || 0;
    return saved >= target ? 'Completed' : 'In Progress';
  };

  const processedGoals = goals.map(g => ({
    ...g,
    computedStatus: getComputedStatus(g),
    saved: g.savedAmount || 0,
    target: g.targetAmount || 0,
    remaining: (g.targetAmount || 0) - (g.savedAmount || 0),
    percentage: Math.min(100, Math.max(0, ((g.savedAmount || 0) / (g.targetAmount || 1)) * 100))
  }));

  const totalSavedValue = processedGoals.reduce((sum, g) => sum + g.saved, 0);

  const filteredGoals = processedGoals.filter(g => {
    if (filter === 'All') return true;
    return g.computedStatus === filter;
  }).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

  const renderItem = ({ item }) => {
    const isCompleted = item.computedStatus === 'Completed';
    
    return (
      <View style={[s.card, isCompleted && s.cardCompleted]}>
        <View style={s.cardTop}>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle}>{item.name}</Text>
            {item.targetDate ? <Text style={s.dateText}>Target Date: {toDisplayDate(item.targetDate)}</Text> : null}
          </View>
          <View style={[s.statusBadge, isCompleted ? { backgroundColor: '#DCFCE7' } : { backgroundColor: '#F2F2F7' }]}>
            <Text style={[s.statusText, isCompleted ? { color: '#16A34A' } : { color: '#111216' }]}>{item.computedStatus}</Text>
          </View>
        </View>

        <View style={s.statsRow}>
          <Text style={s.savedText}>{'₹'}{item.saved.toLocaleString('en-IN')} <Text style={s.muted}>saved of</Text> {'₹'}{item.target.toLocaleString('en-IN')}</Text>
        </View>

        <View style={s.progressRow}>
          <View style={s.progressTrack}>
            <View style={[s.progressFill, { width: `${item.percentage}%`, backgroundColor: isCompleted ? '#16A34A' : '#111216' }]} />
          </View>
          <Text style={s.percentageText}>{Math.floor(item.percentage)}%</Text>
        </View>

        <View style={s.remainingRow}>
          <Text style={s.muted}>Remaining: <Text style={s.whiteText}>{'₹'}{item.remaining.toLocaleString('en-IN')}</Text></Text>
        </View>
        
        {item.description ? <Text style={s.notesText} numberOfLines={2}>{item.description}</Text> : null}

        <View style={s.cardActions}>
          {!isCompleted && (
            <TouchableOpacity onPress={() => openAddFunds(item)} style={[s.actionBtn, { borderColor: '#111216', backgroundColor: '#111216', flex: 1.5 }]}>
              <PlusCircle size={14} color="#FFFFFF" />
              <Text style={[s.actionText, { color: '#FFFFFF' }]}>Add Savings</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => openEditModal(item)} style={s.actionBtn}>
            <Edit3 size={14} color="#111216" />
            <Text style={[s.actionText, { color: '#111216' }]}>Edit</Text>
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
          <Text style={s.addBtnTextTop}>+ Add Goal</Text>
        </TouchableOpacity>
      </View>

      {/* Summary */}
      <View style={s.totalCard}>
        <Text style={s.totalLabel}>Total Saved</Text>
        <Text style={s.totalAmount}>{'₹'}{totalSavedValue.toLocaleString('en-IN')}</Text>
      </View>

      {/* Filters */}
      <View style={s.filters}>
        {['All', 'In Progress', 'Completed'].map(f => (
          <TouchableOpacity key={f} style={[s.filterTab, filter === f && s.filterActive]} onPress={() => setFilter(f)}>
            <Text style={[s.filterText, filter === f && { color: '#FFFFFF' }]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* List */}
      <FlatList
        data={filteredGoals}
        keyExtractor={(item, idx) => String(item?.id || idx)}
        contentContainerStyle={s.list}
        renderItem={renderItem}
        ListEmptyComponent={
          !loading ? (
            <View style={s.empty}>
              <Target size={48} color={C.textMuted} />
              <Text style={s.emptyText}>No goals yet</Text>
              <Text style={s.emptySub}>Start saving toward something important.</Text>
              <Text style={s.emptySub}>Tap "+ Add" to create your first savings goal.</Text>
            </View>
          ) : null
        }
        ListFooterComponent={<SecurityFooter style={{ marginTop: 24 }} />}
      />

      {/* Add / Edit Goal Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent statusBarTranslucent onRequestClose={() => setModalVisible(false)}>
        <View style={[s.overlay, { paddingBottom: keyboardHeight }]}>
          <View style={s.modal}>
            <View style={s.modalDrag} />
            <Text style={s.modalTitle}>{editingId ? 'Edit Goal' : 'Add Goal'}</Text>
            
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={s.label}>GOAL NAME *</Text>
              <TextInput style={s.input} value={name} onChangeText={setName} placeholder="e.g. Vacation, New Phone" placeholderTextColor="#8E8E93" />
              
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>TARGET AMOUNT ({'₹'}) *</Text>
                  <TextInput style={s.input} value={targetAmount} onChangeText={setTargetAmount} placeholder="e.g. 50000" keyboardType="numeric" placeholderTextColor="#8E8E93" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>INITIAL SAVED ({'₹'})</Text>
                  <TextInput style={s.input} value={savedAmount} onChangeText={setSavedAmount} placeholder="e.g. 0" keyboardType="numeric" placeholderTextColor="#8E8E93" />
                </View>
              </View>

              <Text style={s.label}>TARGET DATE (OPTIONAL)</Text>
              <TextInput style={s.input} value={targetDate} onChangeText={(t) => setTargetDate(formatDateInput(t))} placeholder="DD/MM/YYYY" placeholderTextColor="#8E8E93" keyboardType="numeric" maxLength={10} />

              <Text style={s.label}>DESCRIPTION (OPTIONAL)</Text>
              <TextInput style={[s.input, { height: 70, textAlignVertical: 'top' }]} value={description} onChangeText={setDescription} placeholder="Why is this important..." placeholderTextColor="#8E8E93" multiline />
              
              <View style={s.modalBtns}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => setModalVisible(false)}><Text style={s.cancelText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={s.saveBtn} onPress={handleSaveGoal}><Text style={s.saveText}>Save Goal</Text></TouchableOpacity>
              </View>
              <View style={{ height: 20 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add Funds Modal */}
      <Modal visible={addFundsVisible} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setAddFundsVisible(false)}>
        <View style={[s.alertOverlay, { paddingBottom: keyboardHeight }]}>
          <View style={s.alertBox}>
            <Text style={s.alertTitle}>Add Savings</Text>
            <Text style={s.alertMessage}>Adding to: <Text style={{ color: '#111216', fontWeight: '700' }}>{activeGoal?.name}</Text></Text>
            
            <TextInput 
              style={[s.input, { width: '100%', marginBottom: 24, fontSize: 18, textAlign: 'center' }]} 
              value={fundsToAdd} 
              onChangeText={setFundsToAdd} 
              placeholder="Amount to add (₹)" 
              keyboardType="numeric" 
              placeholderTextColor="#8E8E93" 
            />
            
            <View style={s.alertBtns}>
              <TouchableOpacity style={[s.alertCancel, { flex: 1, alignItems: 'center' }]} onPress={() => setAddFundsVisible(false)}>
                <Text style={s.alertCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.saveBtn, { flex: 1, padding: 12, marginTop: 0 }]} onPress={handleAddFunds}>
                <Text style={s.saveText}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal visible={!!deleteId} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setDeleteId(null)}>
        <View style={s.alertOverlay}>
          <View style={s.alertBox}>
            <Text style={s.alertTitle}>Delete Goal?</Text>
            <Text style={s.alertMessage}>Are you sure you want to permanently delete this goal?</Text>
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
  cardCompleted: { borderColor: '#BBF7D0' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', padding: 16, paddingBottom: 8 },
  cardTitle: { fontSize: 18, fontWeight: '800', color: '#111216', marginBottom: 4 },
  dateText: { fontSize: 12, color: '#6B7280' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  
  statsRow: { paddingHorizontal: 16, marginBottom: 12 },
  savedText: { fontSize: 18, fontWeight: '700', color: '#111216' },
  muted: { color: '#6B7280', fontSize: 13, fontWeight: '500' },
  whiteText: { color: '#111216', fontWeight: '700' },
  
  progressRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginBottom: 8, gap: 12 },
  progressTrack: { flex: 1, height: 8, backgroundColor: '#E5E7EB', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  percentageText: { fontSize: 12, fontWeight: '700', color: '#111216', width: 34, textAlign: 'right' },
  
  remainingRow: { paddingHorizontal: 16, paddingBottom: 12 },
  notesText: { fontSize: 12, color: '#4B5563', paddingHorizontal: 16, paddingBottom: 12 },
  
  cardActions: { flexDirection: 'row', padding: 12, borderTopWidth: 1, borderTopColor: '#F2F2F7', backgroundColor: '#FAFAFA', gap: 8 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#FFFFFF', gap: 6 },
  actionText: { fontSize: 13, fontWeight: '700' },
  
  empty: { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 18, fontWeight: '800', color: '#111216' },
  emptySub: { fontSize: 14, color: '#6B7280', textAlign: 'center' },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 24, paddingBottom: 32, maxHeight: '90%' },
  modalDrag: { width: 40, height: 4, backgroundColor: '#D1D5DB', borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#111216', marginBottom: 8 },
  
  label: { fontSize: 11, fontWeight: '700', color: '#6B7280', letterSpacing: 1.2, marginBottom: 8, marginTop: 14 },
  input: { backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, padding: 14, fontSize: 15, color: '#111216', outlineStyle: 'none' },
  
  modalBtns: { flexDirection: 'row', gap: 12, marginTop: 28 },
  cancelBtn: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center' },
  cancelText: { color: '#111216', fontWeight: '700', fontSize: 15 },
  saveBtn: { flex: 1, backgroundColor: '#111216', padding: 14, borderRadius: 12, alignItems: 'center' },
  saveText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  
  alertOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  alertBox: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 24, width: '100%', maxWidth: 340, borderWidth: 1, borderColor: '#E5E7EB' },
  alertTitle: { color: '#111216', fontSize: 18, fontWeight: '800', marginBottom: 8 },
  alertMessage: { color: '#6B7280', fontSize: 14, marginBottom: 20, lineHeight: 20 },
  alertBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  alertCancel: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#F2F2F7', borderRadius: 10 },
  alertCancelText: { color: '#111216', fontWeight: '700', fontSize: 14 },
  alertDelete: { backgroundColor: '#DC2626', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  alertDeleteText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 }
});

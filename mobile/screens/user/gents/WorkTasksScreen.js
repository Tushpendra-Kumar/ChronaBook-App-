import React, { useState, useEffect, useContext } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, Modal, SafeAreaView, ScrollView, Platform, Alert
} from 'react-native';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import { AuthContext } from '../../../context/AuthContext';
import { isValidDate, toStorageDate, toDisplayDate, formatDateInput, isValidTime, formatTimeInput } from '../../../utils/dateFormatter';
import { getWorkTasks, addWorkTask, updateWorkTask, deleteWorkTask } from '../../../services/personalDataService';
import SecurityFooter from '../../../components/SecurityFooter';
import ParticleBackground from '../../../components/ParticleBackground';
import { C } from '../../../constants/theme';
import { CheckSquare, Plus, ChevronLeft, Trash2, Clock, Calendar as CalIcon, Edit3, AlertCircle } from 'lucide-react-native';

export default function WorkTasksScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const { user } = useContext(AuthContext);
  const userId = user?.user_id || user?.id;
  const keyboardHeight = useKeyboardHeight();
  
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('All');
  
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const todayDisplay = (() => {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${dd}/${mm}/${d.getFullYear()}`;
  })();
  const [date, setDate] = useState(todayDisplay);
  const [time, setTime] = useState('');
  const [ampm, setAmpm] = useState('AM');
  const [priority, setPriority] = useState('Medium');
  const [status, setStatus] = useState('Pending');
  
  // Delete Modal State
  const [deleteId, setDeleteId] = useState(null);

  useEffect(() => { load(); }, []);
  const load = async () => setTasks(await getWorkTasks(userId) || []);

  const openAddModal = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setDate(toDisplayDate(new Date().toISOString().split('T')[0]));
    setTime('');
    setAmpm('AM');
    setPriority('Medium');
    setStatus('Pending');
    setModalVisible(true);
  };

  const openEditModal = (task) => {
    setEditingId(task.id);
    setTitle(task.title);
    setDescription(task.description || '');
    setDate(toDisplayDate(task.date));
    if (task.time) {
      const parts = task.time.split(' ');
      setTime(parts[0] || '');
      setAmpm(parts[1] || 'AM');
    } else {
      setTime('');
      setAmpm('AM');
    }
    setPriority(task.priority || 'Medium');
    setStatus(task.status || 'Pending');
    setModalVisible(true);
  };

  const handleSave = async () => {
    const alertMsg = (msg) => {
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Validation', msg);
    };
    if (!title.trim()) return alertMsg('Task Title is required.');

    
    if (date && !isValidDate(date)) return alertMsg('Please enter a valid date (DD/MM/YYYY).');
    const fullTime = time.trim() ? `${time.trim()} ${ampm}` : '';
    if (fullTime && !isValidTime(fullTime)) return alertMsg('Please enter a valid time (HH:MM).');

    const payload = { title: title.trim(), description: description.trim(), date: toStorageDate(date), time: fullTime, priority, status };
    
    if (editingId) {
      await updateWorkTask(userId, editingId, payload);
    } else {
      await addWorkTask(userId, payload);
    }
    
    setModalVisible(false);
    load();
  };

  const toggleStatus = async (task) => {
    const newStatus = task.status === 'Completed' ? 'Pending' : 'Completed';
    await updateWorkTask(userId, task.id, { status: newStatus });
    load();
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    await deleteWorkTask(userId, deleteId);
    setDeleteId(null);
    load();
  };

  const filteredTasks = tasks.filter(t => {
    if (filter === 'All') return true;
    return t.status === filter;
  }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const renderItem = ({ item }) => {
    const isCompleted = item.status === 'Completed';
    const pColor = item.priority === 'High' ? '#DC2626' : (item.priority === 'Medium' ? '#111216' : '#16A34A');
    
    return (
      <View style={[s.card, isCompleted && s.cardCompleted]}>
        <TouchableOpacity style={s.checkboxWrap} onPress={() => toggleStatus(item)}>
          <View style={[s.checkbox, isCompleted && s.checkboxChecked]}>
            {isCompleted && <CheckSquare size={16} color="#FFFFFF" />}
          </View>
        </TouchableOpacity>
        
        <View style={s.cardBody}>
          <Text style={[s.cardTitle, isCompleted && s.textCompleted]}>{item.title}</Text>
          {item.description ? <Text style={[s.cardDesc, isCompleted && s.textCompleted]}>{item.description}</Text> : null}
          
          <View style={s.metaRow}>
            {item.date ? <View style={s.metaItem}><CalIcon size={12} color={C.textMuted} /><Text style={s.metaText}>{toDisplayDate(item.date)}</Text></View> : null}
            {item.time ? <View style={s.metaItem}><Clock size={12} color={C.textMuted} /><Text style={s.metaText}>{item.time}</Text></View> : null}
            <View style={[s.priorityBadge, { backgroundColor: pColor + '22' }]}>
              <Text style={{ color: pColor, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' }}>{item.priority}</Text>
            </View>
          </View>
        </View>
        
        <View style={s.cardActions}>
          <TouchableOpacity onPress={() => openEditModal(item)} style={{ padding: 4 }}><Edit3 size={18} color={C.textSecondary} /></TouchableOpacity>
          <TouchableOpacity onPress={() => setDeleteId(item.id)} style={{ padding: 4 }}><Trash2 size={18} color={C.error} /></TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={s.safe}>
      <ParticleBackground />

      <View style={s.filters}>
        {['All', 'Pending', 'Completed'].map(f => (
          <TouchableOpacity key={f} style={[s.filterTab, filter === f && s.filterActive]} onPress={() => setFilter(f)}>
            <Text style={[s.filterText, filter === f && { color: '#FFFFFF' }]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filteredTasks}
        keyExtractor={item => item.id}
        contentContainerStyle={s.list}
        renderItem={renderItem}
        ListEmptyComponent={
          <View style={s.empty}>
            <CheckSquare size={48} color={C.textMuted} />
            <Text style={s.emptyText}>No work tasks yet</Text>
            <Text style={s.emptySub}>Tap "+ Add" to create your first work task.</Text>
          </View>
        }
        ListFooterComponent={<SecurityFooter style={{ marginTop: 24 }} />}
      />

      <TouchableOpacity style={s.fab} onPress={openAddModal} activeOpacity={0.85}>
        <Plus size={26} color="#FFFFFF" strokeWidth={2.5} />
      </TouchableOpacity>

      {/* Add / Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent statusBarTranslucent onRequestClose={() => setModalVisible(false)}>
        <View style={[s.overlay, { paddingBottom: keyboardHeight }]}>
          <View style={s.modal}>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={s.modalTitle}>{editingId ? 'Edit Work Task' : 'Add Work Task'}</Text>

              <Text style={s.label}>TASK TITLE *</Text>
              <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="e.g. Finish Q3 Report" placeholderTextColor="#8E8E93" />

              <Text style={s.label}>DESCRIPTION (OPTIONAL)</Text>
              <TextInput style={[s.input, { height: 80, textAlignVertical: 'top' }]} value={description} onChangeText={setDescription} placeholder="Task details..." placeholderTextColor="#8E8E93" multiline />

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>DATE</Text>
                  <TextInput style={s.input} value={date} onChangeText={(t) => setDate(formatDateInput(t))} placeholder="DD/MM/YYYY" placeholderTextColor="#8E8E93" keyboardType="numeric" maxLength={10} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>TIME (OPTIONAL)</Text>
                  <View style={{flexDirection: 'row', gap: 8}}>
                    <TextInput style={[s.input, {flex: 1}]} value={time} onChangeText={(t) => setTime(formatTimeInput(t))} placeholder="HH:MM" placeholderTextColor="#8E8E93" keyboardType="numeric" maxLength={5} />
                    <TouchableOpacity style={[s.input, {justifyContent:'center', paddingHorizontal: 12, backgroundColor: ampm==='AM'?'#111216':'#F5F5F7', borderColor: ampm==='AM'?'#111216':'#E5E7EB'}]} onPress={()=>setAmpm('AM')}><Text style={{color: ampm==='AM'?'#FFFFFF':'#6B7280', fontWeight:'700'}}>AM</Text></TouchableOpacity>
                    <TouchableOpacity style={[s.input, {justifyContent:'center', paddingHorizontal: 12, backgroundColor: ampm==='PM'?'#111216':'#F5F5F7', borderColor: ampm==='PM'?'#111216':'#E5E7EB'}]} onPress={()=>setAmpm('PM')}><Text style={{color: ampm==='PM'?'#FFFFFF':'#6B7280', fontWeight:'700'}}>PM</Text></TouchableOpacity>
                  </View>
                </View>
              </View>

              <Text style={s.label}>PRIORITY</Text>
              <View style={s.prioGrid}>
                {['Low', 'Medium', 'High'].map(p => (
                  <TouchableOpacity key={p} style={[s.prioBtn, priority === p && { borderColor: '#111216', backgroundColor: '#111216' }]} onPress={() => setPriority(p)}>
                    <Text style={[s.prioBtnText, priority === p && { color: '#FFFFFF' }]}>{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={s.modalBtns}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => setModalVisible(false)}><Text style={s.cancelText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={s.saveBtn} onPress={handleSave}><Text style={s.saveText}>Save Task</Text></TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal visible={!!deleteId} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setDeleteId(null)}>
        <View style={s.alertOverlay}>
          <View style={s.alertBox}>
            <Text style={s.alertTitle}>Delete Task?</Text>
            <Text style={s.alertMessage}>This work task will be permanently deleted.</Text>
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
  filters: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, gap: 8 },
  filterTab: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB' },
  filterActive: { backgroundColor: '#111216', borderColor: '#111216' },
  filterText: { fontSize: 13, color: '#6B7280', fontWeight: '600' },
  list: { padding: 16, paddingBottom: 100 },
  
  card: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  cardCompleted: { opacity: 0.6 },
  checkboxWrap: { marginRight: 16, paddingTop: 2 },
  checkbox: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: '#9CA3AF', justifyContent: 'center', alignItems: 'center' },
  checkboxChecked: { backgroundColor: '#111216', borderColor: '#111216' },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#111216', marginBottom: 4 },
  cardDesc: { fontSize: 13, color: '#6B7280', marginBottom: 8, lineHeight: 18 },
  textCompleted: { textDecorationLine: 'line-through', color: '#9CA3AF' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4, flexWrap: 'wrap' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: '#6B7280' },
  priorityBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  cardActions: { justifyContent: 'space-between', alignItems: 'flex-end', paddingLeft: 12 },

  fab: { position: 'absolute', bottom: 28, right: 24, width: 56, height: 56, borderRadius: 28, backgroundColor: '#111216', justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 6 },
  
  empty: { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 18, fontWeight: '800', color: '#111216' },
  emptySub: { fontSize: 14, color: '#6B7280' },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 32, maxHeight: '90%' },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#111216', marginBottom: 8 },
  label: { fontSize: 11, fontWeight: '700', color: '#6B7280', letterSpacing: 1.2, marginBottom: 8, marginTop: 14 },
  input: { backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, padding: 14, fontSize: 15, color: '#111216', outlineStyle: 'none' },
  
  prioGrid: { flexDirection: 'row', gap: 10 },
  prioBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7', alignItems: 'center' },
  prioBtnText: { color: '#6B7280', fontWeight: '700', fontSize: 13 },
  
  modalBtns: { flexDirection: 'row', gap: 12, marginTop: 24 },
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

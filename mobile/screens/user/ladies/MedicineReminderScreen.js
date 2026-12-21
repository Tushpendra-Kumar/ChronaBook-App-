import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, Modal, SafeAreaView, ScrollView, Platform } from 'react-native';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import { AuthContext } from '../../../context/AuthContext';
import { getMedicines, addMedicine, updateMedicine, deleteMedicine } from '../../../services/personalDataService';
import SecurityFooter from '../../../components/SecurityFooter';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';
import { Pill, Calendar, Stethoscope, Clock, Trash2, X, Plus } from 'lucide-react-native';

export default function MedicineReminderScreen({ navigation }) {
  const styles = useThemedStyles(baseStyles);
  const { user } = useContext(AuthContext);
  const userId = user?.user_id;
  const keyboardHeight = useKeyboardHeight();
  const [items, setItems] = useState([]);
  const [activeTab, setActiveTab] = useState('medicines'); 
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [deleteItemId, setDeleteItemId] = useState(null);

  // Form State
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [timing, setTiming] = useState('Morning');
  const [frequency, setFrequency] = useState('Daily');
  const [notes, setNotes] = useState('');
  
  // Appt state
  const [doctorName, setDoctorName] = useState('');
  const [hospital, setHospital] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [purpose, setPurpose] = useState('');

  const timings = ['Morning', 'Afternoon', 'Evening', 'Night', 'As needed'];
  const frequencies = ['Daily', 'Weekly', 'Monthly'];

  useEffect(() => {
    if (userId) loadItems();
  }, [userId]);

  const loadItems = async () => {
    try {
      const data = await getMedicines(userId);
      setItems(data || []);
    } catch (e) {
      setItems([]);
    }
  };

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setDosage('');
    setTiming('Morning');
    setFrequency('Daily');
    setNotes('');
    setDoctorName('');
    setHospital('');
    setDate('');
    setTime('');
    setPurpose('');
    setIsModalVisible(true);
  };

  const handleSave = async () => {
    const data = activeTab === 'medicines' 
      ? { type: 'medicine', name, dosage, timing, frequency, notes, active: true }
      : { type: 'appointment', doctorName, hospital, date, time, purpose };
      
    if (editingId) {
      await updateMedicine(userId, editingId, data);
    } else {
      await addMedicine(userId, data);
    }
    
    setIsModalVisible(false);
    loadItems();
  };

  const confirmDelete = async () => {
    if (!deleteItemId) return;
    await deleteMedicine(userId, deleteItemId);
    setDeleteItemId(null);
    loadItems();
  };

  const toggleActive = async (item) => {
    await updateMedicine(userId, item.id, { ...item, active: !item.active });
    loadItems();
  };

  const medicines = items.filter(i => i.type === 'medicine');
  const appointments = items.filter(i => i.type === 'appointment');

  const renderMedicineItem = ({ item }) => (
    <View style={[styles.card, !item.active && styles.cardInactive]}>
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleWrap}>
          <Pill size={20} color={item.active ? '#111216' : '#9CA3AF'} style={styles.cardIcon} />
          <Text style={[styles.cardTitle, !item.active && {color: '#9CA3AF'}]}>{item.name}</Text>
        </View>
        <TouchableOpacity onPress={() => toggleActive(item)}>
          <View style={[styles.toggleBtn, item.active ? styles.toggleActive : styles.toggleInactive]}>
            <Text style={[styles.toggleText, !item.active && { color: '#6B7280' }]}>{item.active ? 'ON' : 'OFF'}</Text>
          </View>
        </TouchableOpacity>
      </View>
      <Text style={styles.cardDetail}>{item.dosage || 'Not specified'} • {item.frequency}</Text>
      <View style={styles.cardFooter}>
        <View style={styles.badge}><Text style={styles.badgeText}>{item.timing}</Text></View>
        <TouchableOpacity onPress={() => setDeleteItemId(item.id)} style={{padding: 4}}>
          <Trash2 size={18} color={C.error} />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderApptItem = ({ item }) => {
    const isPast = new Date(item.date) < new Date(new Date().setHours(0,0,0,0));
    return (
      <View style={[styles.card, isPast && styles.cardInactive]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleWrap}>
            <Stethoscope size={20} color={isPast ? '#9CA3AF' : '#111216'} style={styles.cardIcon} />
            <Text style={[styles.cardTitle, isPast && {color: '#9CA3AF'}]}>{item.doctorName}</Text>
          </View>
          <TouchableOpacity onPress={() => setDeleteItemId(item.id)} style={{padding: 4}}>
            <Trash2 size={18} color="#DC2626" />
          </TouchableOpacity>
        </View>
        <Text style={styles.cardDetail}>{item.hospital || 'Not specified'} • {item.purpose || 'Not specified'}</Text>
        <View style={styles.cardFooter}>
          <View style={[styles.badge, {flexDirection: 'row', alignItems: 'center'}]}>
            <Clock size={12} color="#111216" style={{marginRight: 4}} />
            <Text style={styles.badgeText}>{item.date} {item.time}</Text>
          </View>
          {isPast && <Text style={{color: '#9CA3AF', fontSize: 12}}>Past</Text>}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ParticleBackground />

      <View style={styles.tabs}>
        <TouchableOpacity style={[styles.tab, activeTab === 'medicines' && styles.tabActive]} onPress={() => setActiveTab('medicines')}>
          <Pill size={16} color={activeTab === 'medicines' ? '#111216' : '#6B7280'} style={{marginBottom: 4}} />
          <Text style={[styles.tabText, activeTab === 'medicines' && styles.tabTextActive]}>Medicines</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, activeTab === 'appointments' && styles.tabActive]} onPress={() => setActiveTab('appointments')}>
          <Calendar size={16} color={activeTab === 'appointments' ? '#111216' : '#6B7280'} style={{marginBottom: 4}} />
          <Text style={[styles.tabText, activeTab === 'appointments' && styles.tabTextActive]}>Appointments</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={activeTab === 'medicines' ? medicines : appointments}
        keyExtractor={i => i.id}
        renderItem={activeTab === 'medicines' ? renderMedicineItem : renderApptItem}
        contentContainerStyle={styles.listContent}
        ListFooterComponent={<SecurityFooter style={{ marginTop: 24 }} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            {activeTab === 'medicines' ? <Pill size={48} color={C.textMuted} style={{marginBottom: 12}} /> : <Calendar size={48} color={C.textMuted} style={{marginBottom: 12}} />}
            <Text style={styles.emptyText}>{activeTab === 'medicines' ? 'No medicines added yet' : 'No appointments yet'}</Text>
            <Text style={styles.emptySub}>{activeTab === 'medicines' ? 'Add your medicines to keep track of your routine.' : 'Your upcoming appointments will appear here.'}</Text>
          </View>
        }
      />

      <TouchableOpacity style={styles.fab} onPress={openAddModal} activeOpacity={0.85}>
        <Plus size={26} color="#FFFFFF" strokeWidth={2.5} />
      </TouchableOpacity>

      <Modal visible={isModalVisible} animationType="slide" transparent={true} statusBarTranslucent onRequestClose={() => setIsModalVisible(false)}>
        <View style={[styles.modalOverlay, { paddingBottom: keyboardHeight }]}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{activeTab === 'medicines' ? 'Add Medicine' : 'Add Appointment'}</Text>
              <TouchableOpacity onPress={() => setIsModalVisible(false)} style={{padding: 4}}>
                <X size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {activeTab === 'medicines' ? (
                <>
                  <Text style={styles.label}>Medicine Name *</Text>
                  <TextInput style={styles.input} placeholderTextColor="#8E8E93" value={name} onChangeText={setName} placeholder="e.g. Paracetamol" />
                  <Text style={styles.label}>Dosage</Text>
                  <TextInput style={styles.input} placeholderTextColor="#8E8E93" value={dosage} onChangeText={setDosage} placeholder="e.g. 500 mg" />
                  
                  <Text style={styles.label}>Frequency</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
                    {frequencies.map(f => (
                      <TouchableOpacity key={f} style={[styles.pill, frequency === f && styles.pillActive]} onPress={() => setFrequency(f)}>
                        <Text style={[styles.pillText, frequency === f && styles.pillTextActive]}>{f}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  <Text style={styles.label}>Time</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
                    {timings.map(t => (
                      <TouchableOpacity key={t} style={[styles.pill, timing === t && styles.pillActive]} onPress={() => setTiming(t)}>
                        <Text style={[styles.pillText, timing === t && styles.pillTextActive]}>{t}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  
                  <Text style={styles.label}>Notes</Text>
                  <TextInput style={[styles.input, {height: 80, textAlignVertical: 'top'}]} placeholderTextColor="#8E8E93" value={notes} onChangeText={setNotes} placeholder="Optional notes" multiline />
                </>
              ) : (
                <>
                  <Text style={styles.label}>Doctor/Clinic Name *</Text>
                  <TextInput style={styles.input} placeholderTextColor="#8E8E93" value={doctorName} onChangeText={setDoctorName} placeholder="e.g. Dr. Sharma" />
                  <Text style={styles.label}>Hospital</Text>
                  <TextInput style={styles.input} placeholderTextColor="#8E8E93" value={hospital} onChangeText={setHospital} placeholder="e.g. City Hospital" />
                  
                  <View style={{flexDirection: 'row', gap: 12}}>
                    <View style={{flex: 1}}>
                      <Text style={styles.label}>Date</Text>
                      <TextInput style={styles.input} placeholderTextColor="#8E8E93" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
                    </View>
                    <View style={{flex: 1}}>
                      <Text style={styles.label}>Time</Text>
                      <TextInput style={styles.input} placeholderTextColor="#8E8E93" value={time} onChangeText={setTime} placeholder="HH:MM" />
                    </View>
                  </View>
                  
                  <Text style={styles.label}>Purpose</Text>
                  <TextInput style={styles.input} placeholderTextColor="#8E8E93" value={purpose} onChangeText={setPurpose} placeholder="e.g. Routine checkup" />
                </>
              )}
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>Save</Text>
              </TouchableOpacity>
              <View style={{height: 16}} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal visible={!!deleteItemId} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setDeleteItemId(null)}>
        <View style={styles.alertOverlay}>
          <View style={styles.alertBox}>
            <Text style={styles.alertTitle}>Delete Entry</Text>
            <Text style={styles.alertMessage}>Are you sure you want to delete this {activeTab.slice(0, -1)}?</Text>
            <View style={styles.alertBtns}>
              <TouchableOpacity style={styles.alertCancel} onPress={() => setDeleteItemId(null)}>
                <Text style={styles.alertCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.alertDelete} onPress={confirmDelete}>
                <Text style={styles.alertDeleteText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F7' },
  tabs: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 12, gap: 12, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: '#111216' },
  tabText: { color: '#6B7280', fontSize: 14, fontWeight: '600' },
  tabTextActive: { color: '#111216', fontWeight: '800' },
  listContent: { padding: 16, paddingBottom: 100 },
  
  emptyContainer: { alignItems: 'center', justifyContent: 'center', marginTop: 80, paddingHorizontal: 32 },
  emptyText: { color: '#111216', fontSize: 18, fontWeight: '800', marginBottom: 8 },
  emptySub: { color: '#6B7280', fontSize: 14, textAlign: 'center', lineHeight: 20 },
  
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, marginBottom: 12 },
  cardInactive: { opacity: 0.6 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardTitleWrap: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  cardIcon: { marginRight: 10 },
  cardTitle: { color: '#111216', fontSize: 16, fontWeight: '800', flex: 1 },
  
  toggleBtn: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, borderWidth: 1 },
  toggleActive: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  toggleInactive: { backgroundColor: '#F5F5F7', borderColor: '#E5E7EB' },
  toggleText: { color: '#16A34A', fontSize: 10, fontWeight: '800' },
  
  cardDetail: { color: '#6B7280', fontSize: 14, marginBottom: 12, marginTop: 4 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  
  badge: { backgroundColor: '#F2F2F7', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#E5E7EB' },
  badgeText: { color: '#111216', fontSize: 12, fontWeight: '700' },
  
  fab: { position: 'absolute', bottom: 24, right: 24, backgroundColor: '#111216', width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 32, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { color: '#111216', fontSize: 20, fontWeight: '800' },
  label: { color: '#6B7280', marginBottom: 8, fontSize: 13, fontWeight: '700' },
  input: { backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, color: '#111216', padding: 14, marginBottom: 16, fontSize: 15, outlineStyle: 'none' },
  
  pillScroll: { flexDirection: 'row', marginBottom: 16 },
  pill: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7', marginRight: 10 },
  pillActive: { backgroundColor: '#111216', borderColor: '#111216' },
  pillText: { color: '#6B7280', fontSize: 14, fontWeight: '600' },
  pillTextActive: { color: '#FFFFFF', fontWeight: '700' },
  
  saveBtn: { padding: 16, borderRadius: 12, backgroundColor: '#111216', alignItems: 'center', marginTop: 10 },
  saveBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  
  alertOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  alertBox: { backgroundColor: '#FFFFFF', width: '100%', maxWidth: 340, borderRadius: 20, padding: 24, borderWidth: 1, borderColor: '#E5E7EB' },
  alertTitle: { fontSize: 18, fontWeight: '800', color: '#111216', marginBottom: 10 },
  alertMessage: { fontSize: 14, color: '#6B7280', marginBottom: 20, lineHeight: 20 },
  alertBtns: { flexDirection: 'row', gap: 12 },
  alertCancel: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center' },
  alertCancelText: { color: '#111216', fontWeight: '700' },
  alertDelete: { flex: 1, backgroundColor: '#DC2626', padding: 14, borderRadius: 12, alignItems: 'center' },
  alertDeleteText: { color: '#FFFFFF', fontWeight: '800' }
});

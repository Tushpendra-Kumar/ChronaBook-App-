import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, Modal, SafeAreaView, ScrollView, Platform } from 'react-native';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import CalendarDateField from '../../../components/CalendarDatePicker';
import { AuthContext } from '../../../context/AuthContext';
import { getBirthdays, addBirthday, deleteBirthday } from '../../../services/personalDataService';
import SecurityFooter from '../../../components/SecurityFooter';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';
import { Gift, Heart, Plus, Trash2, X } from 'lucide-react-native';



export default function BirthdayReminderScreen({ navigation }) {
  const styles = useThemedStyles(baseStyles);
  const { user } = useContext(AuthContext);
  const userId = user?.user_id;
  const keyboardHeight = useKeyboardHeight();
  const [events, setEvents] = useState([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [deleteItemId, setDeleteItemId] = useState(null);

  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [date, setDate] = useState('');
  const [type, setType] = useState('birthday');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (userId) loadEvents();
  }, [userId]);

    const loadEvents = async () => {
    try {
      const data = await getBirthdays();
      setEvents(data || []);
    } catch (e) { setEvents([]); }
  };

  const handleSave = async () => {
    if (!name || !date) return;
    const newEvent = { name, relation, date, type, notes, id: Date.now().toString() };
    await addBirthday(newEvent);
    setIsModalVisible(false);
    setName(''); setRelation(''); setDate(''); setType('birthday'); setNotes('');
    loadEvents();
  };

  const confirmDelete = async () => {
    if (!deleteItemId) return;
    await deleteBirthday(deleteItemId);
    setDeleteItemId(null);
    loadEvents();
  };

  const calculateDaysUntil = (dateStr) => {
    if (!dateStr) return 999;
    try {
      const [day, month] = dateStr.split('-');
      if (!day || !month) return 999;
      const today = new Date();
      today.setHours(0,0,0,0);
      let eventDate = new Date(today.getFullYear(), parseInt(month)-1, parseInt(day));
      if (eventDate < today) { eventDate.setFullYear(today.getFullYear() + 1); }
      const diffTime = eventDate - today;
      return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    } catch { return 999; }
  };

  const enrichedEvents = events.map(e => ({ ...e, daysUntil: calculateDaysUntil(e.date) })).sort((a, b) => a.daysUntil - b.daysUntil);
  const todayEvents = enrichedEvents.filter(e => e.daysUntil === 0);
  const upcomingEvents = enrichedEvents.filter(e => e.daysUntil > 0);

  const renderEvent = (item, isHighlight = false) => {
    const isToday = item.daysUntil === 0;
    return (
      <View key={item.id} style={[styles.card, isHighlight && styles.cardHighlight, isToday && styles.cardToday]}>
        <View style={styles.cardLeft}>
          {item.type === 'anniversary' ? <Heart size={24} color={isToday ? '#FFFFFF' : '#111216'} /> : <Gift size={24} color={isToday ? '#FFFFFF' : '#111216'} />}
          <View style={{marginLeft: 12}}>
            <Text style={[styles.name, isToday && {color: '#FFFFFF'}]}>{item.name}</Text>
            <Text style={[styles.relation, isToday && {color: '#D1D5DB'}]}>{item.relation || 'Family'} • {item.date}</Text>
          </View>
        </View>
        <View style={styles.cardRight}>
          <View style={[styles.badge, isToday && {backgroundColor: '#FFFFFF'}]}>
            <Text style={[styles.badgeText, isToday && {color: '#111216'}]}>{isToday ? 'Today!' : `In ${item.daysUntil} days`}</Text>
          </View>
          <TouchableOpacity onPress={() => setDeleteItemId(item.id)} style={{padding: 4}}>
            <Trash2 size={18} color={isToday ? '#FCA5A5' : '#DC2626'} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ParticleBackground />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {todayEvents.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Today's Celebrations 🎉</Text>
            {todayEvents.map(e => renderEvent(e, true))}
          </View>
        )}
        
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Upcoming</Text>
          {upcomingEvents.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Gift size={48} color={C.textMuted} style={{marginBottom: 12}} />
              <Text style={{color: C.textMuted, fontSize: 16}}>No upcoming events</Text>
            </View>
          ) : upcomingEvents.map(e => renderEvent(e))}
        </View>
        <SecurityFooter style={{marginTop: 20}} />
      </ScrollView>

      <TouchableOpacity style={styles.fab} onPress={() => setIsModalVisible(true)} activeOpacity={0.85}>
        <Plus size={26} color="#FFFFFF" strokeWidth={2.5} />
      </TouchableOpacity>

      <Modal visible={isModalVisible} animationType="slide" transparent statusBarTranslucent onRequestClose={() => setIsModalVisible(false)}>
        <View style={[styles.modalOverlay, { paddingBottom: keyboardHeight }]}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Event</Text>
              <TouchableOpacity onPress={() => setIsModalVisible(false)}><X size={24} color="#6B7280"/></TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Name *</Text>
              <TextInput style={styles.input} placeholderTextColor="#8E8E93" value={name} onChangeText={setName} placeholder="e.g. Rahul" />
              
              <Text style={styles.label}>Relation</Text>
              <TextInput style={styles.input} placeholderTextColor="#8E8E93" value={relation} onChangeText={setRelation} placeholder="e.g. Brother" />
              
              <Text style={styles.label}>Date (DD-MM-YYYY) *</Text>
              <CalendarDateField
                value={date}
                onChange={setDate}
                placeholder="Select Date (DD-MM-YYYY)"
                separator="-"
                title="Select Date of Birth / Event"
                style={{ marginBottom: 16 }}
              />
              
              <Text style={styles.label}>Type</Text>
              <View style={{flexDirection: 'row', gap: 12, marginBottom: 20}}>
                <TouchableOpacity style={[styles.typeBtn, type === 'birthday' && styles.typeBtnActive]} onPress={() => setType('birthday')}>
                  <Text style={[styles.typeText, type === 'birthday' && styles.typeTextActive]}>Birthday</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.typeBtn, type === 'anniversary' && styles.typeBtnActive]} onPress={() => setType('anniversary')}>
                  <Text style={[styles.typeText, type === 'anniversary' && styles.typeTextActive]}>Anniversary</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}><Text style={styles.saveBtnText}>Save</Text></TouchableOpacity>
              <View style={{height: 16}} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={!!deleteItemId} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setDeleteItemId(null)}>
        <View style={styles.alertOverlay}>
          <View style={styles.alertBox}>
            <Text style={styles.alertTitle}>Delete Event</Text>
            <Text style={styles.alertMessage}>Are you sure you want to delete this event?</Text>
            <View style={styles.alertBtns}>
              <TouchableOpacity style={styles.alertCancel} onPress={() => setDeleteItemId(null)}><Text style={styles.alertCancelText}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity style={styles.alertDelete} onPress={confirmDelete}><Text style={styles.alertDeleteText}>Delete</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F7' },
  scrollContent: { padding: 16, paddingBottom: 100 },
  section: { marginBottom: 24 },
  sectionTitle: { color: '#111216', fontSize: 18, fontWeight: '800', marginBottom: 14 },
  card: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FFFFFF', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', marginBottom: 12 },
  cardHighlight: { borderColor: '#111216', backgroundColor: '#FFFFFF' },
  cardToday: { backgroundColor: '#111216', borderColor: '#111216' },
  cardLeft: { flexDirection: 'row', alignItems: 'center' },
  name: { color: '#111216', fontSize: 16, fontWeight: '700' },
  relation: { color: '#6B7280', fontSize: 12, marginTop: 2 },
  cardRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: { backgroundColor: '#F2F2F7', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  badgeText: { color: '#111216', fontSize: 12, fontWeight: '700' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  fab: { position: 'absolute', bottom: 24, right: 24, backgroundColor: '#111216', width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 32, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { color: '#111216', fontSize: 20, fontWeight: '800' },
  label: { color: '#6B7280', marginBottom: 8, fontSize: 13, fontWeight: '700' },
  input: { backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, color: '#111216', padding: 14, marginBottom: 16, fontSize: 15, outlineStyle: 'none' },
  typeBtn: { flex: 1, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7', alignItems: 'center' },
  typeBtnActive: { backgroundColor: '#111216', borderColor: '#111216' },
  typeText: { color: '#6B7280', fontWeight: '600' },
  typeTextActive: { color: '#FFFFFF', fontWeight: '800' },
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
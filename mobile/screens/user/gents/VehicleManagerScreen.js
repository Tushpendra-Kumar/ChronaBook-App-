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
import { getVehicles, addVehicle, updateVehicle, deleteVehicle } from '../../../services/personalDataService';
import SecurityFooter from '../../../components/SecurityFooter';
import ParticleBackground from '../../../components/ParticleBackground';
import { C } from '../../../constants/theme';
import { Car, Bike, Plus, ChevronLeft, Trash2, Edit3, Navigation, Disc, Zap, FileText } from 'lucide-react-native';

const VEHICLE_TYPES = ['Bike', 'Scooter', 'Car', 'Other'];
const FUEL_TYPES = ['Petrol', 'Diesel', 'CNG', 'Electric'];

export default function VehicleManagerScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const { user } = useContext(AuthContext);
  const userId = user?.user_id || user?.id;
  const keyboardHeight = useKeyboardHeight();
  
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  // Form State
  const [type, setType] = useState('Car');
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [fuel, setFuel] = useState('Petrol');
  const [odometer, setOdometer] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [notes, setNotes] = useState('');
  const [khataData, setKhataData] = useState({ enabled: false, contactId: null, description: '' });
  
  // Delete Modal State
  const [deleteId, setDeleteId] = useState(null);

  useEffect(() => { load(); }, []);
  const load = async () => {
    setLoading(true);
    setVehicles(await getVehicles(userId) || []);
    setLoading(false);
  };

  const openAddModal = () => {
    setEditingId(null);
    setType('Car');
    setName('');
    setNumber('');
    setBrand('');
    setModel('');
    setPurchaseDate('');
    setPurchasePrice('');
    setFuel('Petrol');
    setOdometer('');
    setNotes('');
    setKhataData({ enabled: false, contactId: null, description: '' });
    setModalVisible(true);
  };

  const openEditModal = (v) => {
    setEditingId(v.id);
    setType(v.type || 'Car');
    setName(v.name || '');
    setNumber(v.number || '');
    setBrand(v.brand || '');
    setModel(v.model || '');
    setPurchaseDate(toDisplayDate(v.purchaseDate));
    setPurchasePrice(v.purchasePrice ? String(v.purchasePrice) : '');
    setFuel(v.fuel || 'Petrol');
    setOdometer(v.odometer ? String(v.odometer) : '');
    setNotes(v.notes || '');
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!name.trim()) return alertMsg('Vehicle name is required.');
    if (!number.trim()) return alertMsg('Vehicle number is required.');
    
    // basic number validation
    if (number.trim().length < 4) return alertMsg('Please enter a valid vehicle number.');
    
    if (odometer && (isNaN(odometer) || parseFloat(odometer) < 0)) {
      return alertMsg('Please enter a valid odometer reading.');
    }

    if (purchaseDate && !isValidDate(purchaseDate)) return alertMsg('Please enter a valid date (DD/MM/YYYY).');
    const payload = { 
      type, name: name.trim(), number: number.trim(), 
      brand: brand.trim(), model: model.trim(), 
      purchaseDate: toStorageDate(purchaseDate), fuel, 
      purchasePrice: purchasePrice ? parseFloat(purchasePrice) : 0,
      odometer: odometer ? parseFloat(odometer) : 0, 
      notes: notes.trim() 
    };
    
    if (editingId) {
      await updateVehicle(userId, editingId, payload);
    } else {
      const saved = await addVehicle(userId, payload);
      const amt = parseFloat(purchasePrice) || 0;
      if (khataData?.enabled && amt > 0) { await handleKhataIntegration(userId, khataData, amt, `${brand} ${model}`, saved.id, 'Vehicle Manager'); }
    }
    
    setModalVisible(false);
    load();
  };
  
  const alertMsg = (msg) => {
    if (Platform.OS === 'web') window.alert(msg);
    else Alert.alert('Validation', msg);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    await deleteVehicle(userId, deleteId);
    setDeleteId(null);
    load();
  };

  const getIcon = (vType) => {
    if (vType === 'Bike' || vType === 'Scooter') return <Bike size={24} color="#111216" />;
    return <Car size={24} color="#111216" />;
  };

  const renderItem = ({ item }) => (
    <View style={s.card}>
      <View style={s.cardHeader}>
        <View style={s.iconBox}>{getIcon(item.type)}</View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.cardTitle}>{item.name}</Text>
          <Text style={s.vNumber}>{item.number}</Text>
        </View>
      </View>
      
      <View style={s.cardBody}>
        {item.brand || item.model ? <Text style={s.detailText}><Navigation size={12} color={C.textMuted}/> {item.brand} {item.brand && item.model ? '•' : ''} {item.model}</Text> : null}
        <Text style={s.detailText}><Zap size={12} color={C.textMuted}/> Fuel: {item.fuel}</Text>
        <Text style={s.detailText}><Disc size={12} color={C.textMuted}/> Odometer: {item.odometer.toLocaleString('en-IN')} km</Text>
        {item.purchaseDate ? <Text style={s.detailText}><FileText size={12} color={C.textMuted}/> Purchased: {toDisplayDate(item.purchaseDate)}</Text> : null}
        {item.notes ? <Text style={[s.detailText, { marginTop: 4, color: C.textSecondary }]} numberOfLines={2}>Notes: {item.notes}</Text> : null}
      </View>
      
      <View style={s.cardActions}>
        <TouchableOpacity onPress={() => openEditModal(item)} style={s.actionBtn}>
          <Edit3 size={14} color="#111216" />
          <Text style={s.actionText}>Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setDeleteId(item.id)} style={[s.actionBtn, { borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' }]}>
          <Trash2 size={14} color="#DC2626" />
          <Text style={[s.actionText, { color: '#DC2626' }]}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={s.safe}>
      <ParticleBackground />
      <View style={s.topActionRow}>
        <TouchableOpacity style={s.addBtnTop} onPress={openAddModal} activeOpacity={0.85}>
          <Text style={s.addBtnTextTop}>+ Add Vehicle</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={vehicles}
        keyExtractor={item => item.id}
        contentContainerStyle={s.list}
        renderItem={renderItem}
        ListHeaderComponent={vehicles.length > 0 ? <Text style={s.sectionTitle}>Your Vehicles</Text> : null}
        ListEmptyComponent={
          !loading ? (
            <View style={s.empty}>
              <Car size={48} color={C.textMuted} />
              <Text style={s.emptyText}>No vehicles added yet</Text>
              <Text style={s.emptySub}>Tap "+ Add" to add your first vehicle.</Text>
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
            <Text style={s.modalTitle}>{editingId ? 'Edit Vehicle' : 'Add Vehicle'}</Text>
            
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={s.label}>VEHICLE TYPE</Text>
              <View style={s.gridRow}>
                {VEHICLE_TYPES.map(t => (
                  <TouchableOpacity key={t} style={[s.gridBtn, type === t && s.gridBtnActive]} onPress={() => setType(t)}>
                    <Text style={[s.gridBtnText, type === t && s.gridBtnTextActive]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.label}>VEHICLE NAME / NICKNAME *</Text>
              <TextInput style={s.input} value={name} onChangeText={setName} placeholder="e.g. My Bike" placeholderTextColor="#8E8E93" />
              
              <Text style={s.label}>VEHICLE NUMBER *</Text>
              <TextInput style={s.input} value={number} onChangeText={setNumber} placeholder="e.g. UP16AB1234" placeholderTextColor="#8E8E93" autoCapitalize="characters" />
              
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>BRAND</Text>
                  <TextInput style={s.input} value={brand} onChangeText={setBrand} placeholder="e.g. Honda" placeholderTextColor="#8E8E93" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>MODEL</Text>
                  <TextInput style={s.input} value={model} onChangeText={setModel} placeholder="e.g. Activa" placeholderTextColor="#8E8E93" />
                </View>
              </View>

              <Text style={s.label}>FUEL TYPE</Text>
              <View style={s.gridRow}>
                {FUEL_TYPES.map(f => (
                  <TouchableOpacity key={f} style={[s.gridBtn, fuel === f && s.gridBtnActive]} onPress={() => setFuel(f)}>
                    <Text style={[s.gridBtnText, fuel === f && s.gridBtnTextActive]}>{f}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>ODOMETER (KM)</Text>
                  <TextInput style={s.input} value={odometer} onChangeText={setOdometer} placeholder="e.g. 15000" keyboardType="numeric" placeholderTextColor="#8E8E93" />
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>PURCHASE DATE</Text>
                  <TextInput style={s.input} value={purchaseDate} onChangeText={(t) => setPurchaseDate(formatDateInput(t))} placeholder="DD/MM/YYYY" placeholderTextColor="#8E8E93" keyboardType="numeric" maxLength={10} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>PURCHASE PRICE</Text>
                  <TextInput style={s.input} value={purchasePrice} onChangeText={setPurchasePrice} placeholder="₹ Amount" keyboardType="numeric" placeholderTextColor="#8E8E93" />
                </View>
              </View>

              <Text style={s.label}>NOTES (OPTIONAL)</Text>
              <TextInput style={[s.input, { height: 70, textAlignVertical: 'top' }]} value={notes} onChangeText={setNotes} placeholder="Any specific details..." placeholderTextColor="#8E8E93" multiline />
              
              {!editingId && <View style={{marginTop: 16}}><KhataLinker userId={userId} onChange={setKhataData} /></View>}
              <View style={s.modalBtns}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => setModalVisible(false)}><Text style={s.cancelText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={s.saveBtn} onPress={handleSave}><Text style={s.saveText}>Save Vehicle</Text></TouchableOpacity>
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
            <Text style={s.alertTitle}>Delete this vehicle?</Text>
            <Text style={s.alertMessage}>This vehicle and its related information will be permanently removed.</Text>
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
  sectionTitle: { fontSize: 12, color: '#6B7280', fontWeight: '700', letterSpacing: 1.5, marginBottom: 12, marginTop: 4, textTransform: 'uppercase' },
  list: { padding: 16, paddingBottom: 100 },
  
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, marginBottom: 16, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#F2F2F7', backgroundColor: '#FAFAFA' },
  iconBox: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#F2F2F7', justifyContent: 'center', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#111216', marginBottom: 2 },
  vNumber: { fontSize: 13, color: '#111216', fontWeight: '700', letterSpacing: 1 },
  
  cardBody: { padding: 16, gap: 6 },
  detailText: { fontSize: 13, color: '#4B5563' },
  
  cardActions: { flexDirection: 'row', padding: 12, paddingTop: 0, gap: 12 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7', gap: 6 },
  actionText: { color: '#111216', fontSize: 13, fontWeight: '700' },
  
  empty: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 18, fontWeight: '800', color: '#111216' },
  emptySub: { fontSize: 14, color: '#6B7280' },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 24, paddingBottom: 32, maxHeight: '90%' },
  modalDrag: { width: 40, height: 4, backgroundColor: '#D1D5DB', borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#111216', marginBottom: 8 },
  
  label: { fontSize: 11, fontWeight: '700', color: '#6B7280', letterSpacing: 1.2, marginBottom: 8, marginTop: 14 },
  input: { backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, padding: 14, fontSize: 15, color: '#111216', outlineStyle: 'none' },
  
  gridRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gridBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7' },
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

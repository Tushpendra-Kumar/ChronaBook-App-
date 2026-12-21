
import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet } from 'react-native';
import { Check } from 'lucide-react-native';
import { C } from '../constants/theme';
import { getKhataContacts, addKhataContact, addKhataEntry } from '../services/personalDataService';
import { useThemedStyles, useDarkColors } from '../utils/useThemedStyles';

export const handleKhataIntegration = async (userId, khataLinkData, amount, description, sourceId, sourceModule) => {
  if (!khataLinkData || !khataLinkData.enabled || !khataLinkData.contactId) return null;
  
  const entry = {
    amount: parseFloat(amount) || 0,
    type: khataLinkData.type, // 'gave' or 'received'
    remarks: description ? `${sourceModule}: ${description}` : sourceModule,
    sourceId: sourceId
  };
  
  await addKhataEntry(userId, khataLinkData.contactId, entry);
  return khataLinkData.contactId;
};

export default function KhataLinker({ userId, onChange }) {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const [enabled, setEnabled] = useState(false);
  const [contacts, setContacts] = useState([]);
  const [contactId, setContactId] = useState(null);
  const [type, setType] = useState('gave'); // 'gave' (You Gave) or 'received' (You Got)
  
  const [newContactName, setNewContactName] = useState('');
  const [showNew, setShowNew] = useState(false);

  useEffect(() => {
    loadContacts();
  }, [userId]);

  useEffect(() => {
    onChange({ enabled, contactId, type });
  }, [enabled, contactId, type]);

  const loadContacts = async () => {
    const c = await getKhataContacts(userId);
    setContacts(c || []);
  };

  const createContact = async () => {
    if (!newContactName.trim()) return;
    const nc = await addKhataContact(userId, newContactName.trim());
    setContacts([nc, ...contacts]);
    setContactId(nc.id);
    setShowNew(false);
    setNewContactName('');
  };

  return (
    <View style={s.container}>
      <TouchableOpacity style={s.toggleRow} onPress={() => setEnabled(!enabled)} activeOpacity={0.8}>
        <View style={[s.checkbox, enabled && s.checked]}>
          {enabled && <Check size={14} color="#FFFFFF" strokeWidth={3} />}
        </View>
        <Text style={s.label}>Link this to Khata Book</Text>
      </TouchableOpacity>

      {enabled && (
        <View style={s.expanded}>
          <Text style={s.subLabel}>SELECT PARTY</Text>
          {contacts.length > 0 && !showNew ? (
            <View style={s.contactList}>
              {contacts.map(c => (
                <TouchableOpacity key={c.id} style={[s.contactBtn, contactId === c.id && s.contactBtnActive]} onPress={() => setContactId(c.id)}>
                  <Text style={[s.contactText, contactId === c.id && s.contactTextActive]}>{c.name}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity style={s.newBtn} onPress={() => setShowNew(true)}>
                <Text style={s.newBtnText}>+ New Party</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={s.newContactRow}>
              <TextInput style={s.input} value={newContactName} onChangeText={setNewContactName} placeholder="Enter Person/Vendor Name" placeholderTextColor={dc.placeholder} underlineColorAndroid="transparent" />
              <TouchableOpacity style={s.addBtn} onPress={createContact}><Text style={s.addBtnText}>Add</Text></TouchableOpacity>
              {contacts.length > 0 && <TouchableOpacity style={s.cancelBtn} onPress={() => setShowNew(false)}><Text style={s.cancelBtnText}>Cancel</Text></TouchableOpacity>}
            </View>
          )}

          <Text style={s.subLabel}>TRANSACTION TYPE</Text>
          <View style={s.typeRow}>
            <TouchableOpacity style={[s.typeBtn, type === 'gave' && s.typeBtnGave]} onPress={() => setType('gave')}>
              <Text style={[s.typeText, type === 'gave' && s.typeTextGave]}>You Gave (Owed to you)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.typeBtn, type === 'received' && s.typeBtnRecv]} onPress={() => setType('received')}>
              <Text style={[s.typeText, type === 'received' && s.typeTextRecv]}>You Got (You owe)</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  container: { marginBottom: 16, backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: '#9CA3AF', justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF' },
  checked: { backgroundColor: '#111216', borderColor: '#111216' },
  label: { color: '#111216', fontWeight: '700', fontSize: 14 },
  expanded: { marginTop: 14, borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingTop: 14 },
  subLabel: { fontSize: 11, fontWeight: '700', color: '#6B7280', letterSpacing: 1.2, marginBottom: 8 },
  contactList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  contactBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB' },
  contactBtnActive: { borderColor: '#111216', backgroundColor: '#111216' },
  contactText: { color: '#4B5563', fontSize: 13, fontWeight: '600' },
  contactTextActive: { color: '#FFFFFF', fontWeight: '700' },
  newBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: '#111216', borderStyle: 'dashed', backgroundColor: '#FFFFFF' },
  newBtnText: { color: '#111216', fontSize: 13, fontWeight: '700' },
  newContactRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  input: { flex: 1, backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, paddingHorizontal: 12, height: 42, color: '#111216', outlineStyle: 'none' },
  addBtn: { backgroundColor: '#111216', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 10 },
  addBtnText: { color: '#FFFFFF', fontWeight: '700' },
  cancelBtn: { justifyContent: 'center', paddingHorizontal: 10, backgroundColor: '#F2F2F7', borderRadius: 10 },
  cancelBtnText: { color: '#111216', fontWeight: '700' },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7' },
  typeBtnGave: { borderColor: '#DC2626', backgroundColor: '#FEF2F2' },
  typeBtnRecv: { borderColor: '#16A34A', backgroundColor: '#F0FDF4' },
  typeText: { fontSize: 12, color: '#6B7280', fontWeight: '600' },
  typeTextGave: { color: '#DC2626', fontWeight: '700' },
  typeTextRecv: { color: '#16A34A', fontWeight: '700' }
});

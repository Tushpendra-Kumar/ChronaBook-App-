import React, { useContext, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, Alert } from 'react-native';
import { Plus, Trash2, Edit3 } from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import { AppLockContext } from '../../../context/AppLockContext';
import { getWalletRecords, deleteWalletRecord } from '../../../services/personalDataService';
import { useFocusEffect } from '@react-navigation/native';
import EmptyState from '../../../components/EmptyState';
import { useThemedStyles } from '../../../utils/useThemedStyles';

export default function WalletCategoryScreen({ route, navigation }) {
  const s = useThemedStyles(baseStyles);
  const { category, title } = route.params;
  const { user } = useContext(AuthContext);
  const { config } = useContext(AppLockContext);
  const [records, setRecords] = useState([]);

  const loadRecords = async () => {
    if (!user?.user_id) return;
    const data = await getWalletRecords(user.user_id, category);
    setRecords(Array.isArray(data) ? data : []);
  };

  useFocusEffect(useCallback(() => { loadRecords(); }, [user?.user_id, category]));

  const handleDelete = (id) => {
    if (window.confirm) {
        if(window.confirm('Move this record to Recycle Bin?')) {
            executeDelete(id);
        }
    } else {
        Alert.alert('Delete', 'Move this record to Recycle Bin?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => executeDelete(id) }
        ]);
    }
  };

  const executeDelete = async (id) => {
    await deleteWalletRecord(user.user_id, category, id);
    loadRecords();
  };

  const formatCurrency = (val) => {
    if (config?.enabled && config?.privacyControls?.hideAmounts) return '₹ ****';
    if (!val) return null;
    return '₹' + Number(val).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  };

  const renderCardDetails = (r) => {
    switch (category) {
      case 'cash':
        return (
          <>
            <Text style={s.cardTitle}>{r.title}</Text>
            {r.account_type && <Text style={s.cardSub}>{r.account_type}</Text>}
            {r.note && <Text style={s.cardNote}>{r.note}</Text>}
            <Text style={s.cardAmount}>{formatCurrency(r.amount)}</Text>
          </>
        );
      case 'banks':
        return (
          <>
            <Text style={s.cardTitle}>{r.nickname || r.bank_name}</Text>
            <Text style={s.cardSub}>{r.bank_name} {r.last_4 ? `(..${r.last_4})` : ''}</Text>
            {r.note && <Text style={s.cardNote}>{r.note}</Text>}
            <Text style={s.cardAmount}>{formatCurrency(r.balance)}</Text>
          </>
        );
      case 'cards':
        return (
          <>
            <Text style={s.cardTitle}>{r.nickname || r.provider}</Text>
            <Text style={s.cardSub}>{r.card_type} {r.last_4 ? `(..${r.last_4})` : ''}</Text>
            {r.note && <Text style={s.cardNote}>{r.note}</Text>}
            {r.limit && <Text style={s.cardAmount}>Limit: {formatCurrency(r.limit)}</Text>}
          </>
        );
      case 'investments':
        return (
          <>
            <Text style={s.cardTitle}>{r.name}</Text>
            {r.institution && <Text style={s.cardSub}>{r.institution}</Text>}
            <Text style={s.cardNote}>Invested: {formatCurrency(r.amount)}</Text>
            <Text style={s.cardAmount}>Current: {formatCurrency(r.current_value)}</Text>
          </>
        );
      case 'money_given':
      case 'money_owed':
        return (
          <>
            <Text style={s.cardTitle}>{r.person}</Text>
            <Text style={s.cardSub}>{r.purpose}</Text>
            <Text style={[s.cardStatus, { color: r.status === 'Received' ? '#16A34A' : '#6B7280' }]}>{r.status}</Text>
            {r.note && <Text style={s.cardNote}>{r.note}</Text>}
            <Text style={s.cardAmount}>{formatCurrency(r.amount)}</Text>
          </>
        );
      case 'loans':
        return (
          <>
            <Text style={s.cardTitle}>{r.name}</Text>
            <Text style={s.cardSub}>{r.lender}</Text>
            <Text style={s.cardNote}>Total: {formatCurrency(r.total_amount)}</Text>
            <Text style={[s.cardAmount, { color: '#DC2626' }]}>Remaining: {formatCurrency(r.remaining_amount)}</Text>
          </>
        );
      case 'financial_notes':
        return (
          <>
            <Text style={s.cardTitle}>{r.title}</Text>
            <Text style={s.cardNote}>{r.content}</Text>
          </>
        );
      default:
        return <Text style={s.cardTitle}>Unknown Record</Text>;
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.topActionRow}>
        <Text style={s.countText}>{records.length} {records.length === 1 ? 'record' : 'records'}</Text>
        <TouchableOpacity
          style={s.addBtn}
          activeOpacity={0.8}
          onPress={() => navigation.navigate('WalletAddEdit', { category, title })}
        >
          <Plus color="#FFFFFF" size={18} strokeWidth={2.5} />
          <Text style={s.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.scroll}>
        {records.length === 0 ? (
          <EmptyState title="No financial records yet" description="Tap + Add above to save your first record." />
        ) : (
          records.map((r, i) => (
            <View key={r.id || i} style={s.recordCard}>
              <View style={s.recordInfo}>
                {renderCardDetails(r)}
                {r.date && <Text style={s.cardDate}>{new Date(r.date).toLocaleDateString()}</Text>}
              </View>
              <View style={s.actions}>
                <TouchableOpacity style={s.actionBtn} onPress={() => navigation.navigate('WalletAddEdit', { category, title, record: r })}>
                  <Edit3 size={17} color="#111216" />
                </TouchableOpacity>
                <TouchableOpacity style={[s.actionBtn, s.deleteActionBtn]} onPress={() => handleDelete(r.id)}>
                  <Trash2 size={17} color="#DC2626" />
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F5F7' },
  topActionRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 12,
    backgroundColor: '#F5F5F7', borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  countText: { fontSize: 13, fontWeight: '600', color: '#6B7280' },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#111216',
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, gap: 5,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  scroll: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  
  recordCard: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: '#E5E7EB', flexDirection: 'row', alignItems: 'flex-start',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  recordInfo: { flex: 1, marginRight: 12 },
  cardTitle: { fontSize: 15.5, fontWeight: '700', color: '#111216', marginBottom: 4 },
  cardSub: { fontSize: 13, color: '#6B7280', marginBottom: 4 },
  cardNote: { fontSize: 12, color: '#6B7280', fontStyle: 'italic', marginTop: 4 },
  cardAmount: { fontSize: 18, fontWeight: '800', color: '#111216', marginTop: 8 },
  cardStatus: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  cardDate: { fontSize: 11, color: '#9CA3AF', marginTop: 8 },
  
  actions: { flexDirection: 'row', gap: 8 },
  actionBtn: { padding: 8, backgroundColor: '#F2F2F7', borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB' },
  deleteActionBtn: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
});

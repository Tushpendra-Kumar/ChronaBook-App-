import React, { useContext, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, Alert, Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Trash2, RotateCcw } from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import { AppLockContext } from '../../../context/AppLockContext';
import { getWalletRecycleBin, restoreWalletRecord, permanentDeleteWalletRecord, emptyWalletRecycleBin } from '../../../services/personalDataService';
import { useFocusEffect } from '@react-navigation/native';
import { useThemedStyles } from '../../../utils/useThemedStyles';

export default function WalletRecycleBinScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
  const { user } = useContext(AuthContext);
  const { config } = useContext(AppLockContext);
  const [items, setItems] = useState([]);

  const loadBin = async () => {
    if (user?.user_id) {
      const data = await getWalletRecycleBin(user.user_id);
      setItems(data);
    }
  };

  useFocusEffect(useCallback(() => { loadBin(); }, [user?.user_id]));

  const handleRestore = async (id) => {
    await restoreWalletRecord(user.user_id, id);
    loadBin();
  };

  const handlePermanentDelete = (id) => {
    if (window.confirm) {
      if (window.confirm('Permanently delete this record? This action cannot be undone.')) {
        permanentDeleteWalletRecord(user.user_id, id).then(loadBin);
      }
    } else {
      Alert.alert('Permanent Delete', 'Permanently delete this record? This action cannot be undone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: async () => {
            await permanentDeleteWalletRecord(user.user_id, id);
            loadBin();
          } 
        }
      ]);
    }
  };

  const handleEmptyBin = () => {
    if (items.length === 0) return;
    if (window.confirm) {
      if (window.confirm('Empty Recycle Bin? All deleted records will be permanently removed.')) {
        emptyWalletRecycleBin(user.user_id).then(loadBin);
      }
    } else {
      Alert.alert('Empty Recycle Bin', 'All deleted records will be permanently removed.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Empty', style: 'destructive', onPress: async () => {
            await emptyWalletRecycleBin(user.user_id);
            loadBin();
          }
        }
      ]);
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        <View style={{ width: 28 }} />
        <Text style={s.headerTitle}>Recycle Bin</Text>
        <TouchableOpacity onPress={handleEmptyBin} style={{ padding: 4, opacity: items.length === 0 ? 0.3 : 1 }} disabled={items.length === 0}>
          <Trash2 color="#DC2626" size={22} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.scroll}>
        {items.length === 0 ? (
          <View style={s.emptyState}>
            <View style={s.emptyIconWrap}>
              <Trash2 color="#DC2626" size={34} />
            </View>
            <Text style={s.emptyText}>Recycle Bin is Empty</Text>
            <Text style={s.emptyDesc}>Deleted wallet records will appear here for 30 days.</Text>
          </View>
        ) : (
          items.map((item, idx) => (
            <View key={item.id || idx} style={s.card}>
              <View style={s.cardHeader}>
                <View style={s.catBadgeWrap}>
                  <Text style={s.catBadge}>{String(item.category).toUpperCase().replace('_', ' ')}</Text>
                </View>
                <Text style={s.dateText}>{new Date(item.deletedAt).toLocaleDateString()}</Text>
              </View>
              <Text style={s.cardTitle}>{item.title || item.name || item.bank_name || item.provider || item.person || 'Record'}</Text>
              {item.amount || item.balance || item.total_amount || item.current_value ? (
                <Text style={s.amount}>{(config?.enabled && config?.privacyControls?.hideAmounts) ? '₹ ****' : `₹${item.amount || item.balance || item.total_amount || item.current_value}`}</Text>
              ) : null}

              <View style={s.actions}>
                <TouchableOpacity style={s.restoreBtn} onPress={() => handleRestore(item.id)}>
                  <RotateCcw color="#FFFFFF" size={15} />
                  <Text style={s.restoreText}>Restore</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.delBtn} onPress={() => handlePermanentDelete(item.id)}>
                  <Trash2 color="#DC2626" size={15} />
                  <Text style={s.delText}>Delete</Text>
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
  header: { 
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB', backgroundColor: '#FFFFFF'
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#111216', letterSpacing: 0.2 },
  backBtn: { padding: 4 },
  scroll: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  emptyState: { alignItems: 'center', marginTop: 100 },
  emptyIconWrap: { width: 72, height: 72, borderRadius: 22, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#111216', marginTop: 16, fontSize: 17, fontWeight: '700' },
  emptyDesc: { color: '#6B7280', marginTop: 6, fontSize: 13, textAlign: 'center', paddingHorizontal: 24, lineHeight: 19 },
  
  card: { 
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 12, 
    borderWidth: 1, borderColor: '#E5E7EB',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  catBadgeWrap: { backgroundColor: '#F2F2F7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  catBadge: { fontSize: 10.5, color: '#111216', fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  dateText: { fontSize: 11.5, color: '#6B7280' },
  cardTitle: { fontSize: 15.5, color: '#111216', fontWeight: '700', marginBottom: 4 },
  amount: { fontSize: 16, color: '#16A34A', fontWeight: '800', marginBottom: 4 },
  
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 10 },
  restoreBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#111216', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, gap: 5 },
  restoreText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12.5 },
  delBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF2F2', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: '#FECACA', gap: 5 },
  delText: { color: '#DC2626', fontWeight: '700', fontSize: 12.5 }
});

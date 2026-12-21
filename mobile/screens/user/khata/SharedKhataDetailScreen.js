import React, { useState, useEffect, useContext } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput,
  Modal, SafeAreaView, KeyboardAvoidingView, Platform, Alert, ScrollView, ActivityIndicator
} from 'react-native';
import {
  Plus, X, Trash2, Edit3, CheckCircle2, ArrowUpRight, ArrowDownLeft,
  Users, Calendar, Handshake
} from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import SecurityFooter from '../../../components/SecurityFooter';
import ParticleBackground from '../../../components/ParticleBackground';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import { useThemedStyles, useDarkColors } from '../../../utils/useThemedStyles';
import { isValidDate, toStorageDate, toDisplayDate, formatDateInput } from '../../../utils/dateFormatter';
import {
  listenSharedEntries,
  addSharedEntry,
  updateSharedEntry,
  deleteSharedEntry,
  computeSharedSummary,
  normalizeEmail,
} from '../../../services/sharedKhataService';

const getTodayDisplay = () => {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

export default function SharedKhataDetailScreen({ route }) {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const { user } = useContext(AuthContext);
  const keyboardHeight = useKeyboardHeight();

  const { khataId, otherEmail, otherName } = route.params || {};
  const myEmail = normalizeEmail(user?.email);
  const friendEmail = normalizeEmail(otherEmail);
  const friendLabel = otherName || friendEmail.split('@')[0] || 'Friend';

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [saving, setSaving] = useState(false);

  // Form
  const [paidBy, setPaidBy] = useState(myEmail);
  const [splitType, setSplitType] = useState('50-50'); // '50-50' | 'full'
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(getTodayDisplay());

  useEffect(() => {
    setLoading(true);
    const unsub = listenSharedEntries(
      khataId,
      myEmail,
      (list) => {
        setEntries(list);
        setLoading(false);
      },
      (err) => {
        console.warn('[SharedKhataDetail] listener error:', err?.message || err);
        setLoading(false);
      }
    );
    return () => unsub && unsub();
  }, [khataId, myEmail]);

  const summary = computeSharedSummary(entries, myEmail);
  const fmt = (n) => `₹${Math.abs(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

  const openAdd = () => {
    setEditingEntry(null);
    setPaidBy(myEmail);
    setSplitType('50-50');
    setAmount('');
    setNote('');
    setDate(getTodayDisplay());
    setModalVisible(true);
  };

  const openEdit = (entry) => {
    setEditingEntry(entry);
    setPaidBy(normalizeEmail(entry.paidBy));
    setSplitType(entry.splitType === 'settlement' ? 'settlement' : (entry.splitType || '50-50'));
    setAmount(String(entry.amount || ''));
    setNote(entry.note || '');
    setDate(entry.date ? toDisplayDate(entry.date) : getTodayDisplay());
    setModalVisible(true);
  };

  const handleSave = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid amount greater than 0.');
      return;
    }
    if (!isValidDate(date)) {
      Alert.alert('Invalid Date', 'Please enter date as DD/MM/YYYY.');
      return;
    }
    const isoDate = toStorageDate(date);
    setSaving(true);
    try {
      if (editingEntry) {
        await updateSharedEntry(
          khataId,
          editingEntry.id,
          { paidBy, amount: amt, splitType, note: note.trim(), date: isoDate },
          user
        );
      } else {
        await addSharedEntry(
          khataId,
          { paidBy, amount: amt, splitType, note: note.trim(), date: isoDate },
          user
        );
      }
      setModalVisible(false);
    } catch (e) {
      Alert.alert('Error', e?.message || 'Could not save entry. Check your internet connection.');
    } finally {
      setSaving(false);
    }
  };

  const handleSettleUp = () => {
    if (Math.abs(summary.netBalance) < 0.01) return;
    const iOwe = summary.netBalance < 0;
    const settleAmt = Math.abs(summary.netBalance);
    const msg = iOwe
      ? `Mark that you paid ${fmt(settleAmt)} to ${friendLabel} to settle up?`
      : `Mark that ${friendLabel} paid you ${fmt(settleAmt)} to settle up?`;

    Alert.alert('Settle Up', msg, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Mark Settled',
        onPress: async () => {
          try {
            await addSharedEntry(
              khataId,
              {
                paidBy: iOwe ? myEmail : friendEmail,
                amount: settleAmt,
                splitType: 'settlement',
                note: 'Settlement',
                date: new Date().toISOString().slice(0, 10),
              },
              user
            );
          } catch (e) {
            Alert.alert('Error', e?.message || 'Could not settle up.');
          }
        },
      },
    ]);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteSharedEntry(khataId, deleteId, myEmail);
    } catch (e) {
      Alert.alert('Error', e?.message || 'Could not delete entry.');
    } finally {
      setDeleteId(null);
    }
  };

  const renderEntry = ({ item }) => {
    const paidByMe = normalizeEmail(item.paidBy) === myEmail;
    const isSettlement = item.splitType === 'settlement';
    const isFull = item.splitType === 'full';
    const amt = parseFloat(item.amount) || 0;
    const impact = isSettlement ? amt : (isFull ? amt : amt / 2);

    const badgeText = isSettlement ? 'Settlement' : (isFull ? 'Full Udhaar' : '50-50 Split');
    const impactText = paidByMe
      ? (isSettlement ? `You paid ${fmt(amt)}` : `+${fmt(impact)} you get`)
      : (isSettlement ? `${friendLabel} paid ${fmt(amt)}` : `-${fmt(impact)} you owe`);

    return (
      <View style={s.entryCard}>
        <View style={[s.entryIcon, { backgroundColor: paidByMe ? 'rgba(22,163,74,0.14)' : 'rgba(220,38,38,0.14)' }]}>
          {isSettlement ? (
            <Handshake size={18} color={paidByMe ? '#16A34A' : '#DC2626'} />
          ) : paidByMe ? (
            <ArrowDownLeft size={18} color="#16A34A" />
          ) : (
            <ArrowUpRight size={18} color="#DC2626" />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <View style={s.entryTop}>
            <Text style={s.entryTitle} numberOfLines={1}>
              {item.note || (isSettlement ? 'Settled Up' : (paidByMe ? 'You paid' : `${friendLabel} paid`))}
            </Text>
            <Text style={s.entryAmt}>{fmt(amt)}</Text>
          </View>
          <View style={s.entryMeta}>
            <Text style={s.entrySub}>
              Paid by <Text style={{ fontWeight: '700', color: dc.text }}>{paidByMe ? 'You' : friendLabel}</Text>
              {' · '}{item.date ? toDisplayDate(item.date) : ''}
            </Text>
          </View>
          <View style={s.entryBottom}>
            <View style={s.typeBadge}>
              <Text style={s.typeBadgeText}>{badgeText}</Text>
            </View>
            <Text style={[s.impactText, { color: paidByMe ? '#16A34A' : '#DC2626' }]}>{impactText}</Text>
          </View>
        </View>
        <View style={s.entryActions}>
          <TouchableOpacity onPress={() => openEdit(item)} style={s.miniBtn}>
            <Edit3 size={15} color={dc.icon('#111216')} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setDeleteId(item.id)} style={s.miniBtn}>
            <Trash2 size={15} color="#DC2626" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const netZero = Math.abs(summary.netBalance) < 0.01;
  const friendOwesMe = summary.netBalance > 0;

  return (
    <SafeAreaView style={s.safe}>
      <ParticleBackground />

      {/* Top Friend Header Bar */}
      <View style={s.topBar}>
        <View style={s.friendAvatar}>
          <Users size={18} color={dc.icon('#111216')} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.friendName} numberOfLines={1}>{friendLabel}</Text>
          <Text style={s.friendEmail} numberOfLines={1}>{friendEmail}</Text>
        </View>
        <TouchableOpacity
          style={[s.addBtn, dc.isDark && { backgroundColor: '#FFFFFF' }]}
          onPress={openAdd}
          activeOpacity={0.85}
        >
          <Plus size={16} color={dc.isDark ? '#111216' : '#FFFFFF'} strokeWidth={2.5} />
          <Text style={[s.addBtnText, dc.isDark && { color: '#111216' }]}>Add</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={entries}
        keyExtractor={(i) => i.id}
        renderItem={renderEntry}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            {/* Live Split Summary Hero */}
            <View style={s.heroCard}>
              <Text style={s.heroLabel}>
                {netZero
                  ? 'ALL SETTLED UP'
                  : friendOwesMe
                    ? `${friendLabel.toUpperCase()} OWES YOU`
                    : `YOU OWE ${friendLabel.toUpperCase()}`}
              </Text>
              <Text style={[s.heroAmt, { color: netZero ? '#FFFFFF' : (friendOwesMe ? '#4ADE80' : '#F87171') }]}>
                {fmt(summary.netBalance)}
              </Text>

              <View style={s.heroGrid}>
                <View style={s.heroStat}>
                  <Text style={s.heroStatLbl}>Total Spend</Text>
                  <Text style={s.heroStatVal}>{fmt(summary.totalExpense)}</Text>
                </View>
                <View style={s.heroDivider} />
                <View style={s.heroStat}>
                  <Text style={s.heroStatLbl}>You Paid</Text>
                  <Text style={s.heroStatVal}>{fmt(summary.myPaid)}</Text>
                </View>
                <View style={s.heroDivider} />
                <View style={s.heroStat}>
                  <Text style={s.heroStatLbl}>{friendLabel.split(' ')[0]} Paid</Text>
                  <Text style={s.heroStatVal}>{fmt(summary.friendPaid)}</Text>
                </View>
              </View>

              {!netZero && (
                <TouchableOpacity style={s.settleBtn} onPress={handleSettleUp} activeOpacity={0.85}>
                  <CheckCircle2 size={16} color="#111216" />
                  <Text style={s.settleBtnText}>Settle Up ({fmt(summary.netBalance)})</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={s.secRow}>
              <Text style={s.secTitle}>SHARED ENTRIES (LIVE SYNC)</Text>
              <Text style={s.secCount}>{entries.length}</Text>
            </View>
          </>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={dc.icon('#111216')} style={{ marginTop: 36 }} />
          ) : (
            <View style={s.emptyBox}>
              <Handshake size={40} color={dc.muted} style={{ marginBottom: 10 }} />
              <Text style={s.emptyTitle}>No shared entries yet</Text>
              <Text style={s.emptySub}>
                Tap "+ Add" to record a 50-50 split or udhaar. Both of you see updates live!
              </Text>
            </View>
          )
        }
        ListFooterComponent={<SecurityFooter style={{ marginTop: 28 }} />}
      />

      {/* Add / Edit Entry Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={() => !saving && setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={[s.overlay, Platform.OS === 'android' && keyboardHeight > 0 && { paddingBottom: keyboardHeight }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => !saving && setModalVisible(false)} />
          <View style={s.sheet}>
            <View style={s.sheetHead}>
              <Text style={s.sheetTitle}>{editingEntry ? 'Edit Shared Entry' : 'Add Shared Expense'}</Text>
              <TouchableOpacity onPress={() => !saving && setModalVisible(false)}>
                <X size={22} color={dc.icon('#111216')} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={s.label}>AMOUNT (₹) *</Text>
              <TextInput
                style={s.input}
                value={amount}
                onChangeText={setAmount}
                placeholder="e.g. 1000"
                placeholderTextColor={dc.placeholder}
                keyboardType="numeric"
              />

              <Text style={s.label}>WHO PAID?</Text>
              <View style={s.toggleRow}>
                <TouchableOpacity
                  style={[s.toggleBtn, paidBy === myEmail && s.toggleBtnOn, paidBy === myEmail && dc.isDark && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }]}
                  onPress={() => setPaidBy(myEmail)}
                >
                  <Text style={[s.toggleTxt, paidBy === myEmail && s.toggleTxtOn, paidBy === myEmail && dc.isDark && { color: '#111216' }]}>You</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.toggleBtn, paidBy === friendEmail && s.toggleBtnOn, paidBy === friendEmail && dc.isDark && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }]}
                  onPress={() => setPaidBy(friendEmail)}
                >
                  <Text style={[s.toggleTxt, paidBy === friendEmail && s.toggleTxtOn, paidBy === friendEmail && dc.isDark && { color: '#111216' }]} numberOfLines={1}>
                    {friendLabel}
                  </Text>
                </TouchableOpacity>
              </View>

              {splitType !== 'settlement' && (
                <>
                  <Text style={s.label}>SPLIT TYPE</Text>
                  <View style={s.toggleRow}>
                    <TouchableOpacity
                      style={[s.toggleBtn, splitType === '50-50' && s.toggleBtnOn, splitType === '50-50' && dc.isDark && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }]}
                      onPress={() => setSplitType('50-50')}
                    >
                      <Text style={[s.toggleTxt, splitType === '50-50' && s.toggleTxtOn, splitType === '50-50' && dc.isDark && { color: '#111216' }]}>50-50 Split</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[s.toggleBtn, splitType === 'full' && s.toggleBtnOn, splitType === 'full' && dc.isDark && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }]}
                      onPress={() => setSplitType('full')}
                    >
                      <Text style={[s.toggleTxt, splitType === 'full' && s.toggleTxtOn, splitType === 'full' && dc.isDark && { color: '#111216' }]}>Full Udhaar</Text>
                    </TouchableOpacity>
                  </View>
                  {Number(amount) > 0 && (
                    <Text style={s.previewHint}>
                      {splitType === '50-50'
                        ? `50-50: ${paidBy === myEmail ? `${friendLabel} owes you` : `You owe ${friendLabel}`} ${fmt(Number(amount) / 2)}`
                        : `Full: ${paidBy === myEmail ? `${friendLabel} owes you` : `You owe ${friendLabel}`} ${fmt(Number(amount))}`}
                    </Text>
                  )}
                </>
              )}

              <Text style={s.label}>NOTE / PURPOSE</Text>
              <TextInput
                style={s.input}
                value={note}
                onChangeText={setNote}
                placeholder="e.g. Dinner, Movie tickets, Petrol..."
                placeholderTextColor={dc.placeholder}
              />

              <Text style={s.label}>DATE (DD/MM/YYYY)</Text>
              <TextInput
                style={s.input}
                value={date}
                onChangeText={(t) => setDate(formatDateInput(t))}
                placeholder="DD/MM/YYYY"
                placeholderTextColor={dc.placeholder}
                keyboardType="numeric"
                maxLength={10}
              />

              <TouchableOpacity
                style={[s.saveBtn, dc.isDark && { backgroundColor: '#FFFFFF' }, saving && { opacity: 0.6 }]}
                onPress={handleSave}
                disabled={saving}
              >
                <Text style={[s.saveBtnText, dc.isDark && { color: '#111216' }]}>
                  {saving ? 'Syncing...' : editingEntry ? 'Update Entry' : 'Save Shared Entry'}
                </Text>
              </TouchableOpacity>
              <View style={{ height: 12 }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete Confirm */}
      <Modal visible={!!deleteId} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setDeleteId(null)}>
        <View style={s.alertOverlay}>
          <View style={s.alertBox}>
            <Text style={s.alertTitle}>Delete Entry?</Text>
            <Text style={s.alertMsg}>This entry will be removed for both you and {friendLabel}.</Text>
            <View style={s.alertBtns}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setDeleteId(null)}>
                <Text style={s.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.delBtn} onPress={confirmDelete}>
                <Text style={s.delBtnText}>Delete</Text>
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
  topBar: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  friendAvatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#F2F2F7',
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E5E7EB',
  },
  friendName: { fontSize: 16, fontWeight: '800', color: '#111216' },
  friendEmail: { fontSize: 12, color: '#6B7280' },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#111216', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  list: { padding: 16, paddingBottom: 60 },

  heroCard: {
    backgroundColor: '#111216', borderRadius: 20, padding: 20, alignItems: 'center', marginBottom: 18,
  },
  heroLabel: { color: '#9CA3AF', fontSize: 11, fontWeight: '800', letterSpacing: 1.4, marginBottom: 6 },
  heroAmt: { fontSize: 34, fontWeight: '800', color: '#FFFFFF', marginBottom: 16 },
  heroGrid: { flexDirection: 'row', alignItems: 'center', width: '100%', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)', paddingTop: 14 },
  heroStat: { flex: 1, alignItems: 'center' },
  heroStatLbl: { color: '#9CA3AF', fontSize: 11, fontWeight: '600', marginBottom: 3 },
  heroStatVal: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800' },
  heroDivider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.14)' },
  settleBtn: {
    marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#FFFFFF', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999,
  },
  settleBtnText: { color: '#111216', fontWeight: '800', fontSize: 13 },

  secRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  secTitle: { fontSize: 11, fontWeight: '800', color: '#6B7280', letterSpacing: 1.2 },
  secCount: { fontSize: 11.5, fontWeight: '700', color: '#6B7280' },

  entryCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB',
    padding: 13, marginBottom: 10,
  },
  entryIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  entryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  entryTitle: { flex: 1, fontSize: 14.5, fontWeight: '700', color: '#111216' },
  entryAmt: { fontSize: 15, fontWeight: '800', color: '#111216' },
  entryMeta: { marginTop: 2 },
  entrySub: { fontSize: 12, color: '#6B7280' },
  entryBottom: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  typeBadge: { backgroundColor: '#F2F2F7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: '#E5E7EB' },
  typeBadgeText: { fontSize: 10.5, fontWeight: '700', color: '#6B7280' },
  impactText: { fontSize: 11.5, fontWeight: '700' },
  entryActions: { gap: 4 },
  miniBtn: { padding: 6 },

  emptyBox: { alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', padding: 30 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#111216', marginBottom: 5 },
  emptySub: { fontSize: 13, color: '#6B7280', textAlign: 'center', lineHeight: 19 },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '88%' },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: '#111216' },
  label: { fontSize: 11, fontWeight: '800', color: '#6B7280', letterSpacing: 1.1, marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#111216',
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  toggleRow: { flexDirection: 'row', gap: 10 },
  toggleBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 12,
    borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7',
  },
  toggleBtnOn: { backgroundColor: '#111216', borderColor: '#111216' },
  toggleTxt: { fontSize: 13.5, fontWeight: '700', color: '#6B7280' },
  toggleTxtOn: { color: '#FFFFFF' },
  previewHint: { fontSize: 12.5, color: '#16A34A', fontWeight: '700', marginTop: 8 },
  saveBtn: { backgroundColor: '#111216', paddingVertical: 15, borderRadius: 13, alignItems: 'center', marginTop: 22 },
  saveBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15.5 },

  alertOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 24 },
  alertBox: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 22, borderWidth: 1, borderColor: '#E5E7EB' },
  alertTitle: { fontSize: 18, fontWeight: '800', color: '#111216', marginBottom: 8 },
  alertMsg: { fontSize: 14, color: '#6B7280', lineHeight: 20, marginBottom: 20 },
  alertBtns: { flexDirection: 'row', gap: 12 },
  cancelBtn: { flex: 1, paddingVertical: 13, borderRadius: 12, backgroundColor: '#F2F2F7', alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  cancelBtnText: { color: '#111216', fontWeight: '700' },
  delBtn: { flex: 1, paddingVertical: 13, borderRadius: 12, backgroundColor: '#DC2626', alignItems: 'center' },
  delBtnText: { color: '#FFFFFF', fontWeight: '700' },
});

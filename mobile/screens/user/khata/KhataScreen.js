import React, { useState, useEffect, useContext, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Modal, SafeAreaView, KeyboardAvoidingView, Platform, ScrollView, Alert, FlatList, Share } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { AuthContext } from '../../../context/AuthContext';
import { PAYMENT_CONFIG } from '../../../config/paymentConfig';
import { getKhataContacts, addKhataContact, deleteKhataContact, getKhataBalance } from '../../../services/personalDataService';
import SecurityFooter from '../../../components/SecurityFooter';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import { useThemedStyles, useDarkColors } from '../../../utils/useThemedStyles';
import { BookOpen, Users, CheckCircle2, Trash2, Plus, X, UserPlus, ArrowUpRight, ArrowDownLeft, ChevronRight, Mail, Share2, Clock } from 'lucide-react-native';
import {
  listenSharedKhatas,
  sendSharedKhataInvite,
  acceptSharedKhataInvite,
  declineSharedKhataInvite,
  getKhataNetForUser,
} from '../../../services/sharedKhataService';

export default function KhataScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const { user } = useContext(AuthContext);
  const activeUserId = user?.user_id || user?.id || user?.email || 'default_user';
  
  const [contacts, setContacts] = useState([]);
  const [deleteId, setDeleteId] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const keyboardHeight = useKeyboardHeight();

  // Shared 1-to-1 Khata state
  const [activeTab, setActiveTab] = useState('personal'); // 'personal' | 'shared'
  const [sharedData, setSharedData] = useState({ active: [], incoming: [], sent: [] });
  const [inviteModal, setInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    if (!user?.email) return;
    const unsub = listenSharedKhatas(
      user.email,
      (data) => setSharedData(data),
      (err) => console.warn('[KhataScreen] shared listener error:', err?.message || err)
    );
    return () => unsub && unsub();
  }, [user?.email]);

  const handleSendInvite = async () => {
    setInviting(true);
    try {
      await sendSharedKhataInvite(user, inviteEmail, inviteName);
      setInviteModal(false);
      setInviteEmail('');
      setInviteName('');
      Alert.alert(
        'Invite Sent!',
        'Ask your friend to open ChronaBook and sign in with that same Email ID. They will see Accept / Decline inside Khata Book → Shared.'
      );
    } catch (e) {
      Alert.alert('Could Not Send Invite', e?.message || 'Please check the email and try again.');
    } finally {
      setInviting(false);
    }
  };

  const handleShareAppLink = async () => {
    try {
      const portalUrl = PAYMENT_CONFIG.vercelBaseUrl || 'https://chronabook-app-vercel-web.vercel.app';
      await Share.share({
        message: `Join me on ChronaBook so we can track our 50-50 shared expenses live! Download here: ${portalUrl}`,
      });
    } catch {}
  };

  const handleAcceptInvite = async (item) => {
    try {
      await acceptSharedKhataInvite(item.id, user);
    } catch (e) {
      Alert.alert('Error', e?.message || 'Could not accept invite.');
    }
  };

  const handleDeclineInvite = async (item) => {
    try {
      await declineSharedKhataInvite(item.id, user?.email);
    } catch (e) {
      Alert.alert('Error', e?.message || 'Could not decline invite.');
    }
  };

  const handleDeleteSharedKhata = (k) => {
    Alert.alert(
      'Delete Shared Khata?',
      `This will permanently delete your shared khata and all entries with ${k.otherName || k.otherEmail} for both of you.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await declineSharedKhataInvite(k.id, user?.email);
            } catch (e) {
              Alert.alert('Error', e?.message || 'Could not delete shared khata.');
            }
          },
        },
      ]
    );
  };

  const load = useCallback(async () => {
    try {
      const data = await getKhataContacts(activeUserId);
      setContacts(Array.isArray(data) ? data : []);
    } catch (e) {
      console.warn('[KhataScreen] load error:', e);
      setContacts([]);
    }
  }, [activeUserId]);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleAdd = async () => {
    const trimmed = (name || '').trim();
    if (!trimmed) {
      if (Platform.OS === 'web') window.alert('Please enter a contact name.');
      else Alert.alert('Contact Name Required', 'Please enter a person or business name.');
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      await addKhataContact(activeUserId, trimmed);
      setName('');
      setModalVisible(false);
      await load();
    } catch (e) {
      console.warn('[KhataScreen] handleAdd error:', e);
      if (Platform.OS === 'web') window.alert('Failed to save contact.');
      else Alert.alert('Error', 'Failed to save contact. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteKhataContact(activeUserId, deleteId);
      setDeleteId(null);
      await load();
    } catch (e) {
      console.warn('[KhataScreen] delete error:', e);
    }
  };

  const totalBalance = contacts.reduce((sum, c) => sum + getKhataBalance(c), 0);

  const renderContactCard = (item) => {
    const bal = getKhataBalance(item);
    const isPositive = bal >= 0;
    const isZero = bal === 0;
    const initial = (item.name && item.name.length > 0) ? item.name[0].toUpperCase() : '?';
    const entryCount = Array.isArray(item.entries) ? item.entries.length : 0;

    return (
      <TouchableOpacity 
        key={item.id}
        style={s.card} 
        onPress={() => navigation.navigate('KhataContact', { contactId: item.id, userId: activeUserId })} 
        activeOpacity={0.78}
      >
        <View style={s.contactAvatar}>
          <Text style={s.contactInitial}>{initial}</Text>
        </View>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={s.contactName} numberOfLines={1}>{item.name}</Text>
          <Text style={s.entryCount}>{entryCount} {entryCount === 1 ? 'transaction' : 'transactions'}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', marginRight: 10 }}>
          <Text style={[s.balance, { color: isZero ? C.textSecondary : isPositive ? C.success : C.error }]}>
            {isZero ? '' : (isPositive ? '+' : '-')}₹{Math.abs(bal).toLocaleString('en-IN')}
          </Text>
          <Text style={s.balanceLabel}>{isZero ? 'Settled' : (isPositive ? 'will receive' : 'will give')}</Text>
        </View>
        <TouchableOpacity 
          onPress={() => setDeleteId(item.id)} 
          style={s.deleteBtn}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Trash2 size={18} color="rgba(239, 68, 68, 0.75)" />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={s.safe}>
      <ParticleBackground />
      
      {/* Sleek Action Bar */}
      <View style={s.actionBar}>
        <View style={{ flex: 1 }}>
          <Text style={s.actionTitle}>{activeTab === 'shared' ? 'Shared Khata' : 'Khata Ledger'}</Text>
          <Text style={s.actionSub}>
            {activeTab === 'shared' ? '1-to-1 live split with friends' : 'Personal & Business accounts'}
          </Text>
        </View>
        <TouchableOpacity 
          style={[s.addBtn, dc.isDark && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }]} 
          onPress={() => activeTab === 'shared' ? setInviteModal(true) : setModalVisible(true)}
          activeOpacity={0.82}
        >
          <UserPlus size={15} color={dc.isDark ? '#111216' : '#FFFFFF'} strokeWidth={2.4} style={{ marginRight: 6 }} />
          <Text style={[s.addBtnText, dc.isDark && { color: '#111216' }]}>
            {activeTab === 'shared' ? 'Invite Friend' : 'Add Person'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Personal | Shared Segmented Tabs */}
      <View style={s.modeBar}>
        <TouchableOpacity
          style={[s.modeTab, activeTab === 'personal' && s.modeTabOn, activeTab === 'personal' && dc.isDark && { backgroundColor: '#FFFFFF' }]}
          onPress={() => setActiveTab('personal')}
          activeOpacity={0.8}
        >
          <Text style={[s.modeTabText, activeTab === 'personal' && s.modeTabTextOn, activeTab === 'personal' && dc.isDark && { color: '#111216' }]}>
            Personal
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.modeTab, activeTab === 'shared' && s.modeTabOn, activeTab === 'shared' && dc.isDark && { backgroundColor: '#FFFFFF' }]}
          onPress={() => setActiveTab('shared')}
          activeOpacity={0.8}
        >
          <Text style={[s.modeTabText, activeTab === 'shared' && s.modeTabTextOn, activeTab === 'shared' && dc.isDark && { color: '#111216' }]}>
            Shared {sharedData.incoming.length > 0 ? `(${sharedData.incoming.length})` : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'shared' ? (
        <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={{ padding: 16 }}>
            {/* Incoming Invites */}
            {sharedData.incoming.length > 0 && (
              <View style={{ marginBottom: 18 }}>
                <View style={s.sectionHeaderRow}>
                  <Text style={s.sectionTitle}>PENDING REQUESTS</Text>
                  <View style={s.badgePill}><Text style={s.badgePillText}>{sharedData.incoming.length}</Text></View>
                </View>
                {sharedData.incoming.map((inv) => (
                  <View key={inv.id} style={s.sharedCard}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                      <View style={s.sharedIconWrap}><Mail size={18} color={dc.icon('#111216')} /></View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.sharedName}>{inv.otherName}</Text>
                        <Text style={s.sharedEmail} numberOfLines={1}>{inv.otherEmail}</Text>
                      </View>
                    </View>
                    <Text style={s.sharedHint}>Wants to start a private 1-to-1 Shared Khata with you.</Text>
                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                      <TouchableOpacity style={s.alertCancel} onPress={() => handleDeclineInvite(inv)}>
                        <Text style={s.alertCancelText}>Decline</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[s.acceptBtn, dc.isDark && { backgroundColor: '#FFFFFF' }]}
                        onPress={() => handleAcceptInvite(inv)}
                      >
                        <Text style={[s.acceptBtnText, dc.isDark && { color: '#111216' }]}>Accept</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* Active 1-to-1 Shared Khatas */}
            <View style={s.sectionHeaderRow}>
              <Text style={s.sectionTitle}>SHARED FRIENDS</Text>
              <View style={s.badgePill}><Text style={s.badgePillText}>{sharedData.active.length}</Text></View>
            </View>
            {sharedData.active.length === 0 ? (
              <View style={s.emptyContainer}>
                <View style={s.emptyIconCircle}>
                  <Users size={32} color={dc.icon('#111216')} />
                </View>
                <Text style={s.emptyText}>No shared khatas yet</Text>
                <Text style={s.emptySub}>
                  Tap "+ Invite Friend" and enter their Email ID to track 50-50 expenses live. Only you two can see it!
                </Text>
                <TouchableOpacity style={s.shareAppBtn} onPress={handleShareAppLink}>
                  <Share2 size={15} color={dc.icon('#111216')} />
                  <Text style={s.shareAppBtnText}>Share App Link on WhatsApp</Text>
                </TouchableOpacity>
              </View>
            ) : (
              sharedData.active.map((k) => {
                const net = getKhataNetForUser(k, user?.email);
                const settled = Math.abs(net) < 0.01;
                return (
                  <TouchableOpacity
                    key={k.id}
                    style={s.sharedCardRow}
                    activeOpacity={0.8}
                    onPress={() => navigation.navigate('SharedKhataDetail', {
                      khataId: k.id,
                      otherEmail: k.otherEmail,
                      otherName: k.otherName,
                    })}
                  >
                    <View style={s.sharedIconWrap}><Users size={18} color={dc.icon('#111216')} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.sharedName} numberOfLines={1}>{k.otherName}</Text>
                      <Text style={s.sharedEmail} numberOfLines={1}>{k.otherEmail}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', marginRight: 4 }}>
                      <Text style={[s.sharedNet, { color: settled ? dc.muted : (net > 0 ? '#16A34A' : '#DC2626') }]}>
                        {settled ? 'Settled' : `₹${Math.abs(net).toLocaleString('en-IN')}`}
                      </Text>
                      {!settled && (
                        <Text style={s.sharedNetSub}>{net > 0 ? 'you get' : 'you owe'}</Text>
                      )}
                    </View>
                    <TouchableOpacity
                      onPress={(e) => {
                        e?.stopPropagation?.();
                        handleDeleteSharedKhata(k);
                      }}
                      style={{ padding: 6 }}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Trash2 size={16} color="#DC2626" />
                    </TouchableOpacity>
                    <ChevronRight size={16} color={dc.muted} />
                  </TouchableOpacity>
                );
              })
            )}

            {/* Sent Invites */}
            {sharedData.sent.length > 0 && (
              <View style={{ marginTop: 18 }}>
                <View style={s.sectionHeaderRow}>
                  <Text style={s.sectionTitle}>SENT INVITES (WAITING)</Text>
                  <View style={s.badgePill}><Text style={s.badgePillText}>{sharedData.sent.length}</Text></View>
                </View>
                {sharedData.sent.map((inv) => (
                  <View key={inv.id} style={s.sharedCardRow}>
                    <View style={s.sharedIconWrap}><Clock size={17} color={dc.muted} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.sharedName} numberOfLines={1}>{inv.otherName}</Text>
                      <Text style={s.sharedEmail} numberOfLines={1}>{inv.otherEmail} · Pending</Text>
                    </View>
                    <TouchableOpacity onPress={() => handleDeclineInvite(inv)} style={{ padding: 6 }}>
                      <Trash2 size={16} color="#DC2626" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>
          <SecurityFooter style={{ marginTop: 24 }} />
        </ScrollView>
      ) : (
      <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Total Net Balance Hero Card */}
        <View style={s.totalCard}>
          <Text style={s.totalLabel}>NET BALANCE</Text>
          <Text style={[s.totalAmount, { color: totalBalance === 0 ? '#FFFFFF' : totalBalance > 0 ? '#4ADE80' : '#F87171' }]}>
            {totalBalance === 0 ? '' : (totalBalance > 0 ? '+' : '-')}₹{Math.abs(totalBalance).toLocaleString('en-IN')}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
            {totalBalance === 0 ? (
              <CheckCircle2 size={16} color="#9CA3AF" style={{ marginRight: 6 }} />
            ) : totalBalance > 0 ? (
              <ArrowDownLeft size={16} color="#4ADE80" style={{ marginRight: 6 }} />
            ) : (
              <ArrowUpRight size={16} color="#F87171" style={{ marginRight: 6 }} />
            )}
            <Text style={s.totalSub}>
              {totalBalance === 0 ? 'All accounts fully settled' : totalBalance > 0 ? 'Overall you will receive' : 'Overall you will give'}
            </Text>
          </View>
        </View>

        {/* Contacts Section */}
        <View style={{ paddingHorizontal: 16, marginTop: 6 }}>
          <View style={s.sectionHeaderRow}>
            <Text style={s.sectionTitle}>CONTACTS</Text>
            <View style={s.badgePill}>
              <Text style={s.badgePillText}>{contacts.length}</Text>
            </View>
          </View>

          {contacts.length === 0 ? (
            <View style={s.emptyContainer}>
              <View style={s.emptyIconCircle}>
                <Users size={36} color={C.gold} />
              </View>
              <Text style={s.emptyText}>No contacts added yet</Text>
              <Text style={s.emptySub}>Tap "+ Add Person" above to create your first ledger entry.</Text>
            </View>
          ) : (
            contacts.map(renderContactCard)
          )}
        </View>

        <SecurityFooter style={{ marginTop: 36 }} />
      </ScrollView>
      )}

      {/* Invite Friend Modal (1-to-1 Shared Khata via Email ID) */}
      <Modal
        visible={inviteModal}
        animationType="fade"
        transparent
        statusBarTranslucent
        onRequestClose={() => { if (!inviting) setInviteModal(false); }}
      >
        <KeyboardAvoidingView
          style={[s.modalOverlay, Platform.OS === 'android' && keyboardHeight > 0 && { paddingBottom: keyboardHeight }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => { if (!inviting) setInviteModal(false); }}
          />
          <View style={s.modalContent}>
            <View style={s.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={s.modalIconWrap}>
                  <Mail size={18} color={dc.icon('#111216')} />
                </View>
                <Text style={s.modalTitle}>Invite Friend</Text>
              </View>
              <TouchableOpacity onPress={() => { if (!inviting) setInviteModal(false); }} style={{ padding: 6 }}>
                <X size={20} color={dc.muted} />
              </TouchableOpacity>
            </View>

            <Text style={s.label}>FRIEND'S GOOGLE EMAIL ID *</Text>
            <TextInput
              style={s.input}
              placeholderTextColor={dc.placeholder}
              value={inviteEmail}
              onChangeText={setInviteEmail}
              placeholder="viratkohli@gmail.com"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              editable={!inviting}
            />

            <Text style={s.label}>NICKNAME (OPTIONAL)</Text>
            <TextInput
              style={s.input}
              placeholderTextColor={dc.placeholder}
              value={inviteName}
              onChangeText={setInviteName}
              placeholder="Virat"
              editable={!inviting}
            />

            <TouchableOpacity
              style={[s.saveBtn, dc.isDark && { backgroundColor: '#FFFFFF' }, inviting && { opacity: 0.7 }]}
              onPress={handleSendInvite}
              disabled={inviting}
              activeOpacity={0.82}
            >
              <Text style={[s.saveBtnText, dc.isDark && { color: '#111216' }]}>
                {inviting ? 'Sending Invite...' : 'Send Invite'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={[s.shareAppBtn, { marginTop: 12, justifyContent: 'center' }]} onPress={handleShareAppLink}>
              <Share2 size={15} color={dc.icon('#111216')} />
              <Text style={s.shareAppBtnText}>Share App Link on WhatsApp</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Add Contact Modal - Non-freezing, Clean Overlay */}
      <Modal 
        visible={modalVisible} 
        animationType="fade" 
        transparent 
        statusBarTranslucent
        onRequestClose={() => { if (!saving) setModalVisible(false); }}
      >
        <KeyboardAvoidingView 
          style={[s.modalOverlay, Platform.OS === 'android' && keyboardHeight > 0 && { paddingBottom: keyboardHeight }]} 
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <TouchableOpacity 
            style={StyleSheet.absoluteFill} 
            activeOpacity={1} 
            onPress={() => { if (!saving) setModalVisible(false); }} 
          />
          <View style={s.modalContent}>
            <View style={s.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={s.modalIconWrap}>
                  <UserPlus size={18} color={dc.icon('#111216')} />
                </View>
                <Text style={s.modalTitle}>Add Contact</Text>
              </View>
              <TouchableOpacity 
                onPress={() => { if (!saving) setModalVisible(false); }}
                style={{ padding: 6 }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={20} color={C.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={s.label}>PERSON OR BUSINESS NAME *</Text>
            <TextInput 
              style={s.input} 
              placeholderTextColor={C.textMuted} 
              value={name} 
              onChangeText={setName} 
              placeholder="e.g. Rahul Sharma" 
              editable={!saving}
            />

            <TouchableOpacity 
              style={[s.saveBtn, dc.isDark && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }, saving && { opacity: 0.7 }]} 
              onPress={handleAdd}
              disabled={saving}
              activeOpacity={0.82}
            >
              <Text style={[s.saveBtnText, dc.isDark && { color: '#111216' }]}>{saving ? 'Saving Contact...' : 'Save Contact'}</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal 
        visible={!!deleteId} 
        animationType="fade" 
        transparent
        onRequestClose={() => setDeleteId(null)}
      >
        <View style={s.alertOverlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setDeleteId(null)} />
          <View style={s.alertBox}>
            <Text style={s.alertTitle}>Delete Contact</Text>
            <Text style={s.alertMessage}>Are you sure you want to permanently delete this contact and all their ledger entries?</Text>
            <View style={s.alertBtns}>
              <TouchableOpacity style={s.alertCancel} onPress={() => setDeleteId(null)} activeOpacity={0.8}>
                <Text style={s.alertCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.alertDelete} onPress={confirmDelete} activeOpacity={0.8}>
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
  actionBar: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    paddingHorizontal: 20, 
    paddingVertical: 14, 
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1, 
    borderBottomColor: 'rgba(0, 0, 0, 0.06)' 
  },
  actionTitle: { color: '#111216', fontSize: 18, fontWeight: '800', letterSpacing: -0.2 },
  actionSub: { color: '#6E6E73', fontSize: 12, marginTop: 2 },
  addBtn: { 
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111216', 
    paddingHorizontal: 16, 
    paddingVertical: 9, 
    borderRadius: 20, 
  },
  addBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  scrollContent: { paddingBottom: 100 },
  totalCard: { 
    margin: 16, 
    padding: 22, 
    borderRadius: 20, 
    backgroundColor: '#111216', 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 5,
    alignItems: 'center' 
  },
  totalLabel: { color: '#9CA3AF', fontSize: 11, letterSpacing: 1.8, fontWeight: '800', textTransform: 'uppercase', marginBottom: 8 },
  totalAmount: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  totalSub: { color: '#D1D5DB', fontSize: 13, fontWeight: '500' },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, paddingHorizontal: 4 },
  sectionTitle: { color: '#6E6E73', fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1.8 },
  badgePill: { backgroundColor: '#E5E7EB', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  badgePillText: { color: '#111216', fontSize: 11, fontWeight: '700' },
  card: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#FFFFFF', 
    padding: 14, 
    borderRadius: 16, 
    marginBottom: 10, 
    borderWidth: 1, 
    borderColor: 'rgba(0, 0, 0, 0.06)',
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, 
    shadowRadius: 8, 
    elevation: 2,
  },
  contactAvatar: { 
    width: 44, 
    height: 44, 
    borderRadius: 13, 
    backgroundColor: '#111216', 
    alignItems: 'center', 
    justifyContent: 'center' 
  },
  contactInitial: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  contactName: { color: '#111216', fontSize: 16, fontWeight: '700' },
  entryCount: { color: '#6E6E73', fontSize: 12, marginTop: 2 },
  balance: { fontSize: 15, fontWeight: '800' },
  balanceLabel: { color: '#6E6E73', fontSize: 11, marginTop: 2 },
  deleteBtn: { padding: 8, marginLeft: 2 },
  emptyContainer: { 
    alignItems: 'center', 
    justifyContent: 'center', 
    paddingVertical: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.06)',
    marginTop: 8,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyText: { color: '#111216', fontSize: 17, fontWeight: '700', marginBottom: 6 },
  emptySub: { color: '#6E6E73', fontSize: 13, textAlign: 'center', paddingHorizontal: 32, lineHeight: 18 },
  modalOverlay: { 
    flex: 1, 
    backgroundColor: 'rgba(0,0,0,0.45)', 
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalContent: { 
    backgroundColor: '#FFFFFF', 
    padding: 24, 
    borderRadius: 22, 
    borderWidth: 1, 
    borderColor: 'rgba(0, 0, 0, 0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 8,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalIconWrap: { width: 32, height: 32, borderRadius: 9, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  modalTitle: { color: '#111216', fontSize: 19, fontWeight: '800' },
  label: { color: '#4B5563', marginBottom: 8, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  input: { 
    backgroundColor: '#F2F2F7', 
    borderWidth: 1, 
    borderColor: 'rgba(0, 0, 0, 0.08)', 
    borderRadius: 14, 
    color: '#111216', 
    paddingHorizontal: 16, 
    paddingVertical: 14,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 22, 
    outlineStyle: 'none' 
  },
  saveBtn: { 
    backgroundColor: '#111216', 
    paddingVertical: 15, 
    borderRadius: 14, 
    alignItems: 'center', 
  },
  saveBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  alertOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  alertBox: { 
    backgroundColor: '#FFFFFF', 
    width: '100%', 
    borderRadius: 22, 
    padding: 24, 
    borderWidth: 1, 
    borderColor: 'rgba(0, 0, 0, 0.08)' 
  },
  alertTitle: { fontSize: 19, fontWeight: '800', color: '#111216', marginBottom: 10 },
  alertMessage: { fontSize: 14, color: '#4B5563', marginBottom: 22, lineHeight: 22 },
  alertBtns: { flexDirection: 'row', gap: 12 },
  alertCancel: { flex: 1, paddingVertical: 13, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(0, 0, 0, 0.12)', alignItems: 'center', backgroundColor: '#F2F2F7' },
  alertCancelText: { color: '#111216', fontWeight: '700' },
  alertDelete: { flex: 1, backgroundColor: '#DC2626', paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
  alertDeleteText: { color: '#FFFFFF', fontWeight: '700' },
  modeBar: {
    flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 10,
    backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  modeTab: {
    flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 12,
    backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB',
  },
  modeTabOn: { backgroundColor: '#111216', borderColor: '#111216' },
  modeTabText: { fontSize: 13.5, fontWeight: '700', color: '#6B7280' },
  modeTabTextOn: { color: '#FFFFFF' },
  sharedCard: {
    backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB',
    padding: 15, marginBottom: 10,
  },
  sharedCardRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB',
    padding: 14, marginBottom: 10,
  },
  sharedIconWrap: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: '#F2F2F7',
    alignItems: 'center', justifyContent: 'center', marginRight: 10, borderWidth: 1, borderColor: '#E5E7EB',
  },
  sharedName: { fontSize: 15, fontWeight: '700', color: '#111216' },
  sharedEmail: { fontSize: 12, color: '#6B7280', marginTop: 1 },
  sharedHint: { fontSize: 13, color: '#6B7280', lineHeight: 18 },
  sharedNet: { fontSize: 14.5, fontWeight: '800' },
  sharedNetSub: { fontSize: 10.5, color: '#6B7280', fontWeight: '600' },
  acceptBtn: { flex: 1, paddingVertical: 13, borderRadius: 12, backgroundColor: '#111216', alignItems: 'center' },
  acceptBtnText: { color: '#FFFFFF', fontWeight: '700' },
  shareAppBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16,
    backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB',
    paddingHorizontal: 16, paddingVertical: 11, borderRadius: 12,
  },
  shareAppBtnText: { fontSize: 13, fontWeight: '700', color: '#111216' },
});

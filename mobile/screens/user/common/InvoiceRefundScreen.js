import React, { useContext, useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  RefreshControl,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { ReceiptText, MessageSquare, RotateCcw, CheckCircle2, Clock, XCircle, Send, X } from 'lucide-react-native';
import ParticleBackground from '../../../components/ParticleBackground';
import SecurityFooter from '../../../components/SecurityFooter';
import { C } from '../../../constants/theme';
import { AuthContext } from '../../../context/AuthContext';
import { PAYMENT_CONFIG } from '../../../config/paymentConfig';
import {
  getCachedInvoices,
  syncEntitlementAndInvoices,
  submitRefundRequest,
} from '../../../services/paymentService';

const STATUS_STYLE = {
  PAID: { bg: 'rgba(52, 199, 89, 0.14)', border: 'rgba(52, 199, 89, 0.35)', text: '#34C759' },
  PENDING: { bg: 'rgba(255, 159, 10, 0.14)', border: 'rgba(255, 159, 10, 0.35)', text: '#FF9F0A' },
  REFUNDED: { bg: 'rgba(10, 132, 255, 0.14)', border: 'rgba(10, 132, 255, 0.35)', text: '#0A84FF' },
  FAILED: { bg: 'rgba(255, 59, 48, 0.14)', border: 'rgba(255, 59, 48, 0.35)', text: '#FF3B30' },
  EXPIRED: { bg: 'rgba(255, 59, 48, 0.14)', border: 'rgba(255, 59, 48, 0.35)', text: '#FF3B30' },
};

export default function InvoiceRefundScreen({ navigation }) {
  const { user, refreshEntitlement } = useContext(AuthContext);
  const cacheKey = String(user?.email || user?.user_id || '').toLowerCase().trim();

  const [invoices, setInvoices] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [ticketModalOrder, setTicketModalOrder] = useState(null);
  const [reasonText, setReasonText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Frame-1 instant hydrate from local cache, then async sync
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      const cached = await getCachedInvoices(cacheKey);
      if (mounted && cached.length > 0) setInvoices(cached);
      const synced = await syncEntitlementAndInvoices(user);
      if (mounted && Array.isArray(synced?.invoices)) {
        setInvoices(synced.invoices);
      }
      if (refreshEntitlement) refreshEntitlement();
    };
    if (cacheKey) init();
    return () => { mounted = false; };
  }, [cacheKey]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const synced = await syncEntitlementAndInvoices(user);
      if (Array.isArray(synced?.invoices)) setInvoices(synced.invoices);
      if (refreshEntitlement) await refreshEntitlement();
    } finally {
      setRefreshing(false);
    }
  }, [user, refreshEntitlement]);

  const isWithin7Days = (inv) => {
    const dt = inv.paymentTime || inv.createdAt;
    if (!dt) return true;
    const ageMs = Date.now() - new Date(dt).getTime();
    return ageMs <= PAYMENT_CONFIG.refundWindowDays * 24 * 60 * 60 * 1000;
  };

  const handleSubmitTicket = async () => {
    if (!ticketModalOrder) return;
    if (!reasonText.trim() || reasonText.trim().length < 5) {
      Alert.alert('Details Required', 'Please briefly explain your refund reason or support message.');
      return;
    }

    setSubmitting(true);
    try {
      const hasTicket = Boolean(ticketModalOrder.refundTicket || ticketModalOrder.refundRequestStatus);
      await submitRefundRequest({
        orderId: ticketModalOrder.orderId,
        reason: hasTicket ? undefined : reasonText.trim(),
        message: reasonText.trim(),
        email: user?.email,
      });
      setReasonText('');
      setTicketModalOrder(null);
      await onRefresh();
      Alert.alert('Synced with Support', 'Your message has been submitted. Admin replies will appear directly on this invoice.');
    } catch (err) {
      Alert.alert('Unable to Submit', err.message || 'Could not submit refund ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <ParticleBackground />
      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.gold} />}
      >
        {/* Entitlement Summary Card */}
        <View style={s.summaryCard}>
          <View style={s.summaryRow}>
            <View style={s.summaryIcon}>
              <ReceiptText size={22} color={C.gold} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={s.summaryTitle}>
                {user?.is_premium ? 'Lifetime VIP Active' : 'Standard Free Plan'}
              </Text>
              <Text style={s.summarySub}>
                {user?.email || 'No email linked'} • {PAYMENT_CONFIG.refundWindowDays}-Day Refund Policy
              </Text>
            </View>
          </View>
        </View>

        <Text style={s.sectionTitle}>PAYMENT INVOICES & REFUND STATUS</Text>

        {invoices.length === 0 ? (
          <View style={s.emptyCard}>
            <ReceiptText size={32} color="#636366" />
            <Text style={s.emptyTitle}>No Payment Invoices Found</Text>
            <Text style={s.emptySub}>
              Once you upgrade to {PAYMENT_CONFIG.planName} (₹{PAYMENT_CONFIG.amount}), your Cashfree receipts and refund support thread will appear here.
            </Text>
            {!user?.is_premium && (
              <TouchableOpacity
                style={s.upgradeBtn}
                onPress={() => navigation.navigate('PremiumUpgrade')}
                activeOpacity={0.85}
              >
                <Text style={s.upgradeBtnText}>Upgrade to Lifetime VIP (₹{PAYMENT_CONFIG.amount})</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          invoices.map((inv) => {
            const st = String(inv.status || 'PENDING').toUpperCase();
            const palette = STATUS_STYLE[st] || STATUS_STYLE.PENDING;
            const ticket = inv.refundTicket || null;
            const messages = Array.isArray(ticket?.messages)
              ? ticket.messages
              : ((inv.adminMessage || inv.adminReply)
                  ? [{ sender: 'ADMIN', text: inv.adminMessage || inv.adminReply, at: inv.adminRepliedAt }]
                  : []);
            const eligibleForRefund = st === 'PAID' && isWithin7Days(inv);

            return (
              <View key={inv.orderId} style={s.invoiceCard}>
                <View style={s.invTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.invOrderId}>{inv.orderId}</Text>
                    <Text style={s.invDate}>
                      {inv.createdAt ? new Date(inv.createdAt).toLocaleString('en-IN') : 'Recent Order'}
                    </Text>
                  </View>
                  <View style={[s.statusPill, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                    <Text style={[s.statusPillText, { color: palette.text }]}>{st}</Text>
                  </View>
                </View>

                <View style={s.invMetaRow}>
                  <Text style={s.invPlan}>{inv.planName || PAYMENT_CONFIG.planName}</Text>
                  <Text style={s.invAmt}>₹{inv.amount || PAYMENT_CONFIG.amount}</Text>
                </View>

                {(inv.cfPaymentId || inv.bankReference) && (
                  <Text style={s.invRef}>
                    Payment Ref: {inv.bankReference || inv.cfPaymentId}
                  </Text>
                )}

                {ticket?.status && (
                  <View style={s.ticketBanner}>
                    <Clock size={14} color={C.gold} />
                    <Text style={s.ticketBannerText}>Refund Ticket Status: {ticket.status}</Text>
                  </View>
                )}

                {/* Live Two-Way Admin Replies */}
                {messages.length > 0 && (
                  <View style={s.replyBox}>
                    <Text style={s.replyHeading}>SUPPORT & ADMIN UPDATES</Text>
                    {messages.map((m, idx) => (
                      <View
                        key={idx}
                        style={[
                          s.msgItem,
                          m.sender === 'ADMIN' ? s.msgAdmin : s.msgUser,
                        ]}
                      >
                        <Text style={s.msgSender}>{m.sender === 'ADMIN' ? 'CodeByTushu Support' : 'You'}</Text>
                        <Text style={s.msgText}>{m.text}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {eligibleForRefund && (
                  <TouchableOpacity
                    style={s.refundBtn}
                    onPress={() => {
                      setReasonText('');
                      setTicketModalOrder(inv);
                    }}
                    activeOpacity={0.8}
                  >
                    <RotateCcw size={15} color={C.gold} />
                    <Text style={s.refundBtnText}>
                      {ticket ? 'Send Follow-Up Reply' : 'Request 7-Day Refund'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })
        )}

        <SecurityFooter style={{ marginTop: 28 }} />
      </ScrollView>

      {/* Refund Request / Reply Modal */}
      <Modal
        visible={Boolean(ticketModalOrder)}
        transparent
        animationType="fade"
        onRequestClose={() => setTicketModalOrder(null)}
      >
        <View style={s.modalBackdrop}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%', maxWidth: 420 }}>
            <View style={s.modalCard}>
              <View style={s.modalHeader}>
                <Text style={s.modalTitle}>
                  {ticketModalOrder?.refundTicket ? 'Reply to Support' : '7-Day Refund Request'}
                </Text>
                <TouchableOpacity onPress={() => setTicketModalOrder(null)} style={s.closeBtn}>
                  <X size={18} color="#8E8E93" />
                </TouchableOpacity>
              </View>
              <Text style={s.modalSub}>
                Order: {ticketModalOrder?.orderId} • ₹{ticketModalOrder?.amount || PAYMENT_CONFIG.amount}
              </Text>
              <TextInput
                style={s.textArea}
                placeholder="Write your refund reason or message for support..."
                placeholderTextColor="#636366"
                multiline
                value={reasonText}
                onChangeText={setReasonText}
              />
              <TouchableOpacity
                style={[s.submitBtn, submitting && { opacity: 0.6 }]}
                onPress={handleSubmitTicket}
                disabled={submitting}
                activeOpacity={0.85}
              >
                {submitting ? (
                  <ActivityIndicator color="#000" size="small" />
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Send size={15} color="#000" />
                    <Text style={s.submitBtnText}>Submit to Support</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#06080D' },
  scroll: { padding: 16, paddingBottom: 40 },
  summaryCard: {
    backgroundColor: 'rgba(17, 21, 30, 0.85)',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(240, 165, 0, 0.3)',
    marginBottom: 20,
  },
  summaryRow: { flexDirection: 'row', alignItems: 'center' },
  summaryIcon: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: 'rgba(240, 165, 0, 0.14)',
    borderWidth: 1, borderColor: 'rgba(240, 165, 0, 0.3)',
    alignItems: 'center', justifyContent: 'center',
  },
  summaryTitle: { color: '#FFFFFF', fontSize: 16.5, fontWeight: '700' },
  summarySub: { color: '#636366', fontSize: 12.5, marginTop: 2 },
  sectionTitle: {
    color: '#636366', fontSize: 11, fontWeight: '600',
    letterSpacing: 0.6, marginBottom: 10, marginLeft: 4,
  },
  emptyCard: {
    backgroundColor: 'rgba(17, 21, 30, 0.85)',
    borderRadius: 18, padding: 28, alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  emptyTitle: { color: '#FFFFFF', fontSize: 16.5, fontWeight: '700', marginTop: 12 },
  emptySub: { color: '#636366', fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  upgradeBtn: {
    marginTop: 18, backgroundColor: C.gold, paddingHorizontal: 18,
    paddingVertical: 12, borderRadius: 14, minHeight: 44, justifyContent: 'center',
  },
  upgradeBtnText: { color: '#000', fontWeight: '700', fontSize: 14 },
  invoiceCard: {
    backgroundColor: 'rgba(17, 21, 30, 0.85)',
    borderRadius: 18, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  invTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  invOrderId: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  invDate: { color: '#636366', fontSize: 12, marginTop: 2 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  statusPillText: { fontSize: 11, fontWeight: '700' },
  invMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  invPlan: { color: '#D0D0D0', fontSize: 13.5, fontWeight: '500' },
  invAmt: { color: C.gold, fontSize: 17, fontWeight: '700' },
  invRef: { color: '#636366', fontSize: 12, marginTop: 6 },
  ticketBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(240, 165, 0, 0.10)', borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 7, marginTop: 10,
  },
  ticketBannerText: { color: C.gold, fontSize: 12, fontWeight: '600' },
  replyBox: {
    marginTop: 12, paddingTop: 10,
    borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  replyHeading: { color: '#636366', fontSize: 10.5, fontWeight: '600', letterSpacing: 0.5, marginBottom: 8 },
  msgItem: { borderRadius: 12, padding: 10, marginBottom: 6, borderWidth: 1 },
  msgAdmin: { backgroundColor: 'rgba(240, 165, 0, 0.09)', borderColor: 'rgba(240, 165, 0, 0.25)' },
  msgUser: { backgroundColor: 'rgba(255, 255, 255, 0.04)', borderColor: 'rgba(255, 255, 255, 0.08)' },
  msgSender: { color: C.gold, fontSize: 11, fontWeight: '700', marginBottom: 2 },
  msgText: { color: '#FFFFFF', fontSize: 13, lineHeight: 18 },
  refundBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 12, borderRadius: 12, minHeight: 44,
    backgroundColor: 'rgba(240, 165, 0, 0.12)',
    borderWidth: 1, borderColor: 'rgba(240, 165, 0, 0.35)',
  },
  refundBtnText: { color: C.gold, fontSize: 13.5, fontWeight: '700' },
  modalBackdrop: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  modalCard: {
    backgroundColor: '#11151E', borderRadius: 20, padding: 20,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  modalTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  closeBtn: { padding: 6 },
  modalSub: { color: '#636366', fontSize: 12.5, marginBottom: 12 },
  textArea: {
    backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
    color: '#FFFFFF', fontSize: 14, padding: 12, minHeight: 96, textAlignVertical: 'top',
  },
  submitBtn: {
    backgroundColor: C.gold, borderRadius: 14, minHeight: 46,
    justifyContent: 'center', alignItems: 'center', marginTop: 14,
  },
  submitBtnText: { color: '#000', fontSize: 14.5, fontWeight: '700' },
});

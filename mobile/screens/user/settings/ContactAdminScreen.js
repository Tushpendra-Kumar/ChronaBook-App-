import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, SafeAreaView, TextInput, ActivityIndicator, Platform, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MessageSquare } from 'lucide-react-native';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';
import { AuthContext } from '../../../context/AuthContext';
import { sendContactAdminMessage, getUserAdminMessages } from '../../../services/adminApi';
import { useThemedStyles } from '../../../utils/useThemedStyles';

const ADMIN_SUPPORT_EMAIL = 'codebytushu@gmail.com';

export default function ContactAdminScreen() {
  const s = useThemedStyles(baseStyles);
  const { user } = useContext(AuthContext);
  const userId = user?.user_id || user?.email || 'guest';
  const localKey = `tushu_${userId}_admin_messages`;
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([]);
  const [fetching, setFetching] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadMessages = async () => {
    try {
      const localRaw = await AsyncStorage.getItem(localKey);
      const localMsgs = localRaw ? JSON.parse(localRaw) : [];
      try {
        const data = await getUserAdminMessages();
        if (Array.isArray(data) && data.length > 0) {
          setMessages(data);
          return;
        }
      } catch (_) {}
      setMessages(Array.isArray(localMsgs) ? localMsgs : []);
    } catch (e) {
      console.warn('Failed to load past messages', e);
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    loadMessages();
  }, [localKey]);

  const handleSend = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();
    if (!cleanSubject) {
      setErrorMsg('Subject is required');
      return;
    }
    if (!cleanMessage) {
      setErrorMsg('Message is required');
      return;
    }

    setLoading(true);
    try {
      const entry = {
        id: `msg_${Date.now()}`,
        subject: cleanSubject,
        message: cleanMessage,
        status: 'SENT',
        createdAt: new Date().toISOString(),
      };
      const existingRaw = await AsyncStorage.getItem(localKey);
      const existing = existingRaw ? JSON.parse(existingRaw) : [];
      const updated = [entry, ...(Array.isArray(existing) ? existing : [])];
      await AsyncStorage.setItem(localKey, JSON.stringify(updated));
      setMessages(updated);

      // Try backend API if reachable, and open email composer to codebytushu@gmail.com
      sendContactAdminMessage(cleanSubject, cleanMessage).catch(() => {});

      const senderInfo = user?.email ? `\n\n---\nFrom: ${user.display_name || user.full_name || 'ChronaBook User'} (${user.email})` : '';
      const mailtoUrl = `mailto:${ADMIN_SUPPORT_EMAIL}?subject=${encodeURIComponent(`[ChronaBook Support] ${cleanSubject}`)}&body=${encodeURIComponent(`${cleanMessage}${senderInfo}`)}`;
      await Linking.openURL(mailtoUrl).catch(() => {});

      setSuccessMsg(`Message saved & email composer opened for ${ADMIN_SUPPORT_EMAIL}!`);
      setSubject('');
      setMessage('');
    } catch (e) {
      setErrorMsg(e.message || 'Failed to send message. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (isoString) => {
    if (!isoString) return '';
    const d = new Date(isoString);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
  };

  return (
    <SafeAreaView style={s.safeArea}>
      <ParticleBackground />
      
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.description}>
          Send a direct message to your Family Admin. They will receive a notification and can reply to you.
        </Text>

        <Text style={s.label}>Subject</Text>
        <TextInput
          style={s.input}
          placeholder="What is this regarding?"
          placeholderTextColor={C.textMuted || '#666'}
          underlineColorAndroid="transparent"
          value={subject}
          onChangeText={setSubject}
          editable={!loading}
        />

        <Text style={s.label}>Message</Text>
        <TextInput
          style={[s.input, s.textArea]}
          placeholder="Type your message here..."
          placeholderTextColor={C.textMuted || '#666'}
          underlineColorAndroid="transparent"
          value={message}
          onChangeText={setMessage}
          multiline
          textAlignVertical="top"
          editable={!loading}
        />

        {errorMsg ? <Text style={s.errorText}>{errorMsg}</Text> : null}
        {successMsg ? <Text style={s.successText}>{successMsg}</Text> : null}

        <TouchableOpacity 
          style={[s.submitBtn, loading && {opacity: 0.7}]} 
          onPress={handleSend}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <MessageSquare size={20} color="#FFFFFF" style={s.submitIcon} />
              <Text style={s.submitText}>Send Message</Text>
            </>
          )}
        </TouchableOpacity>

        {fetching ? (
          <ActivityIndicator color="#111216" style={{marginTop: 40}} />
        ) : messages.length > 0 ? (
          <View style={s.historyContainer}>
            <Text style={s.historyTitle}>Past Messages</Text>
            {messages.map(m => (
              <View key={m.id} style={s.historyCard}>
                <View style={s.historyHeader}>
                  <Text style={s.historySubject}>{m.subject}</Text>
                  <Text style={s.historyStatus(m.status)}>{m.status === 'REPLIED' ? 'Replied' : 'Sent'}</Text>
                </View>
                <Text style={s.historyDate}>{formatDate(m.createdAt)}</Text>
                <Text style={s.historyMessage}>{m.message}</Text>
                
                {m.adminReply && (
                  <View style={s.replyBox}>
                    <Text style={s.replyLabel}>Admin Reply:</Text>
                    <Text style={s.replyText}>{m.adminReply}</Text>
                    <Text style={s.historyDate}>{formatDate(m.repliedAt)}</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F5F5F7' },
  content: { padding: 20, paddingBottom: 40 },
  description: { fontSize: 14, color: '#6B7280', marginBottom: 24, lineHeight: 20 },
  label: { fontSize: 13, fontWeight: '700', color: '#6B7280', marginBottom: 8 },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 14, color: '#111216', padding: 16, fontSize: 16, marginBottom: 16, outlineStyle: 'none' },
  textArea: { height: 160, paddingTop: 16 },
  submitBtn: { backgroundColor: '#111216', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 16, borderRadius: 14, marginTop: 8 },
  submitIcon: { marginRight: 8 },
  submitText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  errorText: { color: '#DC2626', fontSize: 14, marginBottom: 10, textAlign: 'center' },
  successText: { color: '#16A34A', fontSize: 14, marginBottom: 10, textAlign: 'center' },
  historyContainer: { marginTop: 32 },
  historyTitle: { color: '#111216', fontSize: 18, fontWeight: '700', marginBottom: 16 },
  historyCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  historySubject: { color: '#111216', fontSize: 16, fontWeight: '700', flex: 1, marginRight: 8 },
  historyStatus: (status) => ({ color: status === 'REPLIED' ? '#16A34A' : '#6B7280', fontSize: 12, fontWeight: '700' }),
  historyDate: { color: '#6B7280', fontSize: 12, marginBottom: 10 },
  historyMessage: { color: '#374151', fontSize: 14, lineHeight: 20 },
  replyBox: { marginTop: 14, padding: 12, backgroundColor: '#F5F5F7', borderRadius: 10, borderLeftWidth: 3, borderLeftColor: '#111216' },
  replyLabel: { color: '#111216', fontSize: 12, fontWeight: '700', marginBottom: 4 },
  replyText: { color: '#111216', fontSize: 14, lineHeight: 20, marginBottom: 8 }
});

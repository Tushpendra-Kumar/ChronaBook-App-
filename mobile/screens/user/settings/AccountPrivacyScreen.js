import React, { useState, useContext, useEffect } from 'react';
import { View, Text, Switch, TouchableOpacity, StyleSheet, SafeAreaView, ScrollView, ActivityIndicator } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';
import { AuthContext } from '../../../context/AuthContext';
import { API_BASE_URL } from '../../../services/adminApi';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useThemedStyles } from '../../../utils/useThemedStyles';

export default function AccountPrivacyScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const { user, updateUserProfile } = useContext(AuthContext);

  const [showProfile, setShowProfile] = useState(user?.privacy_show_profile !== false);
  const [showActivity, setShowActivity] = useState(user?.privacy_show_activity === true);
  const [allowTags, setAllowTags] = useState(user?.privacy_allow_tags !== false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setShowProfile(user.privacy_show_profile !== false); // default true
      setShowActivity(user.privacy_show_activity === true); // default false
      setAllowTags(user.privacy_allow_tags !== false); // default true
    }
  }, [user]);

  const handleToggle = async (key, value) => {
    setLoading(true);
    if (key === 'profile') setShowProfile(value);
    if (key === 'activity') setShowActivity(value);
    if (key === 'tags') setAllowTags(value);
    
    await updateUserProfile({ [`privacy_${key === 'tags' ? 'allow_tags' : 'show_' + key}`]: value });
    
    // Sync with backend
    try {
      const token = await AsyncStorage.getItem('userToken');
      await fetch(`${API_BASE_URL}/api/user/update-privacy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ [`privacy_${key === 'tags' ? 'allow_tags' : 'show_' + key}`]: value })
      });
    } catch (err) {
      console.log('Failed to sync privacy to backend', err);
    }
    
    setLoading(false);
  };

  return (
    <SafeAreaView style={s.safeArea}>
      <ParticleBackground />
      
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.card}>
          <View style={s.settingRow}>
            <View style={s.settingTextInfo}>
              <Text style={s.settingTitle}>Show Profile to Family</Text>
              <Text style={s.settingDesc}>Allow family members to see your profile details.</Text>
            </View>
            <Switch 
              value={showProfile} 
              onValueChange={(val) => handleToggle('profile', val)} 
              trackColor={{ false: '#D1D5DB', true: '#111216' }}
              thumbColor="#FFFFFF"
              disabled={loading}
            />
          </View>

          <View style={s.divider} />

          <View style={s.settingRow}>
            <View style={s.settingTextInfo}>
              <Text style={s.settingTitle}>Show Activity</Text>
              <Text style={s.settingDesc}>Display your recent expense activity to others.</Text>
            </View>
            <Switch 
              value={showActivity} 
              onValueChange={(val) => handleToggle('activity', val)} 
              trackColor={{ false: '#D1D5DB', true: '#111216' }}
              thumbColor="#FFFFFF"
              disabled={loading}
            />
          </View>

          <View style={s.divider} />

          <View style={s.settingRow}>
            <View style={s.settingTextInfo}>
              <Text style={s.settingTitle}>Allow Tagging</Text>
              <Text style={s.settingDesc}>Let others tag you in split transactions.</Text>
            </View>
            <Switch 
              value={allowTags} 
              onValueChange={(val) => handleToggle('tags', val)} 
              trackColor={{ false: '#D1D5DB', true: '#111216' }}
              thumbColor="#FFFFFF"
              disabled={loading}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F5F5F7' },
  content: { padding: 20 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden' },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  divider: { height: 1, backgroundColor: '#E5E7EB', marginLeft: 16 },
  settingTextInfo: { flex: 1, paddingRight: 16 },
  settingTitle: { fontSize: 15.5, fontWeight: '600', color: '#111216', marginBottom: 4 },
  settingDesc: { fontSize: 12.5, color: '#6B7280', lineHeight: 18 }
});

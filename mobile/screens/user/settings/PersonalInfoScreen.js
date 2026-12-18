import React, { useState, useContext, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, SafeAreaView, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { Save, CheckCircle2 } from 'lucide-react-native';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthContext } from '../../../context/AuthContext';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';

export default function PersonalInfoScreen({ navigation }) {
  const { user, updateUserProfile } = useContext(AuthContext);
  const keyboardHeight = useKeyboardHeight();
  
  // Initialize with display_name if it exists, otherwise fallback to full_name
  const initialName = user?.display_name || user?.full_name || '';
  const [displayName, setDisplayName] = useState(initialName);
  
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Reset messages when user types
  useEffect(() => {
    if (errorMsg) setErrorMsg('');
    if (successMsg) setSuccessMsg('');
  }, [displayName]);

  const handleSave = async () => {
    const trimmedName = displayName.trim();
    
    // Validation
    if (!trimmedName) {
      setErrorMsg('Display name cannot be empty.');
      return;
    }
    if (trimmedName.length < 2) {
      setErrorMsg('Display name must be at least 2 characters long.');
      return;
    }
    
    // Check if changed
    if (trimmedName === initialName) {
      setSuccessMsg('No changes to save.');
      return;
    }

    setIsSaving(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const result = await updateUserProfile({ display_name: trimmedName });
      if (user?.user_id) {
        await AsyncStorage.setItem(`tushu_${user.user_id}_display_name`, trimmedName).catch(() => {});
      }
      
      if (result.success) {
        setSuccessMsg('Display name updated successfully!');
      } else {
        setErrorMsg(result.message || 'Failed to update display name.');
      }
    } catch (error) {
      setErrorMsg('An unexpected error occurred.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!user) return null;

  // Determine Family Relation based on role/gender if not explicitly stored
  let familyRelation = user.family_relation || 'Member';
  if (!user.family_relation) {
    if (user.role === 'GENTS') familyRelation = 'Father / Husband';
    else if (user.role === 'LADIES') familyRelation = 'Mother / Wife';
    else if (user.role === 'KIDS') familyRelation = 'Child';
  }

  return (
    <SafeAreaView style={s.safeArea}>
      <ParticleBackground />
      
      <ScrollView contentContainerStyle={[s.content, { paddingBottom: 40 + keyboardHeight }]} keyboardShouldPersistTaps="handled">
        
        {/* Read-only Info Card */}
        <View style={s.infoCard}>
          <Text style={s.label}>Original Name</Text>
          <Text style={s.value}>{user.full_name || 'N/A'}</Text>
          
          <Text style={s.label}>Role</Text>
          <Text style={s.value}>{user.role || 'N/A'}</Text>
          
          <Text style={s.label}>Account Type</Text>
          <Text style={s.value}>{user.account_type || 'Standard'}</Text>
          
          <Text style={s.label}>Family Relation</Text>
          <Text style={s.value}>{familyRelation}</Text>
        </View>

        {/* Editable Display Name Form */}
        <View style={s.formGroup}>
          <Text style={s.formLabel}>Display Name</Text>
          <TextInput 
            style={[s.input, errorMsg ? s.inputError : null]}
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Enter your display name"
            placeholderTextColor={C.textMuted || '#888'}
            maxLength={30}
            editable={!isSaving}
          />
          {errorMsg ? <Text style={s.errorText}>{errorMsg}</Text> : null}
          {successMsg ? (
            <View style={s.successBox}>
              <CheckCircle2 size={14} color={C.success || '#4ade80'} style={{marginRight: 6}} />
              <Text style={s.successText}>{successMsg}</Text>
            </View>
          ) : null}
        </View>

        <TouchableOpacity 
          style={[s.saveBtn, isSaving && s.saveBtnDisabled]} 
          onPress={handleSave}
          disabled={isSaving}
          activeOpacity={0.8}
        >
          {isSaving ? (
            <ActivityIndicator color="#FFFFFF" style={s.btnIcon} />
          ) : (
            <Save size={20} color="#FFFFFF" style={s.btnIcon} />
          )}
          <Text style={s.saveBtnText}>{isSaving ? 'Saving...' : 'Save Changes'}</Text>
        </TouchableOpacity>
        
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F5F5F7' },
  content: { padding: 20, paddingBottom: 40 },
  infoCard: { 
    backgroundColor: '#FFFFFF', 
    padding: 20, 
    borderRadius: 18, 
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E5E7EB'
  },
  label: { color: '#6B7280', fontSize: 12, fontWeight: '600', marginBottom: 4, marginTop: 14 },
  value: { color: '#111216', fontSize: 16, fontWeight: '700' },
  formGroup: { marginBottom: 24 },
  formLabel: { color: '#6B7280', fontSize: 13, marginBottom: 8, fontWeight: '700' },
  input: { 
    backgroundColor: '#FFFFFF', 
    color: '#111216', 
    borderRadius: 14, 
    padding: 16, 
    fontSize: 16, 
    borderWidth: 1, 
    borderColor: '#E5E7EB',
    outlineStyle: 'none'
  },
  inputError: { borderColor: '#DC2626' },
  errorText: { color: '#DC2626', fontSize: 12, marginTop: 8, fontWeight: '700' },
  successBox: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  successText: { color: '#16A34A', fontSize: 12, fontWeight: '700' },
  saveBtn: { 
    backgroundColor: '#111216', 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center', 
    padding: 16, 
    borderRadius: 14,
    elevation: 2
  },
  saveBtnDisabled: { opacity: 0.7 },
  btnIcon: { marginRight: 8 },
  saveBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' }
});
import React, { useContext, useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, Switch, TextInput, Modal, Platform, Alert, StatusBar, KeyboardAvoidingView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, ShieldAlert, KeyRound, Fingerprint, EyeOff, Lock } from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import { AppLockContext } from '../../../context/AppLockContext';
import SecurityFooter from '../../../components/SecurityFooter';
import { getAppLockConfig, saveAppLockConfig, setPin, verifyPin, removePin } from '../../../services/appLockService';
import * as LocalAuthentication from 'expo-local-authentication';

export default function AppLockSettingsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
  const { user } = useContext(AuthContext);
  const { loadConfig, lockApp } = useContext(AppLockContext);
  
  const [config, setConfig] = useState(null);
  const [isBiometricSupported, setIsBiometricSupported] = useState(false);
  
  // Pin Modals
  const [setupPinModal, setSetupPinModal] = useState(false);
  const [changePinModal, setChangePinModal] = useState(false);
  const [disablePinModal, setDisablePinModal] = useState(false);
  
  const [pinStep, setPinStep] = useState('CREATE'); // CREATE, CONFIRM, VERIFY
  const [tempPin, setTempPin] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [errorText, setErrorText] = useState('');

  useEffect(() => {
    loadInitData();
  }, []);

  const loadInitData = async () => {
    const c = await getAppLockConfig(user.user_id);
    setConfig(c);
    
    if (Platform.OS !== 'web') {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      setIsBiometricSupported(hasHardware && isEnrolled);
    }
  };

  const updateConfig = async (updates) => {
    const newConfig = { ...config, ...updates };
    setConfig(newConfig);
    await saveAppLockConfig(user.user_id, newConfig);
    await loadConfig(); // update context
  };

  const handleToggleAppLock = () => {
      if (!config.enabled) {
          setPinStep('CREATE');
          setPinInput('');
          setTempPin('');
          setErrorText('');
          setSetupPinModal(true);
      } else {
          setPinStep('VERIFY');
          setPinInput('');
          setErrorText('');
          setDisablePinModal(true);
      }
  };

  const processPinSetup = async () => {
      try {
          if (pinStep === 'CREATE') {
              if (pinInput.length < 4) {
                  setErrorText('PIN must be at least 4 digits');
                  return;
              }
              setTempPin(pinInput);
              setPinInput('');
              setErrorText('');
              setPinStep('CONFIRM');
          } else if (pinStep === 'CONFIRM') {
              if (pinInput !== tempPin) {
                  setErrorText('PINs do not match. Try again.');
                  setPinInput('');
                  setPinStep('CREATE');
                  return;
              }
              await setPin(user.user_id, pinInput);
              await updateConfig({ enabled: true });
              setSetupPinModal(false);
              setPinInput('');
              setTempPin('');
              Alert.alert('App Lock Enabled', 'Your privacy PIN has been set successfully.');
          }
      } catch (e) {
          setErrorText('Could not save PIN. Please try again.');
      }
  };

  const processDisable = async () => {
      try {
          const isValid = await verifyPin(user.user_id, pinInput);
          if (isValid) {
              await removePin(user.user_id);
              await updateConfig({ enabled: false, useBiometric: false });
              setDisablePinModal(false);
              setPinInput('');
              Alert.alert('App Lock Disabled', 'App Lock has been removed.');
          } else {
              setErrorText('Incorrect PIN.');
              setPinInput('');
          }
      } catch (e) {
          setErrorText('Could not verify PIN. Please try again.');
      }
  };

  const processChangePin = async () => {
      try {
          if (pinStep === 'VERIFY') {
              const isValid = await verifyPin(user.user_id, pinInput);
              if (isValid) {
                  setPinStep('CREATE');
                  setPinInput('');
                  setErrorText('');
              } else {
                  setErrorText('Incorrect PIN.');
                  setPinInput('');
              }
          } else if (pinStep === 'CREATE') {
              if (pinInput.length < 4) {
                  setErrorText('PIN must be at least 4 digits');
                  return;
              }
              setTempPin(pinInput);
              setPinInput('');
              setErrorText('');
              setPinStep('CONFIRM');
          } else if (pinStep === 'CONFIRM') {
              if (pinInput !== tempPin) {
                  setErrorText('PINs do not match. Try again.');
                  setPinInput('');
                  setPinStep('CREATE');
                  return;
              }
              await setPin(user.user_id, pinInput);
              setChangePinModal(false);
              setPinInput('');
              setTempPin('');
              Alert.alert('PIN Changed', 'Your privacy PIN has been updated successfully.');
          }
      } catch (e) {
          setErrorText('Could not update PIN. Please try again.');
      }
  };

  const toggleModule = async (moduleName) => {
      let mods = [...config.protectedModules];
      if (mods.includes(moduleName)) {
          mods = mods.filter(m => m !== moduleName);
      } else {
          mods.push(moduleName);
      }
      await updateConfig({ protectedModules: mods });
  };

  const togglePrivacyControl = async (key) => {
      const pControls = { ...config.privacyControls, [key]: !config.privacyControls[key] };
      await updateConfig({ privacyControls: pControls });
  };

  if (!config) return null;

  return (
    <SafeAreaView style={s.safe}>
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        <View style={{ width: 28 }} />
        <Text style={s.headerTitle}>App Lock & Privacy</Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView contentContainerStyle={s.scroll}>
        
        <View style={s.statusCard}>
            <View style={[s.statusIconWrap, { backgroundColor: config.enabled ? '#F0FDF4' : '#F2F2F7', borderColor: config.enabled ? '#BBF7D0' : '#E5E7EB' }]}>
              <ShieldAlert color={config.enabled ? '#16A34A' : '#111216'} size={30} />
            </View>
            <Text style={s.statusTitle}>{config.enabled ? 'Protected' : 'Not Protected'}</Text>
            <Text style={s.statusDesc}>
                {config.enabled ? 'Your sensitive app sections are locked.' : 'Enable App Lock to protect your data.'}
            </Text>
            
            <TouchableOpacity 
                style={[s.mainToggleBtn, config.enabled ? s.disableToggleBtn : s.enableToggleBtn]}
                onPress={handleToggleAppLock}
            >
                <Text style={[s.mainToggleText, { color: config.enabled ? '#DC2626' : '#FFFFFF' }]}>
                    {config.enabled ? 'Disable App Lock' : 'Enable App Lock'}
                </Text>
            </TouchableOpacity>
        </View>

        {config.enabled && (
            <>
                <Text style={s.sectionTitle}>AUTHENTICATION</Text>
                
                <View style={s.settingGroup}>
                    <TouchableOpacity style={s.settingRow} onPress={() => {
                        setPinStep('VERIFY'); setPinInput(''); setErrorText(''); setChangePinModal(true);
                    }}>
                        <View style={s.settingIconBg}><KeyRound size={20} color="#111216" /></View>
                        <View style={s.settingTextWrap}>
                            <Text style={s.settingLabel}>Change PIN</Text>
                            <Text style={s.settingDesc}>Update your current security PIN</Text>
                        </View>
                        <ChevronRight color="#9CA3AF" size={20} />
                    </TouchableOpacity>

                    {isBiometricSupported && (
                        <View style={[s.settingRow, { borderBottomWidth: 0 }]}>
                            <View style={s.settingIconBg}><Fingerprint size={20} color="#111216" /></View>
                            <View style={s.settingTextWrap}>
                                <Text style={s.settingLabel}>Biometric Unlock</Text>
                                <Text style={s.settingDesc}>Use Fingerprint or Face ID</Text>
                            </View>
                            <Switch 
                                trackColor={{ false: '#D1D5DB', true: '#111216' }}
                                thumbColor="#FFFFFF"
                                value={config.useBiometric}
                                onValueChange={(val) => updateConfig({ useBiometric: val })}
                            />
                        </View>
                    )}
                </View>

                <Text style={s.sectionTitle}>AUTO-LOCK SETTINGS</Text>
                <View style={s.settingGroup}>
                    {['immediately', '1', '5', '15', 'never'].map((timeout, i, arr) => (
                        <TouchableOpacity
                          key={i}
                          style={[s.timeoutRow, i === arr.length - 1 && { borderBottomWidth: 0 }]}
                          onPress={() => updateConfig({ autoLockTimeout: timeout })}
                        >
                            <Text style={s.timeoutLabel}>
                                {timeout === 'immediately' ? 'Immediately' : timeout === 'never' ? 'Never' : `After ${timeout} minutes`}
                            </Text>
                            <View style={s.radioOuter}>
                                {config.autoLockTimeout === timeout && <View style={s.radioInner} />}
                            </View>
                        </TouchableOpacity>
                    ))}
                </View>

                <Text style={s.sectionTitle}>PROTECTED MODULES</Text>
                <View style={s.settingGroup}>
                    {[
                        { id: 'PrivateWalletDashboard', label: 'Premium Private Wallet' },
                        { id: 'MediaVault', label: 'My Media' },
                        { id: 'MyMusic', label: 'My Music' },
                        { id: 'PasswordVault', label: 'ID & Password Vault' }
                    ].map((mod, i, arr) => (
                        <View key={i} style={[s.settingRow, i === arr.length - 1 && { borderBottomWidth: 0 }]}>
                            <Text style={s.moduleLabel}>{mod.label}</Text>
                            <Switch 
                                trackColor={{ false: '#D1D5DB', true: '#111216' }}
                                thumbColor="#FFFFFF"
                                value={config.protectedModules.includes(mod.id)}
                                onValueChange={() => toggleModule(mod.id)}
                            />
                        </View>
                    ))}
                </View>

                <Text style={s.sectionTitle}>PRIVACY CONTROLS</Text>
                <View style={s.settingGroup}>
                    <View style={[s.settingRow, { borderBottomWidth: 0 }]}>
                        <View style={s.settingIconBg}><EyeOff size={20} color="#111216" /></View>
                        <View style={s.settingTextWrap}>
                            <Text style={s.settingLabel}>Hide Sensitive Amounts</Text>
                            <Text style={s.settingDesc}>Blur wallet balances globally</Text>
                        </View>
                        <Switch 
                            trackColor={{ false: '#D1D5DB', true: '#111216' }}
                            thumbColor="#FFFFFF"
                            value={config.privacyControls.hideAmounts}
                            onValueChange={() => togglePrivacyControl('hideAmounts')}
                        />
                    </View>
                </View>

                <TouchableOpacity style={s.lockNowBtn} onPress={() => lockApp()}>
                    <Lock size={18} color="#FFFFFF" />
                    <Text style={s.lockNowText}>Lock App Now</Text>
                </TouchableOpacity>
            </>
        )}

          {!config.enabled && (
          <View style={s.infoCard}>
            <Text style={s.infoTitle}>Your privacy matters</Text>
            <Text style={s.infoDesc}>App Lock protects sensitive areas of your app with an encrypted PIN. Data remains secured on your device.</Text>
          </View>
        )}
        <View style={{ height: 40 }} />
        <SecurityFooter />
      </ScrollView>

      {/* SETUP PIN MODAL */}
      <Modal
        visible={setupPinModal}
        transparent={true}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSetupPinModal(false)}
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modalOverlay}>
            <View style={s.modalContent}>
                <Text style={s.modalTitle}>
                    {pinStep === 'CREATE' ? 'Create PIN' : 'Confirm PIN'}
                </Text>
                <Text style={s.modalDesc}>
                    {pinStep === 'CREATE' ? 'Enter a 4-6 digit security PIN' : 'Re-enter your PIN to confirm'}
                </Text>

                <TextInput
                    style={s.pinInput}
                    value={pinInput}
                    onChangeText={t => { setPinInput(t.replace(/[^0-9]/g, '')); setErrorText(''); }}
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={6}
                    placeholder="••••"
                    placeholderTextColor="#9CA3AF"
                    autoFocus
                />
                <Text style={s.error}>{errorText}</Text>

                <View style={s.modalActions}>
                    <TouchableOpacity style={s.modalCancel} onPress={() => setSetupPinModal(false)}>
                        <Text style={s.modalCancelText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.modalSubmit} onPress={processPinSetup}>
                        <Text style={s.modalSubmitText}>{pinStep === 'CREATE' ? 'Next' : 'Save PIN'}</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* DISABLE PIN MODAL */}
      <Modal
        visible={disablePinModal}
        transparent={true}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setDisablePinModal(false)}
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modalOverlay}>
            <View style={s.modalContent}>
                <Text style={s.modalTitle}>Verify Identity</Text>
                <Text style={s.modalDesc}>Enter your current PIN to disable App Lock</Text>

                <TextInput
                    style={s.pinInput}
                    value={pinInput}
                    onChangeText={t => { setPinInput(t.replace(/[^0-9]/g, '')); setErrorText(''); }}
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={6}
                    placeholder="••••"
                    placeholderTextColor="#9CA3AF"
                    autoFocus
                />
                <Text style={s.error}>{errorText}</Text>

                <View style={s.modalActions}>
                    <TouchableOpacity style={s.modalCancel} onPress={() => setDisablePinModal(false)}>
                        <Text style={s.modalCancelText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.modalSubmitRed} onPress={processDisable}>
                        <Text style={s.modalSubmitRedText}>Disable</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* CHANGE PIN MODAL */}
      <Modal
        visible={changePinModal}
        transparent={true}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setChangePinModal(false)}
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modalOverlay}>
            <View style={s.modalContent}>
                <Text style={s.modalTitle}>
                    {pinStep === 'VERIFY' ? 'Verify Current PIN' : pinStep === 'CREATE' ? 'Create New PIN' : 'Confirm New PIN'}
                </Text>
                <Text style={s.modalDesc}>
                    {pinStep === 'VERIFY' ? 'Enter your existing PIN' : pinStep === 'CREATE' ? 'Enter a new 4-6 digit PIN' : 'Re-enter your new PIN to confirm'}
                </Text>
                
                <TextInput
                    style={s.pinInput}
                    value={pinInput}
                    onChangeText={t => { setPinInput(t.replace(/[^0-9]/g, '')); setErrorText(''); }}
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={6}
                    placeholder="••••"
                    placeholderTextColor="#9CA3AF"
                    autoFocus
                />
                <Text style={s.error}>{errorText}</Text>

                <View style={s.modalActions}>
                    <TouchableOpacity style={s.modalCancel} onPress={() => setChangePinModal(false)}>
                        <Text style={s.modalCancelText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.modalSubmit} onPress={processChangePin}>
                        <Text style={s.modalSubmitText}>{pinStep === 'CONFIRM' ? 'Save PIN' : 'Next'}</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </KeyboardAvoidingView>
      </Modal>

    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F5F7' },
  header: { 
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB', backgroundColor: '#FFFFFF'
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#111216', letterSpacing: 0.2 },
  backBtn: { padding: 4 },
  
  scroll: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 40 },
  
  statusCard: { 
    alignItems: 'center', backgroundColor: '#FFFFFF', padding: 24, 
    borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', 
    marginBottom: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 
  },
  statusIconWrap: { width: 64, height: 64, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  statusTitle: { fontSize: 21, color: '#111216', fontWeight: '800', marginTop: 14, marginBottom: 4 },
  statusDesc: { fontSize: 13.5, color: '#6B7280', textAlign: 'center', marginBottom: 20, lineHeight: 19 },
  mainToggleBtn: { paddingHorizontal: 28, paddingVertical: 13, borderRadius: 12 },
  enableToggleBtn: { backgroundColor: '#111216' },
  disableToggleBtn: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' },
  mainToggleText: { fontWeight: '700', fontSize: 14.5 },
  
  sectionTitle: { fontSize: 11, color: '#6B7280', fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase', marginBottom: 10, marginTop: 12 },
  
  settingGroup: { 
    backgroundColor: '#FFFFFF', borderRadius: 16, 
    borderWidth: 1, borderColor: '#E5E7EB', 
    overflow: 'hidden', marginBottom: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 
  },
  settingRow: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  settingIconBg: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  settingTextWrap: { flex: 1 },
  settingLabel: { fontSize: 15, color: '#111216', fontWeight: '700', marginBottom: 2 },
  settingDesc: { fontSize: 12, color: '#6B7280' },
  
  moduleLabel: { flex: 1, fontSize: 15, color: '#111216', fontWeight: '600' },
  
  timeoutRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  timeoutLabel: { fontSize: 15, color: '#111216', fontWeight: '500' },
  radioOuter: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#111216', justifyContent: 'center', alignItems: 'center' },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#111216' },
  
  lockNowBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#111216', padding: 16, borderRadius: 14, marginTop: 12 },
  lockNowText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginLeft: 8 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(17,18,22,0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { width: '100%', maxWidth: 360, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 24, borderWidth: 1, borderColor: '#E5E7EB', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.12, shadowRadius: 20, elevation: 8 },
  modalTitle: { fontSize: 20, color: '#111216', fontWeight: '800', marginBottom: 6, textAlign: 'center' },
  modalDesc: { fontSize: 13.5, color: '#6B7280', textAlign: 'center', marginBottom: 20 },
  pinInput: { width: '100%', height: 54, backgroundColor: '#F5F5F7', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 12, color: '#111216', fontSize: 26, fontWeight: '700', textAlign: 'center', letterSpacing: 12 },
  error: { color: '#DC2626', fontSize: 13, marginTop: 10, textAlign: 'center', minHeight: 20 },
  
  modalActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, gap: 10 },
  modalCancel: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#F2F2F7', alignItems: 'center' },
  modalCancelText: { color: '#111216', fontSize: 15, fontWeight: '700' },
  modalSubmit: { flex: 1, backgroundColor: '#111216', padding: 14, borderRadius: 12, alignItems: 'center' },
  modalSubmitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  modalSubmitRed: { flex: 1, backgroundColor: '#DC2626', padding: 14, borderRadius: 12, alignItems: 'center' },
  modalSubmitRedText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },

  infoCard: { backgroundColor: '#FFFFFF', padding: 20, borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', marginTop: 4, alignItems: 'center' },
  infoTitle: { color: '#111216', fontSize: 16, fontWeight: '700', marginBottom: 6 },
  infoDesc: { color: '#6B7280', fontSize: 13, textAlign: 'center', lineHeight: 20 }
});

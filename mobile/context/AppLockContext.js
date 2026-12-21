import React, { createContext, useState, useEffect, useContext, useRef } from 'react';
import { AppState, View, Text, StyleSheet, Modal, TextInput, TouchableOpacity, Platform, KeyboardAvoidingView } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { AuthContext } from './AuthContext';
import { getAppLockConfig, verifyPin, recordAppBackgroundTime } from '../services/appLockService';
import { Lock, Fingerprint, X } from 'lucide-react-native';
import SecurityFooter from '../components/SecurityFooter';

export const AppLockContext = createContext();

export const AppLockProvider = ({ children }) => {
  const { user } = useContext(AuthContext);
  const [isLocked, setIsLocked] = useState(false);
  const [config, setConfig] = useState(null);
  const appState = useRef(AppState.currentState);
  const hasLockedOnLaunch = useRef(false);
  const isAuthenticating = useRef(false);
  const [pinInput, setPinInput] = useState('');
  const [errorText, setErrorText] = useState('');
  const [targetModule, setTargetModule] = useState(null);

  const loadConfig = async () => {
    if (user?.user_id) {
      const c = await getAppLockConfig(user.user_id);
      setConfig(c);
      if (c?.enabled && !hasLockedOnLaunch.current) {
        hasLockedOnLaunch.current = true;
        setIsLocked(true);
        setPinInput('');
        setErrorText('');
        if (c?.useBiometric && Platform.OS !== 'web') {
          triggerBiometric();
        }
      }
    } else {
      setConfig(null);
      setIsLocked(false);
      hasLockedOnLaunch.current = false;
    }
  };

  useEffect(() => {
    loadConfig();
  }, [user?.user_id]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', async nextAppState => {
      if (isAuthenticating.current) {
        appState.current = nextAppState;
        return;
      }
      if (appState.current === 'active' && nextAppState === 'background') {
        await recordAppBackgroundTime();
        if (config?.enabled && user?.user_id) {
          setIsLocked(true);
          setPinInput('');
          setErrorText('');
        }
      } else if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        if (config?.enabled && user?.user_id) {
          lockApp();
        }
      }
      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, [config, user, isLocked]);

  const lockApp = () => {
      setIsLocked(true);
      setPinInput('');
      setErrorText('');
      if (config?.useBiometric && !isAuthenticating.current) {
          triggerBiometric();
      }
  };

  const triggerBiometric = async () => {
      if (Platform.OS === 'web' || isAuthenticating.current) return;
      isAuthenticating.current = true;
      try {
          const hasHardware = await LocalAuthentication.hasHardwareAsync();
          const isEnrolled = await LocalAuthentication.isEnrolledAsync();
          if (hasHardware && isEnrolled) {
              const result = await LocalAuthentication.authenticateAsync({
                  promptMessage: 'Unlock ChronaBook',
                  fallbackLabel: 'Use PIN',
                  cancelLabel: 'Cancel'
              });
              if (result.success) {
                  unlockApp();
              }
          }
      } catch (e) {
          // ignore biometric cancel/error
      } finally {
          setTimeout(() => { isAuthenticating.current = false; }, 350);
      }
  };

  const unlockApp = () => {
      const cb = targetModule?.onSuccess;
      setIsLocked(false);
      setPinInput('');
      setErrorText('');
      setTargetModule(null);
      if (typeof cb === 'function') cb();
  };

  const handlePinSubmit = async () => {
      if (pinInput.length < 4) {
          setErrorText('PIN must be at least 4 digits');
          return;
      }
      const isValid = await verifyPin(user.user_id, pinInput);
      if (isValid) {
          unlockApp();
      } else {
          setErrorText('Incorrect PIN. Try again.');
          setPinInput('');
      }
  };

  const requireAuthForModule = (moduleName, onSuccess) => {
      if (config && config.enabled && config.protectedModules.includes(moduleName)) {
          setTargetModule({ name: moduleName, onSuccess });
          lockApp();
      } else {
          onSuccess();
      }
  };

  return (
    <AppLockContext.Provider value={{ config, loadConfig, lockApp, requireAuthForModule }}>
      {children}
      
      <Modal visible={isLocked} animationType="fade" transparent={false} statusBarTranslucent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.lockContainer}>
            <View style={s.content}>
                <View style={s.iconWrap}>
                    <Lock size={34} color="#111216" />
                </View>
                <Text style={s.lockTitle}>App Locked</Text>
                <Text style={s.lockSub}>
                  {targetModule
                    ? `Authentication required for ${targetModule.name}`
                    : 'Enter your PIN or use biometrics to unlock'}
                </Text>
                
                <TextInput
                    style={s.pinInput}
                    value={pinInput}
                    onChangeText={t => { setPinInput(t.replace(/[^0-9]/g, '')); setErrorText(''); }}
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={6}
                    placeholder="Enter PIN"
                    placeholderTextColor="#9CA3AF"
                    underlineColorAndroid="transparent"
                    autoFocus
                    onSubmitEditing={handlePinSubmit}
                />
                
                {errorText ? <Text style={s.error}>{errorText}</Text> : <View style={{ height: 20 }} />}

                <View style={s.row}>
                    <TouchableOpacity style={s.submitBtn} onPress={handlePinSubmit} activeOpacity={0.85}>
                        <Text style={s.submitText}>Unlock</Text>
                    </TouchableOpacity>
                    
                    {config?.useBiometric && Platform.OS !== 'web' && (
                        <TouchableOpacity style={s.bioBtn} onPress={triggerBiometric} activeOpacity={0.8}>
                            <Fingerprint size={24} color="#111216" />
                        </TouchableOpacity>
                    )}
                </View>

                {targetModule && (
                    <TouchableOpacity style={s.cancelBtn} onPress={() => { setIsLocked(false); setTargetModule(null); }}>
                        <X size={16} color="#6B7280" />
                        <Text style={s.cancelText}>Cancel & Go Back</Text>
                    </TouchableOpacity>
                )}
            </View>

            <View style={s.footerWrap}>
              <SecurityFooter />
            </View>
        </KeyboardAvoidingView>
      </Modal>
    </AppLockContext.Provider>
  );
};

const s = StyleSheet.create({
    lockContainer: { flex: 1, backgroundColor: '#F5F5F7', justifyContent: 'center', alignItems: 'center', padding: 20 },
    footerWrap: { position: 'absolute', bottom: 24, left: 0, right: 0 },
    content: {
      width: '100%', maxWidth: 380, backgroundColor: '#FFFFFF',
      padding: 28, borderRadius: 24, alignItems: 'center',
      borderWidth: 1, borderColor: '#E5E7EB',
      shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.08, shadowRadius: 20, elevation: 6
    },
    iconWrap: {
      width: 72, height: 72, borderRadius: 36, backgroundColor: '#F2F2F7',
      borderWidth: 1, borderColor: '#E5E7EB',
      justifyContent: 'center', alignItems: 'center', marginBottom: 18
    },
    lockTitle: { fontSize: 23, fontWeight: '800', color: '#111216', marginBottom: 6 },
    lockSub: { fontSize: 13.5, color: '#6B7280', textAlign: 'center', marginBottom: 22, lineHeight: 19 },
    pinInput: {
      width: '100%', height: 54, backgroundColor: '#F5F5F7',
      borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 14,
      color: '#111216', fontSize: 22, fontWeight: '700', textAlign: 'center',
      letterSpacing: 8, marginBottom: 8,
      ...Platform.select({ web: { outlineStyle: 'none' } })
    },
    error: { color: '#DC2626', fontSize: 13, marginBottom: 10, fontWeight: '600', minHeight: 20 },
    row: { flexDirection: 'row', width: '100%', gap: 10 },
    submitBtn: { flex: 1, backgroundColor: '#111216', height: 52, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
    submitText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
    bioBtn: { width: 52, height: 52, backgroundColor: '#F2F2F7', borderRadius: 13, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
    cancelBtn: { flexDirection: 'row', alignItems: 'center', marginTop: 20, padding: 8 },
    cancelText: { color: '#6B7280', marginLeft: 6, fontSize: 14, fontWeight: '600' }
});

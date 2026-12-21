import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Shield, Lock } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';

export default function SecurityFooter({ style, compact = true }) {
  const theme = useTheme();
  const isDark = Boolean(theme?.isDark);
  const fg = isDark ? '#FFFFFF' : '#111216';
  const muted = isDark ? '#A1A1AA' : '#6B7280';

  return (
    <View style={[styles.footerContainer, compact && styles.compactContainer, style]}>
      <Text style={[styles.footerText, compact && styles.compactFooterText, { color: muted }]}>
        Powered by <Text style={[styles.footerBrand, { color: fg }]}>CodeByTushu</Text>
      </Text>
      
      <View style={[styles.shieldIconContainer, compact && styles.compactShieldContainer]}>
        <Shield size={compact ? 24 : 36} color={fg} strokeWidth={1.8} />
        <View style={[styles.lockWrapper, compact && styles.compactLockWrapper]}>
          <Lock size={compact ? 10 : 14} color={fg} strokeWidth={2.2} />
        </View>
      </View>
      
      <Text style={[styles.securityText, compact && styles.compactSecurityText, { color: muted }]}>
        Secure. Reliable. Trusted.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  footerContainer: {
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 12,
  },
  compactContainer: {
    marginTop: 8,
    marginBottom: 4,
    marginHorizontal: 0,
  },
  footerText: { 
    color: '#6B7280', 
    fontSize: 13,
  },
  compactFooterText: {
    fontSize: 11,
  },
  footerBrand: { 
    color: '#111216', 
    fontWeight: '800',
  },
  shieldIconContainer: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
    position: 'relative',
  },
  compactShieldContainer: {
    width: 32,
    height: 32,
    marginVertical: 4,
  },
  lockWrapper: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -2,
  },
  compactLockWrapper: {
    marginTop: -1,
  },
  securityText: { 
    color: '#6B7280', 
    fontSize: 12, 
    fontWeight: '500',
  },
  compactSecurityText: {
    fontSize: 10,
  },
});

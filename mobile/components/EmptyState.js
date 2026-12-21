import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useThemedStyles } from '../utils/useThemedStyles';

const EmptyState = ({ message, title, subMessage = '', description = '' }) => {
  const styles = useThemedStyles(baseStyles);
  const displayMessage = title || message || 'No data available';
  const displaySub = description || subMessage || '';
  return (
    <View style={styles.container}>
      <Text style={styles.icon}>✧</Text>
      <Text style={styles.message}>{displayMessage}</Text>
      {displaySub ? <Text style={styles.subMessage}>{displaySub}</Text> : null}
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    marginTop: 40,
  },
  icon: {
    fontSize: 44,
    color: '#9CA3AF',
    marginBottom: 14,
  },
  message: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111216',
    marginBottom: 6,
    textAlign: 'center',
  },
  subMessage: {
    fontSize: 13.5,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default EmptyState;

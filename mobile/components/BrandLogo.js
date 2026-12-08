import React, { useContext } from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { AuthContext } from '../context/AuthContext';

const STANDARD_LOGO = require('../assets/standard-icon.png');
const PRO_LOGO = require('../assets/pro-icon.png');

/**
 * BrandLogo — Official ChronaBook App Logo
 * Renders the Standard ChronaBook icon by default and automatically
 * switches to the Crowned Gold Pro icon when the user has an active
 * Lifetime Premium subscription (or when `isPro={true}` is passed).
 *
 * @param {number} size - Square icon size (default 72)
 * @param {boolean} showGlow - Whether to render subtle border/glow
 * @param {boolean} [isPro] - Optional explicit override for Pro vs Standard logo
 */
export default function BrandLogo({ size = 72, showGlow = true, isPro, style }) {
  const auth = useContext(AuthContext);
  const useProLogo = typeof isPro === 'boolean' ? isPro : Boolean(auth?.user?.is_premium);
  const radius = Math.round(size * 0.24);

  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: radius,
          borderWidth: showGlow ? 1.5 : 0,
          borderColor: useProLogo ? 'rgba(240, 165, 0, 0.55)' : 'rgba(255, 255, 255, 0.14)',
        },
        style,
      ]}
    >
      <Image
        source={useProLogo ? PRO_LOGO : STANDARD_LOGO}
        style={{ width: size, height: size, borderRadius: radius }}
        resizeMode="cover"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});

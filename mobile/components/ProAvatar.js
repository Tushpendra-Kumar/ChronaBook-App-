import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Circle, Path } from 'react-native-svg';

/**
 * Circular User Avatar with optional Pro / VIP Multicolor Rainbow Ring & Golden Crown.
 * - isPro = true  -> Multicolor gradient ring + golden crown perched on top of the ring
 * - isPro = false -> Clean standard circular avatar
 */
export default function ProAvatar({
  uri,
  initials = 'U',
  size = 56,
  isPro = false,
  isDark = false,
  borderColor = 'rgba(0,0,0,0.1)',
  bgColor,
  textColor,
  style,
}) {
  const ringStroke = isPro ? Math.max(2.5, size * 0.055) : 1.5;
  const gap = isPro ? Math.max(2, size * 0.04) : 0;
  const innerSize = size - (ringStroke + gap) * 2;
  const r = (size - ringStroke) / 2;
  const crownW = Math.round(size * 0.42);
  const crownH = Math.round(crownW * 0.66);
  const crownTop = -Math.round(crownH * 0.68);

  const fallbackBg = bgColor || (isDark ? '#1F1F26' : '#FFFFFF');
  const fallbackText = textColor || (isDark ? '#FFFFFF' : '#111216');

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'visible',
        },
        style,
      ]}
    >
      {/* Golden Crown perched on top for Pro / Coupon VIP users */}
      {isPro && (
        <View
          pointerEvents="none"
          style={[
            styles.crownWrap,
            { top: crownTop, width: crownW, height: crownH },
          ]}
        >
          <Svg width={crownW} height={crownH} viewBox="0 0 36 24">
            <Defs>
              <LinearGradient id="cbCrownGold" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#FFE066" />
                <Stop offset="55%" stopColor="#F59E0B" />
                <Stop offset="100%" stopColor="#D97706" />
              </LinearGradient>
            </Defs>
            <Path
              d="M3 19L1 6L10 12L18 2L26 12L35 6L33 19Z"
              fill="url(#cbCrownGold)"
              stroke="#78350F"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <Path
              d="M4 19H32V22H4Z"
              fill="#D97706"
              stroke="#78350F"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <Circle cx="18" cy="14" r="2.1" fill="#EF4444" stroke="#78350F" strokeWidth="0.8" />
          </Svg>
        </View>
      )}

      {/* Multicolor Rainbow Ring (Pro) OR Clean Standard Border (Free) */}
      <Svg
        width={size}
        height={size}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id="cbProRainbow" x1="0%" y1="100%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor="#22C55E" />
            <Stop offset="25%" stopColor="#EAB308" />
            <Stop offset="50%" stopColor="#F97316" />
            <Stop offset="72%" stopColor="#EC4899" />
            <Stop offset="88%" stopColor="#8B5CF6" />
            <Stop offset="100%" stopColor="#06B6D4" />
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={isPro ? 'url(#cbProRainbow)' : borderColor}
          strokeWidth={ringStroke}
        />
      </Svg>

      {/* Inner Avatar Circle (DP Image OR Initials) */}
      <View
        style={{
          width: innerSize,
          height: innerSize,
          borderRadius: innerSize / 2,
          overflow: 'hidden',
          backgroundColor: fallbackBg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {uri ? (
          <Image
            source={{ uri }}
            style={{ width: innerSize, height: innerSize, borderRadius: innerSize / 2 }}
            resizeMode="cover"
          />
        ) : (
          <Text
            style={{
              color: fallbackText,
              fontSize: Math.round(innerSize * 0.38),
              fontWeight: '800',
              letterSpacing: 0.4,
            }}
          >
            {String(initials || 'U').toUpperCase().slice(0, 2)}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  crownWrap: {
    position: 'absolute',
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

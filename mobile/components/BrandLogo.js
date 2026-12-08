import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { 
  Path, 
  Circle, 
  Defs, 
  LinearGradient, 
  Stop, 
  G, 
  Rect 
} from 'react-native-svg';

/**
 * BrandLogo — Official ChronaBook Monogram (C+B Fusion)
 * Seamlessly integrates the letters 'C' and 'B' in a luxury golden emblem.
 * 
 * @param {number} size - Outer diameter of the logo (default 72)
 * @param {boolean} showGlow - Whether to render subtle gold glow ring
 */
export default function BrandLogo({ size = 72, showGlow = true, style }) {
  const vbSize = 120; // 120x120 internal vector coordinate space

  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Svg width={size} height={size} viewBox={`0 0 ${vbSize} ${vbSize}`}>
        <Defs>
          {/* Main Luxury Gold Gradient */}
          <LinearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FFE066" stopOpacity="1" />
            <Stop offset="30%" stopColor="#F59E0B" stopOpacity="1" />
            <Stop offset="70%" stopColor="#D97706" stopOpacity="1" />
            <Stop offset="100%" stopColor="#FBBF24" stopOpacity="1" />
          </LinearGradient>

          {/* Deep Radial Glow for Background Disc */}
          <LinearGradient id="bgDisc" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#1C1810" stopOpacity="1" />
            <Stop offset="100%" stopColor="#08080A" stopOpacity="1" />
          </LinearGradient>

          {/* Subtle Outer Ring Gradient */}
          <LinearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#F59E0B" stopOpacity="0.8" />
            <Stop offset="50%" stopColor="#78350F" stopOpacity="0.3" />
            <Stop offset="100%" stopColor="#FBBF24" stopOpacity="0.85" />
          </LinearGradient>

          {/* Highlight Shimmer for D-curve */}
          <LinearGradient id="curveShimmer" x1="0%" y1="0%" x2="100%" y2="50%">
            <Stop offset="0%" stopColor="#FFF3A1" />
            <Stop offset="40%" stopColor="#F59E0B" />
            <Stop offset="100%" stopColor="#B45309" />
          </LinearGradient>
        </Defs>

        {/* Outer Subtle Ambient Ring (Glow) */}
        {showGlow && (
          <Circle
            cx="60"
            cy="60"
            r="56"
            stroke="rgba(245, 158, 11, 0.15)"
            strokeWidth="1.5"
            fill="none"
          />
        )}

        {/* Dark Obsidian Luxury Shield Base */}
        <Circle
          cx="60"
          cy="60"
          r="51"
          fill="url(#bgDisc)"
          stroke="url(#ringGrad)"
          strokeWidth="2.5"
        />

        {/* Concentric Inner Dashed Tech/Diary Ring */}
        <Circle
          cx="60"
          cy="60"
          r="45.5"
          stroke="rgba(245, 158, 11, 0.28)"
          strokeWidth="1"
          strokeDasharray="4 3"
          fill="none"
        />

        {/* ── Monogram: C + B Geometric Signature ── */}
        <G>
          {/* LETTER 'C' */}
          <Path
            d="M 50 42.5
               C 45.5 36.5, 37.5 36, 32.5 41
               C 27 46.5, 27 73.5, 32.5 79
               C 37.5 84, 45.5 83.5, 50 77.5"
            stroke="url(#goldGrad)"
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />

          {/* LETTER 'B' SPINE & DUAL LOOPS */}
          <Path
            d="M 62 37
               V 83
               M 62 37
               H 75
               C 82.5 37, 86.5 41.5, 86.5 48
               C 86.5 54.5, 82.5 59, 75 59
               H 62
               H 76.5
               C 84.5 59, 89 64, 89 71
               C 89 78, 84.5 83, 76.5 83
               H 62"
            stroke="url(#curveShimmer)"
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />

          {/* Top-Left Shimmer Jewel Accent on 'C' Crest */}
          <Circle
            cx="50"
            cy="42.5"
            r="2"
            fill="#FFFFFF"
            opacity="0.88"
          />

          {/* Center Spine Anchor Accent on 'B' */}
          <Circle
            cx="62"
            cy="59"
            r="2"
            fill="#FFF3A1"
            opacity="0.92"
          />
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({});
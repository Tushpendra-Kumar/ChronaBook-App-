import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Linking,
  Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import {
  CURRENT_VERSION,
  fetchLatestVersionInfo,
  compareVersions,
  downloadAndInstallUpdate,
  installCachedUpdate,
} from '../services/updateService';
import { C } from '../constants/theme';
import { useThemedStyles, useDarkColors } from '../utils/useThemedStyles';

export default function AppUpdatesCard({ style }) {
  const styles = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const [status, setStatus] = useState('idle'); // idle | checking | up_to_date | update_available | error
  const [latestInfo, setLatestInfo] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [permissionRequired, setPermissionRequired] = useState(false);

  const handleCheckUpdates = async () => {
    if (status === 'checking') return;
    setStatus('checking');
    setErrorMessage('');

    try {
      const latest = await fetchLatestVersionInfo();
      setLatestInfo(latest);

      const hasNewVersion = compareVersions(latest.version, CURRENT_VERSION) > 0;
      if (hasNewVersion) {
        setStatus('update_available');
      } else {
        setStatus('up_to_date');
      }
    } catch (err) {
      console.warn('[AppUpdatesCard] Check failed:', err);
      setStatus('error');
      setErrorMessage(err.message || 'Unable to connect to GitHub update server.');
    }
  };

  const handleDownloadUpdate = async () => {
    if (downloading) return;
    setErrorMessage('');

    if (permissionRequired) {
      const res = await installCachedUpdate();
      if (res.success) {
        setPermissionRequired(false);
      } else if (res.message) {
        setErrorMessage(res.message);
      }
      return;
    }

    const downloadUrl = latestInfo?.downloadUrl ||
      'https://github.com/Tushpendra-Kumar/ChronaBook-App-/releases/latest/download/ChronaBook.apk';

    setDownloading(true);
    setDownloadProgress(0);
    const res = await downloadAndInstallUpdate(downloadUrl, (pct) => {
      setDownloadProgress(pct);
    });
    setDownloading(false);

    if (!res?.success) {
      if (res?.permissionRequired) {
        setPermissionRequired(true);
      }
      if (res?.message) {
        setErrorMessage(res.message);
      }
    }
  };

  return (
    <View style={[styles.card, style]}>
      {/* Header */}
      <View style={styles.cardHeader}>
        <View style={styles.headerLeft}>
          <View style={styles.iconCircle}>
            <Feather name="arrow-up-circle" size={20} color={dc.icon('#111216')} />
          </View>
          <View>
            <Text style={styles.title}>App Updates</Text>
            <Text style={styles.subtitle}>Live Auto-Update & GitHub Releases</Text>
          </View>
        </View>
        <View style={[styles.versionPill, dc.isDark && { backgroundColor: '#FFFFFF' }]}>
          <Text style={[styles.versionPillText, dc.isDark && { color: '#111216' }]}>v{CURRENT_VERSION}</Text>
        </View>
      </View>

      {/* Check Button */}
      <TouchableOpacity
        style={[styles.checkBtn, dc.isDark && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }, status === 'checking' && styles.checkBtnDisabled]}
        onPress={handleCheckUpdates}
        disabled={status === 'checking'}
        activeOpacity={0.85}
      >
        {status === 'checking' ? (
          <View style={styles.btnRow}>
            <ActivityIndicator size="small" color={dc.isDark ? '#111216' : '#FFFFFF'} style={{ marginRight: 8 }} />
            <Text style={[styles.checkBtnText, dc.isDark && { color: '#111216' }]}>Checking GitHub...</Text>
          </View>
        ) : (
          <View style={styles.btnRow}>
            <Feather name="refresh-cw" size={16} color={dc.isDark ? '#111216' : '#FFFFFF'} style={{ marginRight: 8 }} />
            <Text style={[styles.checkBtnText, dc.isDark && { color: '#111216' }]}>Check for Updates</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Status Output Box */}
      <View style={styles.statusContainer}>
        {status === 'idle' && (
          <View style={styles.statusBoxNeutral}>
            <Feather name="info" size={14} color="#9CA3AF" style={{ marginRight: 6 }} />
            <Text style={styles.statusTextNeutral}>
              Current build: v{CURRENT_VERSION}. Tap above with internet ON to check.
            </Text>
          </View>
        )}

        {status === 'checking' && (
          <View style={styles.statusBoxInfo}>
            <ActivityIndicator size="small" color="#38BDF8" style={{ marginRight: 8 }} />
            <Text style={styles.statusTextInfo}>
              Connecting to GitHub releases & manifest...
            </Text>
          </View>
        )}

        {status === 'up_to_date' && (
          <View style={styles.statusBoxSuccess}>
            <Feather name="check-circle" size={16} color="#10B981" style={{ marginRight: 8 }} />
            <Text style={styles.statusTextSuccess}>
              You're on the latest build (v{CURRENT_VERSION})! All up to date.
            </Text>
          </View>
        )}

        {status === 'update_available' && latestInfo && (
          <View style={styles.updateAvailableBox}>
            <View style={styles.updateTopRow}>
              <View style={styles.newBadge}>
                <Text style={styles.newBadgeText}>✨ New Version: v{latestInfo.version}</Text>
              </View>
              <Text style={styles.dateText}>{latestInfo.releasedAt}</Text>
            </View>

            <View style={styles.notesBox}>
              <Text style={styles.notesTitle}>What's New:</Text>
              <Text style={styles.notesBody}>{latestInfo.notes}</Text>
            </View>

            <TouchableOpacity
              style={[styles.downloadBtn, downloading && styles.checkBtnDisabled]}
              onPress={handleDownloadUpdate}
              disabled={downloading}
              activeOpacity={0.85}
            >
              {downloading ? (
                <View style={styles.btnRow}>
                  <ActivityIndicator size="small" color="#000000" style={{ marginRight: 8 }} />
                  <Text style={styles.downloadBtnText}>
                    Downloading Update... {downloadProgress}%
                  </Text>
                </View>
              ) : (
                <>
                  <Feather name="download" size={16} color="#000000" style={{ marginRight: 8 }} />
                  <Text style={styles.downloadBtnText}>
                    {permissionRequired ? 'Install Downloaded Update' : 'Download & Install Update (APK)'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
            {!!errorMessage && (
              <Text style={[styles.statusTextError, { marginTop: 8 }]}>{errorMessage}</Text>
            )}
          </View>
        )}

        {status === 'error' && (
          <View style={styles.statusBoxError}>
            <Feather name="alert-triangle" size={15} color="#EF4444" style={{ marginRight: 8 }} />
            <Text style={styles.statusTextError}>
              {errorMessage || 'Could not reach GitHub update server. Check your connection.'}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.06)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#111216',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12.5,
    color: '#6E6E73',
    marginTop: 2,
    fontWeight: '400',
  },
  versionPill: {
    backgroundColor: '#111216',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  versionPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  checkBtn: {
    backgroundColor: '#111216',
    borderRadius: 14,
    paddingVertical: 12,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnDisabled: {
    backgroundColor: '#4B5563',
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  statusContainer: {
    marginTop: 12,
  },
  statusBoxNeutral: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  statusTextNeutral: {
    color: '#9CA3AF',
    fontSize: 12,
    flex: 1,
    lineHeight: 16,
  },
  statusBoxInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  statusTextInfo: {
    color: '#38BDF8',
    fontSize: 12,
    flex: 1,
  },
  statusBoxSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  statusTextSuccess: {
    color: '#10B981',
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  statusBoxError: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.30)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  statusTextError: {
    color: '#EF4444',
    fontSize: 12,
    flex: 1,
  },
  updateAvailableBox: {
    backgroundColor: 'rgba(240, 165, 0, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(240, 165, 0, 0.35)',
    borderRadius: 12,
    padding: 12,
  },
  updateTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  newBadge: {
    backgroundColor: '#F0A500',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  newBadgeText: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '700',
  },
  dateText: {
    color: '#9CA3AF',
    fontSize: 11,
  },
  notesBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  notesTitle: {
    color: '#F0A500',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  notesBody: {
    color: '#D1D5DB',
    fontSize: 12,
    lineHeight: 16,
  },
  downloadBtn: {
    flexDirection: 'row',
    backgroundColor: '#F0A500',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  downloadBtnText: {
    color: '#000000',
    fontSize: 13,
    fontWeight: '700',
  },
});

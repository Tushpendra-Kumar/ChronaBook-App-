import React, { useEffect, useState, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  AppState,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import {
  CURRENT_VERSION,
  fetchLatestVersionInfo,
  compareVersions,
  downloadAndInstallUpdate,
  installCachedUpdate,
} from '../services/updateService';

const DISMISS_KEY = 'chronabook_update_dismissed_at';
const HOURS_24_MS = 24 * 60 * 60 * 1000;

export default function UpdatePromptModal() {
  const [visible, setVisible] = useState(false);
  const [latestInfo, setLatestInfo] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [permissionRequired, setPermissionRequired] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const checkingRef = useRef(false);

  const checkAndPrompt = async () => {
    if (checkingRef.current || visible || downloading) return;
    checkingRef.current = true;
    try {
      const dismissedRaw = await AsyncStorage.getItem(DISMISS_KEY);
      if (dismissedRaw) {
        const elapsed = Date.now() - Number(dismissedRaw);
        if (!Number.isNaN(elapsed) && elapsed < HOURS_24_MS) {
          return;
        }
      }

      const latest = await fetchLatestVersionInfo();
      if (latest?.version && compareVersions(latest.version, CURRENT_VERSION) > 0) {
        setLatestInfo(latest);
        setErrorMessage('');
        setPermissionRequired(false);
        setVisible(true);
      }
    } catch {
      // Silent on network/offline errors during background check
    } finally {
      checkingRef.current = false;
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      checkAndPrompt();
    }, 3000);

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        checkAndPrompt();
      }
    });

    return () => {
      clearTimeout(timer);
      sub?.remove?.();
    };
  }, []);

  const handleCancel = async () => {
    if (downloading) return;
    try {
      await AsyncStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
    setVisible(false);
  };

  const handleUpdate = async () => {
    if (downloading) return;
    setErrorMessage('');

    if (permissionRequired) {
      const res = await installCachedUpdate();
      if (res?.success) {
        setPermissionRequired(false);
      } else if (res?.message) {
        setErrorMessage(res.message);
      }
      return;
    }

    const downloadUrl =
      latestInfo?.downloadUrl ||
      'https://github.com/Tushpendra-Kumar/ChronaBook-App-/releases/latest/download/ChronaBook.apk';

    setDownloading(true);
    setProgress(0);
    const res = await downloadAndInstallUpdate(downloadUrl, (pct) => {
      setProgress(pct);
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

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleCancel}
    >
      <View style={s.overlay}>
        <View style={s.card}>
          <View style={s.iconWrap}>
            <Feather name="download-cloud" size={28} color="#111216" />
          </View>

          <Text style={s.title}>Update Available</Text>
          <View style={s.versionBadge}>
            <Text style={s.versionText}>
              v{CURRENT_VERSION} → v{latestInfo?.version || 'Latest'}
            </Text>
          </View>

          <Text style={s.message}>
            A new version of ChronaBook is ready. Please update the app to get the latest features and improvements.
          </Text>

          {downloading && (
            <View style={s.progressWrap}>
              <View style={s.progressHeader}>
                <ActivityIndicator size="small" color="#111216" />
                <Text style={s.progressLabel}>Downloading update... {progress}%</Text>
              </View>
              <View style={s.progressTrack}>
                <View style={[s.progressFill, { width: `${Math.min(progress, 100)}%` }]} />
              </View>
            </View>
          )}

          {errorMessage ? (
            <Text style={s.errorText}>{errorMessage}</Text>
          ) : null}

          <View style={s.btnRow}>
            <TouchableOpacity
              style={[s.cancelBtn, downloading && { opacity: 0.5 }]}
              onPress={handleCancel}
              disabled={downloading}
              activeOpacity={0.8}
            >
              <Text style={s.cancelText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.updateBtn, downloading && { opacity: 0.7 }]}
              onPress={handleUpdate}
              disabled={downloading}
              activeOpacity={0.85}
            >
              <Text style={s.updateText}>
                {permissionRequired
                  ? 'Allow & Install'
                  : downloading
                  ? 'Updating...'
                  : 'Update'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 12,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F2F2F7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111216',
    marginBottom: 8,
    textAlign: 'center',
  },
  versionBadge: {
    backgroundColor: '#F2F2F7',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 12,
  },
  versionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111216',
  },
  message: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  progressWrap: {
    width: '100%',
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111216',
  },
  progressTrack: {
    width: '100%',
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#111216',
    borderRadius: 3,
  },
  errorText: {
    fontSize: 12,
    color: '#DC2626',
    textAlign: 'center',
    marginBottom: 14,
    lineHeight: 17,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111216',
  },
  updateBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#111216',
    alignItems: 'center',
  },
  updateText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

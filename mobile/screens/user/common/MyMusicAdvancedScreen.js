import React, { useContext, useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, SafeAreaView,
  TextInput, Modal, ActivityIndicator, Alert, Platform,
  Linking, FlatList, KeyboardAvoidingView, ScrollView,
  StatusBar, NativeModules, DeviceEventEmitter, PanResponder
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemedStyles, useDarkColors } from '../../../utils/useThemedStyles';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystemRoot from 'expo-file-system';

// Expo SDK 57 moves documentDirectory/copyAsync/getInfoAsync to expo-file-system/legacy
let FileSystem = FileSystemRoot;
try {
  const LegacyFS = require('expo-file-system/legacy');
  if (LegacyFS && (LegacyFS.documentDirectory || LegacyFS.copyAsync)) {
    FileSystem = LegacyFS;
  }
} catch {}

import {
  ChevronLeft, Plus, Search, X, Music, Star, ExternalLink,
  Edit3, Trash2, ChevronDown, Filter, ArrowUpDown, CheckCircle,
  List, ChevronRight, Play, Pause, SkipBack, SkipForward,
  Repeat, Shuffle, FolderPlus, Globe, HardDrive, Upload,
  CheckSquare, Square, Cloud
} from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import SecurityFooter from '../../../components/SecurityFooter';
import { getMusic, addMusic, updateMusic, deleteMusic } from '../../../services/personalDataService';
import { backupMusicToDrive, restoreMusicFromDrive } from '../../../services/googleDriveMusicService';

const { AudioPlayerModule } = NativeModules;

// ── Storage & Display Helpers ─────────────────────────────────────────────────
const PLAYLISTS_KEY = (uid) => `tushu_music_playlists_${uid}`;
const uuid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const BASE_FS_DIR = FileSystem?.documentDirectory || FileSystem?.cacheDirectory || null;
const MUSIC_DIR = BASE_FS_DIR ? `${BASE_FS_DIR}chronabook_music/` : null;

const getPlaylists = async (uid) => {
  try { const d = await AsyncStorage.getItem(PLAYLISTS_KEY(uid)); return d ? JSON.parse(d) : []; }
  catch { return []; }
};
const savePlaylists = async (uid, pl) => AsyncStorage.setItem(PLAYLISTS_KEY(uid), JSON.stringify(pl));

const safeDecode = (str) => {
  if (!str) return '';
  let out = String(str);
  try {
    // Handle single or double URL-encoded filenames (e.g. %20, %23, %F0%9F%92%91)
    if (/%[0-9A-Fa-f]{2}/.test(out)) {
      out = decodeURIComponent(out);
      if (/%[0-9A-Fa-f]{2}/.test(out)) {
        try { out = decodeURIComponent(out); } catch {}
      }
    }
  } catch {}
  return out;
};

const cleanTitleFromFilename = (name) => {
  if (!name) return 'Untitled Track';
  return safeDecode(name)
    .replace(/\.(mp3|m4a|wav|aac|ogg|flac|opus|wma|webm)$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Untitled Track';
};

const displayTitle = (title) => cleanTitleFromFilename(title);

const formatSize = (bytes) => {
  if (!bytes || isNaN(bytes)) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const formatTime = (ms) => {
  if (!ms || isNaN(ms) || ms < 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
};

const isDirectAudioURL = (u) => {
  if (!u) return false;
  return /\.(mp3|m4a|wav|aac|ogg|flac)(\?.*)?$/i.test(u.trim());
};

const normalizeURL = (u) => {
  const t = (u || '').trim();
  if (!t) return '';
  if (/^https?:\/\//i.test(t)) return t;
  if (/^www\./i.test(t)) return `https://${t}`;
  return t;
};

const openExternalURL = async (url) => {
  try {
    if (Platform.OS === 'web') { window.open(url, '_blank', 'noopener,noreferrer'); return true; }
    const ok = await Linking.canOpenURL(url);
    if (ok) { await Linking.openURL(url); return true; }
    return false;
  } catch { return false; }
};

const ensureMusicDir = async () => {
  if (!MUSIC_DIR) return null;
  try {
    const info = await FileSystem.getInfoAsync(MUSIC_DIR);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(MUSIC_DIR, { intermediates: true });
    }
    return MUSIC_DIR;
  } catch {
    return null;
  }
};

const SORT_OPTIONS = [
  { key: 'az', label: 'Name A–Z' },
  { key: 'za', label: 'Name Z–A' },
  { key: 'newest', label: 'Recently Added' },
  { key: 'artist', label: 'Artist A–Z' },
];

const FILTER_OPTIONS = ['All', 'Offline MP3', 'Online Links', 'Favorites'];

// ── Online Link / Edit Modal ──────────────────────────────────────────────────
const SongMetaModal = ({ visible, editing, onClose, onSave }) => {
  const fm = useThemedStyles(baseFm);
  const dc = useDarkColors();
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setTitle(editing?.title ? displayTitle(editing.title) : '');
      setArtist(editing?.artist || '');
      setUrl(editing?.url || '');
      setNotes(editing?.notes || '');
      setError('');
      setSaving(false);
    }
  }, [visible, editing]);

  const handleSave = async () => {
    if (!title.trim()) { setError('Song name is required.'); return; }
    if (!editing && !url.trim()) { setError('Please enter an audio or song URL.'); return; }
    setSaving(true);
    await onSave({
      title: title.trim(),
      artist: artist.trim(),
      url: url.trim() ? normalizeURL(url) : (editing?.url || ''),
      notes: notes.trim(),
      isOffline: editing?.isOffline || false,
    });
    setSaving(false);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={fm.overlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
          <View style={fm.sheet}>
            <View style={fm.header}>
              <Text style={fm.headerTitle}>{editing ? 'Edit Song Info' : 'Add Online Song Link'}</Text>
              <TouchableOpacity onPress={onClose}><X color={dc.icon('#111216')} size={22} /></TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 34 }} keyboardShouldPersistTaps="handled">
              {error ? <Text style={fm.errText}>{error}</Text> : null}

              <Text style={fm.label}>Song Name *</Text>
              <TextInput
                style={fm.input}
                placeholder="e.g. Tum Hi Ho"
                placeholderTextColor={dc.placeholder}
                value={title}
                onChangeText={v => { setTitle(v); setError(''); }}
              />

              <Text style={fm.label}>Artist (optional)</Text>
              <TextInput
                style={fm.input}
                placeholder="e.g. Arijit Singh"
                placeholderTextColor={dc.placeholder}
                value={artist}
                onChangeText={setArtist}
              />

              {(!editing || !editing.localUri) && (
                <>
                  <Text style={fm.label}>Online MP3 / Song URL {!editing ? '*' : '(optional)'}</Text>
                  <TextInput
                    style={fm.input}
                    placeholder="https://example.com/song.mp3 or YouTube link"
                    placeholderTextColor={dc.placeholder}
                    value={url}
                    onChangeText={v => { setUrl(v); setError(''); }}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </>
              )}

              <Text style={fm.label}>Notes (optional)</Text>
              <TextInput
                style={[fm.input, { height: 74, textAlignVertical: 'top' }]}
                placeholder="e.g. Travel / Workout"
                placeholderTextColor={dc.placeholder}
                value={notes}
                onChangeText={setNotes}
                multiline
              />

              <TouchableOpacity style={[fm.saveBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving}>
                {saving ? <ActivityIndicator color="#FFFFFF" size="small" /> : <CheckCircle color="#FFFFFF" size={18} />}
                <Text style={fm.saveBtnText}>{saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Song'}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// ── Playlist Modal ────────────────────────────────────────────────────────────
const PlaylistModal = ({ visible, onClose, playlists, songs, userId, onPlaylistsChange, onPlayPlaylist }) => {
  const pl = useThemedStyles(basePl);
  const dc = useDarkColors();
  const [newName, setNewName] = useState('');
  const [activePl, setActivePl] = useState(null);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    const updated = [...playlists, { id: uuid(), name: newName.trim(), songIds: [], createdAt: new Date().toISOString() }];
    await savePlaylists(userId, updated);
    onPlaylistsChange(updated);
    setNewName('');
  };

  const handleDeletePl = (pItem) => {
    const doIt = async () => {
      const updated = playlists.filter(p => p.id !== pItem.id);
      await savePlaylists(userId, updated);
      onPlaylistsChange(updated);
      if (activePl?.id === pItem.id) setActivePl(null);
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete playlist "${pItem.name}"?`)) doIt();
    } else {
      Alert.alert('Delete Playlist', `Delete "${pItem.name}"?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: doIt }
      ]);
    }
  };

  const toggleSongInPl = async (pItem, songId) => {
    const hasIt = pItem.songIds.includes(songId);
    const updated = playlists.map(p =>
      p.id === pItem.id
        ? { ...p, songIds: hasIt ? p.songIds.filter(id => id !== songId) : [...p.songIds, songId] }
        : p
    );
    await savePlaylists(userId, updated);
    onPlaylistsChange(updated);
    setActivePl(updated.find(p => p.id === pItem.id));
  };

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent onRequestClose={onClose}>
      <View style={pl.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
        <View style={pl.sheet}>
          <View style={pl.header}>
            <TouchableOpacity onPress={() => setActivePl(null)} style={{ opacity: activePl ? 1 : 0 }} disabled={!activePl}>
              <ChevronLeft color={dc.icon('#111216')} size={22} />
            </TouchableOpacity>
            <Text style={pl.headerTitle}>{activePl ? activePl.name : 'My Playlists'}</Text>
            <TouchableOpacity onPress={onClose}><X color={dc.icon('#111216')} size={22} /></TouchableOpacity>
          </View>

          {!activePl ? (
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 36 }}>
              <View style={pl.createRow}>
                <TextInput
                  style={pl.createInput}
                  placeholder="New playlist name..."
                  placeholderTextColor={dc.placeholder}
                  value={newName}
                  onChangeText={setNewName}
                  maxLength={60}
                />
                <TouchableOpacity style={pl.createBtn} onPress={handleCreate}>
                  <Plus color="#FFFFFF" size={19} />
                </TouchableOpacity>
              </View>

              {playlists.length === 0 ? (
                <Text style={pl.emptyText}>No playlists yet. Create one above.</Text>
              ) : playlists.map(p => (
                <TouchableOpacity key={p.id} style={pl.plCard} onPress={() => setActivePl(p)}>
                  <View style={pl.plIconWrap}><List color={dc.icon('#111216')} size={18} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={pl.plName}>{p.name}</Text>
                    <Text style={pl.plCount}>{p.songIds.length} song{p.songIds.length !== 1 ? 's' : ''}</Text>
                  </View>
                  <TouchableOpacity onPress={() => handleDeletePl(p)} style={{ padding: 6 }}>
                    <Trash2 color="#DC2626" size={16} />
                  </TouchableOpacity>
                  <ChevronRight color={dc.muted} size={16} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : (
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 36 }}>
              {activePl.songIds.length > 0 && (
                <TouchableOpacity
                  style={pl.playAllBtn}
                  onPress={() => { onPlayPlaylist(activePl); onClose(); }}
                >
                  <Play color="#FFFFFF" size={16} fill="#FFFFFF" />
                  <Text style={pl.playAllText}>Play Playlist ({activePl.songIds.length})</Text>
                </TouchableOpacity>
              )}
              <Text style={pl.sectionLabel}>SELECT SONGS</Text>
              {songs.length === 0 ? (
                <Text style={pl.emptyText}>Import MP3 songs first to add them here.</Text>
              ) : songs.map(song => {
                const inPl = activePl.songIds.includes(song.id);
                return (
                  <TouchableOpacity key={song.id} style={pl.songRow} onPress={() => toggleSongInPl(activePl, song.id)}>
                    <View style={[pl.checkbox, inPl && pl.checkboxOn]}>
                      {inPl && <CheckCircle color="#FFFFFF" size={14} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={pl.songTitle} numberOfLines={1}>{displayTitle(song.title)}</Text>
                      <Text style={pl.songArtist} numberOfLines={1}>{song.artist || (song.localUri ? 'Offline MP3' : 'Online Link')}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

// ── Clean Apple Music–Style Song Row (No star/pencil/trash clutter!) ──────────
const SongRow = ({
  item,
  isActive,
  isPlaying,
  selectMode,
  isSelected,
  onPress,
  onLongPress,
  s,
  dc,
}) => {
  const isOffline = !!item.localUri;
  const canPlayInApp = isOffline || isDirectAudioURL(item.url);
  const iconMain = isActive ? '#FFFFFF' : dc.icon('#111216');

  return (
    <TouchableOpacity
      style={[
        s.card,
        isActive && !selectMode && s.cardActive,
        isSelected && selectMode && s.cardSelected,
      ]}
      onPress={() => onPress(item)}
      onLongPress={() => onLongPress(item)}
      delayLongPress={260}
      activeOpacity={0.78}
    >
      {selectMode ? (
        <View style={[s.checkBoxWrap, isSelected && s.checkBoxWrapOn]}>
          {isSelected ? (
            <CheckSquare color="#FFFFFF" size={20} />
          ) : (
            <Square color={dc.muted} size={20} />
          )}
        </View>
      ) : (
        <View style={[s.playCircle, isActive && s.playCircleActive]}>
          {isActive && isPlaying ? (
            <Pause color="#FFFFFF" size={17} fill="#FFFFFF" />
          ) : canPlayInApp ? (
            <Play color={iconMain} size={17} fill={iconMain} style={{ marginLeft: 2 }} />
          ) : (
            <ExternalLink color={iconMain} size={16} />
          )}
        </View>
      )}

      <View style={s.cardInfo}>
        <Text style={[s.cardTitle, isActive && !selectMode && s.cardTitleActive]} numberOfLines={1}>
          {displayTitle(item.title)}
        </Text>
        <View style={s.metaLine}>
          <View style={s.sourceBadge}>
            {isOffline ? <HardDrive color="#16A34A" size={11} /> : <Globe color={dc.muted} size={11} />}
            <Text style={[s.sourceBadgeText, isOffline && { color: '#16A34A' }]}>
              {isOffline ? 'Offline' : 'Online'}
            </Text>
          </View>
          {item.artist ? <Text style={s.metaText} numberOfLines={1}>{item.artist}</Text> : null}
          {item.size ? <Text style={s.metaText}>{formatSize(item.size)}</Text> : null}
        </View>
      </View>

      {isActive && !selectMode && (
        <View style={s.nowPlayingPill}>
          <Text style={s.nowPlayingPillText}>{isPlaying ? 'PLAYING' : 'PAUSED'}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

// ── Draggable Scrubbing SeekBar (Tap + Hold & Drag like Apple Music) ─────────
const SeekBar = ({
  progressPct,
  onSeekRatio,
  onScrubRatio,
  trackColor = 'rgba(255,255,255,0.22)',
  fillColor = '#FFFFFF',
  thumbColor = '#FFFFFF',
  height = 5,
  thumbSize = 13,
  containerStyle,
}) => {
  const widthRef = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [dragPct, setDragPct] = useState(0);
  const onSeekRef = useRef(onSeekRatio);
  const onScrubRef = useRef(onScrubRatio);
  onSeekRef.current = onSeekRatio;
  onScrubRef.current = onScrubRatio;

  const getRatio = (x) => {
    if (!widthRef.current || widthRef.current <= 0) return 0;
    return Math.max(0, Math.min(1, x / widthRef.current));
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        const r = getRatio(evt.nativeEvent.locationX);
        setDragging(true);
        setDragPct(r * 100);
        onScrubRef.current?.(r);
      },
      onPanResponderMove: (evt) => {
        const r = getRatio(evt.nativeEvent.locationX);
        setDragPct(r * 100);
        onScrubRef.current?.(r);
      },
      onPanResponderRelease: (evt) => {
        const r = getRatio(evt.nativeEvent.locationX);
        setDragging(false);
        onSeekRef.current?.(r);
      },
      onPanResponderTerminate: (evt) => {
        const r = getRatio(evt.nativeEvent.locationX);
        setDragging(false);
        onSeekRef.current?.(r);
      },
    })
  ).current;

  const shownPct = dragging ? dragPct : Math.max(0, Math.min(100, progressPct || 0));
  const activeThumb = dragging ? thumbSize + 4 : thumbSize;

  return (
    <View
      style={[{ paddingVertical: 10, justifyContent: 'center' }, containerStyle]}
      onLayout={(e) => { widthRef.current = e.nativeEvent.layout.width; }}
      {...panResponder.panHandlers}
    >
      <View style={{ height, borderRadius: height / 2, backgroundColor: trackColor, justifyContent: 'center' }}>
        <View style={{ height, width: `${shownPct}%`, borderRadius: height / 2, backgroundColor: fillColor }} />
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: `${shownPct}%`,
            marginLeft: -(activeThumb / 2),
            width: activeThumb,
            height: activeThumb,
            borderRadius: activeThumb / 2,
            backgroundColor: thumbColor,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.35,
            shadowRadius: 3,
            elevation: 3,
          }}
        />
      </View>
    </View>
  );
};

// ── Apple Music–Style Full-Screen Now Playing Modal ───────────────────────────
const FullPlayerModal = ({
  visible,
  song,
  isPlaying,
  positionMs,
  durationMs,
  isRepeat,
  isShuffle,
  queueIndex,
  queueLength,
  onClose,
  onTogglePlay,
  onNext,
  onPrev,
  onToggleRepeat,
  onToggleShuffle,
  onSeekToRatio,
  onFavorite,
  onEdit,
}) => {
  const dc = useDarkColors();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
  const [fullBarWidth, setFullBarWidth] = useState(280);

  const [scrubMs, setScrubMs] = useState(null);

  if (!song) return null;
  const shownMs = scrubMs !== null ? scrubMs : positionMs;
  const pct = durationMs > 0 ? Math.min(100, (shownMs / durationMs) * 100) : 0;
  const bg = dc.isDark ? '#0B0B0F' : '#FFFFFF';
  const artBg = dc.isDark ? '#191922' : '#111216';
  const textMain = dc.isDark ? '#FFFFFF' : '#111216';
  const textMuted = dc.isDark ? '#A1A1AA' : '#6B7280';
  const trackBg = dc.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(17,18,22,0.12)';
  const fillBg = dc.isDark ? '#FFFFFF' : '#111216';
  const btnBg = dc.isDark ? '#FFFFFF' : '#111216';
  const btnIcon = dc.isDark ? '#111216' : '#FFFFFF';

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <SafeAreaView style={[fp.safe, { backgroundColor: bg, paddingTop: topInset + 8 }]}>
        {/* Top Bar */}
        <View style={fp.topBar}>
          <TouchableOpacity onPress={onClose} style={fp.iconBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <ChevronDown color={textMain} size={28} />
          </TouchableOpacity>
          <View style={{ alignItems: 'center', flex: 1 }}>
            <Text style={[fp.topLabel, { color: textMuted }]}>NOW PLAYING</Text>
            {queueLength > 0 && (
              <Text style={[fp.topSub, { color: textMuted }]}>
                {queueIndex + 1} of {queueLength} · {song.localUri ? 'Offline MP3' : 'Online Stream'}
              </Text>
            )}
          </View>
          <TouchableOpacity onPress={() => onEdit(song)} style={fp.iconBtn}>
            <Edit3 color={textMain} size={20} />
          </TouchableOpacity>
        </View>

        {/* Big Artwork Card */}
        <View style={fp.artSection}>
          <View style={[fp.artCard, { backgroundColor: artBg }]}>
            <Music color="#FFFFFF" size={86} strokeWidth={1.6} />
            <Text style={fp.artTag}>{song.localUri ? 'OFFLINE AUDIO' : 'ONLINE STREAM'}</Text>
          </View>
        </View>

        {/* Title & Favorite */}
        <View style={fp.infoRow}>
          <View style={{ flex: 1, marginRight: 14 }}>
            <Text style={[fp.title, { color: textMain }]} numberOfLines={2}>
              {displayTitle(song.title)}
            </Text>
            <Text style={[fp.artist, { color: textMuted }]} numberOfLines={1}>
              {song.artist || (song.localUri ? 'ChronaBook Offline Library' : 'Online Link')}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => onFavorite(song)}
            style={[fp.favBtn, { backgroundColor: dc.isDark ? '#1F1F26' : '#F2F2F7' }]}
          >
            <Star
              color={song.favorite ? '#F59E0B' : textMain}
              size={22}
              fill={song.favorite ? '#F59E0B' : 'none'}
            />
          </TouchableOpacity>
        </View>

        {/* Seek Bar (Tap + Hold & Drag) */}
        <View style={fp.progressSection}>
          <SeekBar
            progressPct={pct}
            trackColor={trackBg}
            fillColor={fillBg}
            thumbColor={fillBg}
            height={5}
            thumbSize={14}
            onScrubRatio={(ratio) => setScrubMs(durationMs > 0 ? ratio * durationMs : null)}
            onSeekRatio={(ratio) => {
              setScrubMs(null);
              onSeekToRatio(ratio);
            }}
          />
          <View style={fp.timeRow}>
            <Text style={[fp.timeTxt, { color: textMuted }]}>{formatTime(shownMs)}</Text>
            <Text style={[fp.timeTxt, { color: textMuted }]}>{formatTime(durationMs)}</Text>
          </View>
        </View>

        {/* Big Apple Music Controls */}
        <View style={fp.controlsRow}>
          <TouchableOpacity onPress={onToggleShuffle} style={fp.ctrlBtn}>
            <Shuffle color={isShuffle ? '#F59E0B' : textMuted} size={23} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onPrev} style={fp.ctrlBtn}>
            <SkipBack color={textMain} size={32} fill={textMain} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onTogglePlay} style={[fp.bigPlayBtn, { backgroundColor: btnBg }]} activeOpacity={0.85}>
            {isPlaying ? (
              <Pause color={btnIcon} size={34} fill={btnIcon} />
            ) : (
              <Play color={btnIcon} size={34} fill={btnIcon} style={{ marginLeft: 4 }} />
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={onNext} style={fp.ctrlBtn}>
            <SkipForward color={textMain} size={32} fill={textMain} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onToggleRepeat} style={fp.ctrlBtn}>
            <Repeat color={isRepeat ? '#F59E0B' : textMuted} size={23} />
          </TouchableOpacity>
        </View>

        <View style={{ height: Math.max(24, insets.bottom + 12) }} />
      </SafeAreaView>
    </Modal>
  );
};

// ── MAIN SCREEN ───────────────────────────────────────────────────────────────
export default function MyMusicAdvancedScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
  const { user } = useContext(AuthContext);

  const [songs, setSongs] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState('');

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [sort, setSort] = useState('az');
  const [showSort, setShowSort] = useState(false);
  const [showFilter, setShowFilter] = useState(false);

  // Multi-select / Select All state
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());

  const [metaModal, setMetaModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [playlistModal, setPlaylistModal] = useState(false);
  const [fullPlayerVisible, setFullPlayerVisible] = useState(false);
  const [driveModalVisible, setDriveModalVisible] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveStatus, setDriveStatus] = useState('');

  // Audio player state
  const [queue, setQueue] = useState([]);
  const [currentSong, setCurrentSong] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [isRepeat, setIsRepeat] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [barWidth, setBarWidth] = useState(240);

  const webAudioRef = useRef(null);
  const currentSongRef = useRef(null);
  const queueRef = useRef([]);
  const songsRef = useRef([]);
  const repeatRef = useRef(false);
  const shuffleRef = useRef(false);

  useEffect(() => { currentSongRef.current = currentSong; }, [currentSong]);
  useEffect(() => { queueRef.current = queue; }, [queue]);
  useEffect(() => { songsRef.current = songs; }, [songs]);
  useEffect(() => { repeatRef.current = isRepeat; }, [isRepeat]);
  useEffect(() => { shuffleRef.current = isShuffle; }, [isShuffle]);

  const closeMenus = () => {
    if (showFilter) setShowFilter(false);
    if (showSort) setShowSort(false);
  };

  const load = useCallback(async () => {
    if (!user?.user_id) return;
    if (songs.length === 0) setLoading(true);
    try {
      const [data, pl] = await Promise.all([getMusic(user.user_id), getPlaylists(user.user_id)]);
      setSongs(Array.isArray(data) ? data : []);
      setPlaylists(Array.isArray(pl) ? pl : []);
    } catch {
      setSongs([]);
      setPlaylists([]);
    }
    setLoading(false);
  }, [user?.user_id]);

  useFocusEffect(useCallback(() => { load(); }, [user?.user_id]));

  // Poll playback progress while playing
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(async () => {
      try {
        if (Platform.OS === 'web' && webAudioRef.current) {
          setPositionMs((webAudioRef.current.currentTime || 0) * 1000);
          setDurationMs((webAudioRef.current.duration || 0) * 1000);
        } else if (AudioPlayerModule?.getStatus) {
          const st = await AudioPlayerModule.getStatus();
          if (st?.hasTrack) {
            setPositionMs(st.positionMs || 0);
            setDurationMs(st.durationMs || 0);
            if (!st.isPlaying) setIsPlaying(false);
          }
        }
      } catch {}
    }, 500);
    return () => clearInterval(timer);
  }, [isPlaying]);

  // Listen for native track completion -> auto play next / repeat
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = DeviceEventEmitter.addListener('AudioPlayerEnded', () => {
      handleTrackEnded();
    });
    return () => {
      sub.remove();
      AudioPlayerModule?.stop?.().catch(() => {});
    };
  }, []);

  const stopPlayback = async () => {
    try {
      if (Platform.OS === 'web' && webAudioRef.current) {
        webAudioRef.current.pause();
        webAudioRef.current = null;
      } else {
        await AudioPlayerModule?.stop?.();
      }
    } catch {}
    setIsPlaying(false);
    setPositionMs(0);
    setDurationMs(0);
  };

  const playSong = async (song, customQueue = null) => {
    if (!song) return;
    if (customQueue) setQueue(customQueue);

    const playableSource = song.localUri || (isDirectAudioURL(song.url) ? song.url : null);
    if (!playableSource) {
      if (song.url) {
        const ok = await openExternalURL(song.url);
        if (!ok) Alert.alert('Cannot Open', 'Could not open this song URL.');
      } else {
        Alert.alert('No Audio File', 'This track has no offline MP3 file or playable URL.');
      }
      return;
    }

    // Tapping the currently active song opens the Apple Music Full-Screen Player!
    if (currentSongRef.current?.id === song.id && durationMs > 0) {
      setFullPlayerVisible(true);
      return;
    }

    setCurrentSong(song);
    setPositionMs(0);
    setDurationMs(0);

    try {
      if (Platform.OS === 'web') {
        if (webAudioRef.current) {
          webAudioRef.current.pause();
          webAudioRef.current = null;
        }
        const audio = new window.Audio(playableSource);
        audio.onended = () => handleTrackEnded();
        audio.onloadedmetadata = () => setDurationMs((audio.duration || 0) * 1000);
        webAudioRef.current = audio;
        await audio.play();
        setIsPlaying(true);
      } else if (AudioPlayerModule?.loadAndPlay) {
        const res = await AudioPlayerModule.loadAndPlay(playableSource);
        setDurationMs(res?.durationMs || 0);
        setIsPlaying(true);
      } else {
        Alert.alert('Update Required', 'Please install the latest APK update to use the built-in offline MP3 player.');
      }
    } catch {
      setIsPlaying(false);
      Alert.alert('Playback Error', 'Could not play this audio file. Make sure the file is a valid MP3/M4A/WAV.');
    }
  };

  const togglePlayPause = async () => {
    if (!currentSongRef.current) return;
    try {
      if (isPlaying) {
        if (Platform.OS === 'web' && webAudioRef.current) webAudioRef.current.pause();
        else await AudioPlayerModule?.pause?.();
        setIsPlaying(false);
      } else {
        if (Platform.OS === 'web' && webAudioRef.current) await webAudioRef.current.play();
        else await AudioPlayerModule?.resume?.();
        setIsPlaying(true);
      }
    } catch {}
  };

  const getPlayableList = () => {
    const src = queueRef.current.length > 0 ? queueRef.current : songsRef.current;
    return src.filter(item => !!item.localUri || isDirectAudioURL(item.url));
  };

  const handleTrackEnded = () => {
    const cur = currentSongRef.current;
    if (!cur) return;
    if (repeatRef.current) {
      playSong(cur);
      return;
    }
    playNext();
  };

  const playNext = () => {
    const list = getPlayableList();
    if (list.length === 0) return;
    if (shuffleRef.current && list.length > 1) {
      const others = list.filter(x => x.id !== currentSongRef.current?.id);
      const next = others[Math.floor(Math.random() * others.length)];
      playSong(next);
      return;
    }
    const idx = list.findIndex(x => x.id === currentSongRef.current?.id);
    const next = list[(idx + 1) % list.length];
    playSong(next);
  };

  const playPrev = () => {
    const list = getPlayableList();
    if (list.length === 0) return;
    const idx = list.findIndex(x => x.id === currentSongRef.current?.id);
    const prev = list[(idx - 1 + list.length) % list.length];
    playSong(prev);
  };

  const seekToRatio = async (ratio) => {
    if (!durationMs) return;
    const targetMs = Math.max(0, Math.min(1, ratio)) * durationMs;
    setPositionMs(targetMs);
    try {
      if (Platform.OS === 'web' && webAudioRef.current) {
        webAudioRef.current.currentTime = targetMs / 1000;
      } else {
        await AudioPlayerModule?.seekTo?.(targetMs);
      }
    } catch {}
  };

  const handleSeek = (evt) => {
    if (!barWidth) return;
    seekToRatio(evt.nativeEvent.locationX / barWidth);
  };

  // ── Bulk Offline MP3 Import ─────────────────────────────────────────────────
  const handleImportOfflineSongs = async () => {
    closeMenus();
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets || result.assets.length === 0) return;

      setImporting(true);
      const assets = result.assets;
      const musicDir = Platform.OS !== 'web' ? await ensureMusicDir() : null;
      let addedCount = 0;

      for (let i = 0; i < assets.length; i++) {
        const asset = assets[i];
        setImportProgress(`Importing ${i + 1} of ${assets.length}...`);
        const rawName = safeDecode(asset.name || `Song_${Date.now()}_${i}.mp3`);
        const extMatch = rawName.match(/\.(mp3|m4a|wav|aac|ogg|flac|opus|webm)$/i);
        const ext = extMatch ? extMatch[0].toLowerCase() : '.mp3';
        let savedUri = asset.uri;

        if (musicDir && asset.uri) {
          const dest = `${musicDir}${uuid()}${ext}`;
          try {
            await FileSystem.copyAsync({ from: asset.uri, to: dest });
            savedUri = dest;
          } catch {
            savedUri = asset.uri;
          }
        }

        await addMusic(user.user_id, {
          title: cleanTitleFromFilename(rawName),
          artist: '',
          notes: '',
          url: '',
          localUri: savedUri,
          fileName: rawName,
          size: asset.size || 0,
          isOffline: true,
        });
        addedCount++;
      }

      await load();
      setImportProgress('');
      setImporting(false);
      Alert.alert(
        'Songs Imported',
        `${addedCount} song${addedCount !== 1 ? 's' : ''} saved offline! You can play them anytime without internet.`
      );
    } catch {
      setImportProgress('');
      setImporting(false);
      Alert.alert('Import Failed', 'Could not import audio files. Please try again.');
    }
  };

  // ── Filter + Sort ───────────────────────────────────────────────────────────
  const displayed = useMemo(() => {
    let list = [...songs];
    if (filter === 'Offline MP3') list = list.filter(item => !!item.localUri);
    else if (filter === 'Online Links') list = list.filter(item => !item.localUri);
    else if (filter === 'Favorites') list = list.filter(item => item.favorite);

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(item =>
        displayTitle(item.title).toLowerCase().includes(q) ||
        (item.artist || '').toLowerCase().includes(q) ||
        safeDecode(item.fileName || '').toLowerCase().includes(q) ||
        (item.notes || '').toLowerCase().includes(q)
      );
    }

    switch (sort) {
      case 'az': list.sort((a, b) => displayTitle(a.title).localeCompare(displayTitle(b.title), undefined, { numeric: true, sensitivity: 'base' })); break;
      case 'za': list.sort((a, b) => displayTitle(b.title).localeCompare(displayTitle(a.title), undefined, { numeric: true, sensitivity: 'base' })); break;
      case 'artist': list.sort((a, b) => (a.artist || '').localeCompare(b.artist || '', undefined, { numeric: true, sensitivity: 'base' })); break;
      default: list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')); break;
    }
    return list;
  }, [songs, filter, search, sort]);

  const offlineCount = useMemo(() => songs.filter(item => !!item.localUri).length, [songs]);
  const allSelected = displayed.length > 0 && displayed.every(item => selectedIds.has(item.id));

  // ── Multi-Select Helpers ────────────────────────────────────────────────────
  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
  };

  const toggleSelectId = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(displayed.map(item => item.id)));
    }
  };

  const handleRowPress = (item) => {
    closeMenus();
    if (selectMode) {
      toggleSelectId(item.id);
      return;
    }
    playSong(item, displayed);
  };

  const handleRowLongPress = (item) => {
    closeMenus();
    if (!selectMode) {
      setSelectMode(true);
      setSelectedIds(new Set([item.id]));
    } else {
      toggleSelectId(item.id);
    }
  };

  const handleBulkDelete = () => {
    const count = selectedIds.size;
    if (count === 0) return;

    const doDelete = async () => {
      try {
        const toDelete = songs.filter(item => selectedIds.has(item.id));
        if (currentSongRef.current && selectedIds.has(currentSongRef.current.id)) {
          await stopPlayback();
          setCurrentSong(null);
          setFullPlayerVisible(false);
        }
        for (const item of toDelete) {
          if (item.localUri && MUSIC_DIR && item.localUri.startsWith(MUSIC_DIR)) {
            await FileSystem.deleteAsync(item.localUri, { idempotent: true }).catch(() => {});
          }
          await deleteMusic(user.user_id, item.id);
        }
        exitSelectMode();
        await load();
      } catch {
        Alert.alert('Delete Error', 'Could not delete some songs. Please try again.');
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Delete ${count} selected song${count !== 1 ? 's' : ''}?`)) doDelete();
    } else {
      Alert.alert(
        `Delete ${count} Song${count !== 1 ? 's' : ''}?`,
        'Selected songs will be permanently removed from your offline library.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: `Delete (${count})`, style: 'destructive', onPress: doDelete },
        ]
      );
    }
  };

  const handleSaveMeta = async (payload) => {
    try {
      if (editing) {
        await updateMusic(user.user_id, editing.id, { ...payload, updatedAt: new Date().toISOString() });
        if (currentSong?.id === editing.id) setCurrentSong(prev => ({ ...prev, ...payload }));
      } else {
        await addMusic(user.user_id, payload);
      }
      await load();
      setMetaModal(false);
      setEditing(null);
    } catch {}
  };

  const handleFavorite = async (item) => {
    try {
      const nextFav = !item.favorite;
      await updateMusic(user.user_id, item.id, { favorite: nextFav, updatedAt: new Date().toISOString() });
      if (currentSong?.id === item.id) setCurrentSong(prev => ({ ...prev, favorite: nextFav }));
      await load();
    } catch {}
  };

  const handlePlayPlaylist = (pItem) => {
    const plSongs = pItem.songIds.map(id => songs.find(x => x.id === id)).filter(Boolean);
    if (plSongs.length > 0) playSong(plSongs[0], plSongs);
  };

  const handleDriveBackup = async () => {
    if (driveBusy) return;
    setDriveBusy(true);
    setDriveStatus('Starting backup...');
    try {
      const res = await backupMusicToDrive(user, songs, (msg) => setDriveStatus(msg));
      await load();
      setDriveStatus('');
      setDriveBusy(false);
      Alert.alert(
        'Backup Complete',
        `Uploaded ${res.uploadedCount} new song(s) to your Google Drive (ChronaBook_Music folder).\nAlready synced: ${res.skippedCount}.`
      );
    } catch (e) {
      setDriveStatus('');
      setDriveBusy(false);
      Alert.alert('Google Drive Backup', e?.message || 'Backup could not be completed.');
    }
  };

  const handleDriveRestore = async () => {
    if (driveBusy) return;
    setDriveBusy(true);
    setDriveStatus('Checking Google Drive...');
    try {
      const res = await restoreMusicFromDrive(user, songs, (msg) => setDriveStatus(msg));
      await load();
      setDriveStatus('');
      setDriveBusy(false);
      Alert.alert(
        'Restore Complete',
        res.message || `Restored ${res.restoredCount} song(s) from your Google Drive to this phone!`
      );
    } catch (e) {
      setDriveStatus('');
      setDriveBusy(false);
      Alert.alert('Google Drive Restore', e?.message || 'Restore could not be completed.');
    }
  };

  const progressPct = durationMs > 0 ? Math.min(100, (positionMs / durationMs) * 100) : 0;
  const currentQueueIdx = Math.max(0, queue.findIndex(x => x.id === currentSong?.id));

  return (
    <SafeAreaView style={s.safe}>
      {/* HEADER */}
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        {selectMode ? (
          <>
            <TouchableOpacity style={s.selectTopBtn} onPress={handleToggleSelectAll}>
              <Text style={s.selectTopBtnText}>{allSelected ? 'None' : 'Select All'}</Text>
            </TouchableOpacity>
            <Text style={s.headerTitle}>{selectedIds.size} Selected</Text>
            <TouchableOpacity style={s.selectTopBtn} onPress={exitSelectMode}>
              <Text style={s.selectTopBtnText}>Done</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <View style={{ width: 92 }} />
            <Text style={s.headerTitle}>My Music</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <TouchableOpacity
                style={s.headerIconBtn}
                onPress={() => { closeMenus(); setDriveModalVisible(true); }}
              >
                <Cloud color={dc.icon('#111216')} size={21} />
              </TouchableOpacity>
              {songs.length > 0 && (
                <TouchableOpacity
                  style={s.headerIconBtn}
                  onPress={() => { closeMenus(); setSelectMode(true); }}
                >
                  <CheckSquare color={dc.icon('#111216')} size={20} />
                </TouchableOpacity>
              )}
              <TouchableOpacity style={s.headerIconBtn} onPress={() => { closeMenus(); setPlaylistModal(true); }}>
                <List color={dc.icon('#111216')} size={21} />
              </TouchableOpacity>
              <TouchableOpacity style={s.headerIconBtn} onPress={handleImportOfflineSongs} disabled={importing}>
                <FolderPlus color={dc.icon('#111216')} size={22} />
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      {/* SELECT MODE ACTION BAR */}
      {selectMode ? (
        <View style={s.selectBar}>
          <TouchableOpacity style={s.selectAllBtn} onPress={handleToggleSelectAll} activeOpacity={0.8}>
            {allSelected ? (
              <CheckSquare color={dc.icon('#111216')} size={17} />
            ) : (
              <Square color={dc.icon('#111216')} size={17} />
            )}
            <Text style={s.selectAllText}>
              {allSelected ? 'Deselect All' : `Select All (${displayed.length})`}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.bulkDeleteBtn, selectedIds.size === 0 && { opacity: 0.45 }]}
            onPress={handleBulkDelete}
            disabled={selectedIds.size === 0}
            activeOpacity={0.85}
          >
            <Trash2 color="#FFFFFF" size={16} />
            <Text style={s.bulkDeleteText}>Delete ({selectedIds.size})</Text>
          </TouchableOpacity>
        </View>
      ) : (
        /* IMPORT ACTION STRIP */
        <View style={s.actionStrip}>
          <TouchableOpacity style={s.importBtn} onPress={handleImportOfflineSongs} disabled={importing} activeOpacity={0.85}>
            {importing ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Upload color="#FFFFFF" size={17} />
            )}
            <Text style={s.importBtnText}>
              {importing ? (importProgress || 'Importing...') : 'Import Offline MP3'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={s.onlineBtn}
            onPress={() => { closeMenus(); setEditing(null); setMetaModal(true); }}
            activeOpacity={0.8}
          >
            <Globe color={dc.icon('#111216')} size={16} />
            <Text style={s.onlineBtnText}>Add Link</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* SEARCH + FILTER */}
      <View style={s.searchWrap}>
        <View style={s.searchBar}>
          <Search color={dc.muted} size={17} />
          <TextInput
            style={s.searchInput}
            placeholder="Search songs or artists..."
            placeholderTextColor={dc.placeholder}
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}><X color={dc.muted} size={16} /></TouchableOpacity>
          ) : null}
        </View>

        <View style={s.controlRow}>
          <TouchableOpacity style={s.ctrlBtn} onPress={() => { setShowFilter(p => !p); setShowSort(false); }}>
            <Filter color={dc.icon('#111216')} size={13} />
            <Text style={s.ctrlText}>{filter}</Text>
            <ChevronDown color={dc.muted} size={11} />
          </TouchableOpacity>
          <TouchableOpacity style={s.ctrlBtn} onPress={() => { setShowSort(p => !p); setShowFilter(false); }}>
            <ArrowUpDown color={dc.icon('#111216')} size={13} />
            <Text style={s.ctrlText}>{SORT_OPTIONS.find(o => o.key === sort)?.label}</Text>
            <ChevronDown color={dc.muted} size={11} />
          </TouchableOpacity>
          <Text style={s.countText}>{offlineCount} offline · {songs.length} total</Text>
        </View>

        {showFilter && (
          <View style={s.dropdown}>
            {FILTER_OPTIONS.map(opt => (
              <TouchableOpacity key={opt} style={s.dropOpt} onPress={() => { setFilter(opt); setShowFilter(false); }}>
                <Text style={[s.dropText, filter === opt && { color: dc.text, fontWeight: '700' }]}>{opt}</Text>
                {filter === opt && <CheckCircle color={dc.icon('#111216')} size={14} />}
              </TouchableOpacity>
            ))}
          </View>
        )}
        {showSort && (
          <View style={s.dropdown}>
            {SORT_OPTIONS.map(o => (
              <TouchableOpacity key={o.key} style={s.dropOpt} onPress={() => { setSort(o.key); setShowSort(false); }}>
                <Text style={[s.dropText, sort === o.key && { color: dc.text, fontWeight: '700' }]}>{o.label}</Text>
                {sort === o.key && <CheckCircle color={dc.icon('#111216')} size={14} />}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Transparent outside-tap overlay: closes All / Sort dropdown when tapping ANYWHERE else */}
      {(showFilter || showSort) && (
        <TouchableOpacity
          activeOpacity={1}
          onPress={closeMenus}
          style={s.menuBackdrop}
        />
      )}

      {/* SONG LIST */}
      {loading ? (
        <View style={s.center}><ActivityIndicator color={dc.icon('#111216')} size="large" /></View>
      ) : songs.length === 0 ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <View style={s.emptyWrap}>
            <View style={s.emptyIconWrap}>
              <Music color={dc.icon('#111216')} size={38} />
            </View>
            <Text style={s.emptyTitle}>No offline songs yet</Text>
            <Text style={s.emptySub}>
              Select 1 or 100+ MP3 files from your phone to save them offline and listen anytime without internet.
            </Text>
            <TouchableOpacity style={s.emptyBtn} onPress={handleImportOfflineSongs}>
              <Upload color="#FFFFFF" size={18} />
              <Text style={s.emptyBtnText}>Import MP3 Songs</Text>
            </TouchableOpacity>
          </View>
          <SecurityFooter />
        </ScrollView>
      ) : displayed.length === 0 ? (
        <View style={s.emptyWrap}>
          <Search color={dc.muted} size={40} />
          <Text style={s.emptyTitle}>No matching songs</Text>
          <TouchableOpacity style={s.emptyBtn} onPress={() => { setSearch(''); setFilter('All'); }}>
            <Text style={s.emptyBtnText}>Reset Filters</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={displayed}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <SongRow
              item={item}
              isActive={currentSong?.id === item.id}
              isPlaying={isPlaying}
              selectMode={selectMode}
              isSelected={selectedIds.has(item.id)}
              onPress={handleRowPress}
              onLongPress={handleRowLongPress}
              s={s}
              dc={dc}
            />
          )}
          contentContainerStyle={[s.list, currentSong && !selectMode && { paddingBottom: 150 }]}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={<><SecurityFooter /><View style={{ height: 24 }} /></>}
        />
      )}

      {/* NOW PLAYING MINI-PLAYER BAR (Tap title to open Apple Music Full-Screen!) */}
      {currentSong && !selectMode && (
        <View style={[s.playerBar, { backgroundColor: '#111216', borderColor: '#27272A', borderWidth: dc.isDark ? 1 : 0 }]}>
          <TouchableOpacity
            style={s.playerTop}
            activeOpacity={0.85}
            onPress={() => { closeMenus(); setFullPlayerVisible(true); }}
          >
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={[s.playerTitle, { color: '#FFFFFF' }]} numberOfLines={1}>{displayTitle(currentSong.title)}</Text>
              <Text style={[s.playerSub, { color: '#A1A1AA' }]} numberOfLines={1}>
                {currentSong.localUri ? 'Offline MP3' : 'Online Stream'} · {formatTime(positionMs)} / {formatTime(durationMs)} · Tap for full screen
              </Text>
            </View>
            <TouchableOpacity onPress={async () => { await stopPlayback(); setCurrentSong(null); }} style={{ padding: 4 }}>
              <X color="#A1A1AA" size={18} />
            </TouchableOpacity>
          </TouchableOpacity>

          <SeekBar
            progressPct={progressPct}
            trackColor="rgba(255,255,255,0.22)"
            fillColor="#FFFFFF"
            thumbColor="#FFFFFF"
            height={4}
            thumbSize={12}
            containerStyle={{ paddingVertical: 8, marginBottom: 6 }}
            onSeekRatio={seekToRatio}
          />

          <View style={s.playerControls}>
            <TouchableOpacity onPress={() => setIsShuffle(v => !v)} style={s.ctrlIconBtn}>
              <Shuffle color={isShuffle ? '#F59E0B' : '#9CA3AF'} size={18} />
            </TouchableOpacity>
            <TouchableOpacity onPress={playPrev} style={s.ctrlIconBtn}>
              <SkipBack color="#FFFFFF" size={22} fill="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={togglePlayPause}
              activeOpacity={0.85}
              style={[s.mainPlayBtn, { backgroundColor: '#FFFFFF', borderWidth: 0 }]}
            >
              {isPlaying ? (
                <Pause color="#111216" size={22} fill="#111216" />
              ) : (
                <Play color="#111216" size={22} fill="#111216" style={{ marginLeft: 2 }} />
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={playNext} style={s.ctrlIconBtn}>
              <SkipForward color="#FFFFFF" size={22} fill="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setIsRepeat(v => !v)} style={s.ctrlIconBtn}>
              <Repeat color={isRepeat ? '#F59E0B' : '#9CA3AF'} size={18} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Apple Music Full-Screen Player */}
      <FullPlayerModal
        visible={fullPlayerVisible}
        song={currentSong}
        isPlaying={isPlaying}
        positionMs={positionMs}
        durationMs={durationMs}
        isRepeat={isRepeat}
        isShuffle={isShuffle}
        queueIndex={currentQueueIdx}
        queueLength={queue.length || songs.length}
        onClose={() => setFullPlayerVisible(false)}
        onTogglePlay={togglePlayPause}
        onNext={playNext}
        onPrev={playPrev}
        onToggleRepeat={() => setIsRepeat(v => !v)}
        onToggleShuffle={() => setIsShuffle(v => !v)}
        onSeekToRatio={seekToRatio}
        onFavorite={handleFavorite}
        onEdit={(song) => { setFullPlayerVisible(false); setEditing(song); setMetaModal(true); }}
      />

      <SongMetaModal
        visible={metaModal}
        editing={editing}
        onClose={() => { setMetaModal(false); setEditing(null); }}
        onSave={handleSaveMeta}
      />

      <PlaylistModal
        visible={playlistModal}
        onClose={() => setPlaylistModal(false)}
        playlists={playlists}
        songs={songs}
        userId={user?.user_id}
        onPlaylistsChange={setPlaylists}
        onPlayPlaylist={handlePlayPlaylist}
      />

      {/* Google Drive Cloud Sync Modal */}
      <Modal
        visible={driveModalVisible}
        animationType="fade"
        transparent
        statusBarTranslucent
        onRequestClose={() => !driveBusy && setDriveModalVisible(false)}
      >
        <View style={s.driveOverlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => !driveBusy && setDriveModalVisible(false)} />
          <View style={s.driveCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Cloud color={dc.icon('#111216')} size={22} />
                <Text style={s.driveTitle}>Google Drive Sync</Text>
              </View>
              <TouchableOpacity onPress={() => !driveBusy && setDriveModalVisible(false)}>
                <X color={dc.icon('#111216')} size={20} />
              </TouchableOpacity>
            </View>
            <Text style={s.driveSub}>
              Save your offline MP3 songs privately in your own 15 GB Google Drive ({user?.email || 'signed-in Gmail'}) — folder: ChronaBook_Music. Restore them on any phone anytime!
            </Text>

            {driveBusy ? (
              <View style={{ alignItems: 'center', paddingVertical: 18, gap: 10 }}>
                <ActivityIndicator color={dc.icon('#111216')} size="large" />
                <Text style={s.driveStatus}>{driveStatus || 'Syncing with Google Drive...'}</Text>
              </View>
            ) : (
              <View style={{ gap: 10, marginTop: 14 }}>
                <TouchableOpacity style={s.drivePrimaryBtn} onPress={handleDriveBackup} activeOpacity={0.85}>
                  <Upload color="#FFFFFF" size={17} />
                  <Text style={s.drivePrimaryBtnText}>Backup to Google Drive ({offlineCount} MP3)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.driveSecondaryBtn} onPress={handleDriveRestore} activeOpacity={0.85}>
                  <HardDrive color={dc.icon('#111216')} size={17} />
                  <Text style={s.driveSecondaryBtnText}>Restore / Download from Drive</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const fp = StyleSheet.create({
  safe: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 24 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 8 },
  iconBtn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  topLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1.4 },
  topSub: { fontSize: 11.5, fontWeight: '600', marginTop: 2 },
  artSection: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 18 },
  artCard: {
    width: '86%', aspectRatio: 1, maxWidth: 320, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center', gap: 18,
    shadowColor: '#000', shadowOffset: { width: 0, height: 18 }, shadowOpacity: 0.28, shadowRadius: 28, elevation: 14,
  },
  artTag: { color: 'rgba(255,255,255,0.65)', fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  artist: { fontSize: 15, fontWeight: '500', marginTop: 4 },
  favBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  progressSection: { marginBottom: 20 },
  seekTouch: { paddingVertical: 12 },
  track: { height: 5, borderRadius: 3, position: 'relative', justifyContent: 'center' },
  fill: { height: 5, borderRadius: 3 },
  thumb: { width: 13, height: 13, borderRadius: 7, position: 'absolute', marginLeft: -6.5 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  timeTxt: { fontSize: 12, fontWeight: '600' },
  controlsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, marginBottom: 14 },
  ctrlBtn: { padding: 10 },
  bigPlayBtn: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', elevation: 6 },
});

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F5F7' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB', backgroundColor: '#FFFFFF'
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#111216', flex: 1, textAlign: 'center' },
  headerIconBtn: { padding: 5 },
  selectTopBtn: { paddingHorizontal: 6, paddingVertical: 4 },
  selectTopBtnText: { fontSize: 14, fontWeight: '700', color: '#111216' },

  selectBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: 12, gap: 10,
  },
  selectAllBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#FFFFFF', borderRadius: 13, borderWidth: 1, borderColor: '#E5E7EB',
    paddingVertical: 11,
  },
  selectAllText: { fontSize: 13.5, fontWeight: '700', color: '#111216' },
  bulkDeleteBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#DC2626', borderRadius: 13, paddingHorizontal: 18, paddingVertical: 11,
  },
  bulkDeleteText: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },

  actionStrip: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12 },
  importBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#111216', borderRadius: 13, paddingVertical: 12
  },
  importBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  onlineBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#FFFFFF', borderRadius: 13, borderWidth: 1, borderColor: '#E5E7EB',
    paddingHorizontal: 14, paddingVertical: 12
  },
  onlineBtnText: { color: '#111216', fontSize: 13.5, fontWeight: '700' },

  searchWrap: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, zIndex: 30 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB',
    paddingHorizontal: 14, height: 44, marginBottom: 8
  },
  searchInput: { flex: 1, color: '#111216', fontSize: 14, ...Platform.select({ web: { outlineStyle: 'none' } }) },

  controlRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ctrlBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB',
    paddingHorizontal: 11, paddingVertical: 7
  },
  ctrlText: { fontSize: 12, color: '#111216', fontWeight: '600' },
  countText: { marginLeft: 'auto', fontSize: 11.5, color: '#6B7280', fontWeight: '600' },

  menuBackdrop: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 25,
    backgroundColor: 'transparent',
  },
  dropdown: {
    position: 'absolute', top: 96, left: 16, right: 16, zIndex: 100,
    backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB',
    overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.12, shadowRadius: 14, elevation: 8
  },
  dropOpt: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  dropText: { fontSize: 14, color: '#111216' },

  list: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 40 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB',
    padding: 12, marginBottom: 8
  },
  cardActive: { borderColor: '#111216', borderWidth: 1.5, backgroundColor: '#F9FAFB' },
  cardSelected: { borderColor: '#DC2626', borderWidth: 1.5, backgroundColor: '#FEF2F2' },
  checkBoxWrap: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: '#F2F2F7', justifyContent: 'center', alignItems: 'center'
  },
  checkBoxWrapOn: { backgroundColor: '#DC2626' },
  playCircle: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: '#F2F2F7', justifyContent: 'center', alignItems: 'center'
  },
  playCircleActive: { backgroundColor: '#111216' },
  cardInfo: { flex: 1 },
  cardTitle: { fontSize: 14.5, fontWeight: '700', color: '#111216', marginBottom: 3 },
  cardTitleActive: { fontWeight: '800' },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sourceBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#F2F2F7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  sourceBadgeText: { fontSize: 10.5, fontWeight: '700', color: '#6B7280' },
  metaText: { fontSize: 11.5, color: '#6B7280', maxWidth: 130 },
  nowPlayingPill: {
    backgroundColor: '#111216', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6,
  },
  nowPlayingPillText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800', letterSpacing: 0.6 },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingVertical: 50 },
  emptyIconWrap: { width: 76, height: 76, borderRadius: 24, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: '#111216', marginBottom: 6 },
  emptySub: { fontSize: 13.5, color: '#6B7280', textAlign: 'center', lineHeight: 20, marginBottom: 22 },
  emptyBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#111216', borderRadius: 12, paddingHorizontal: 22, paddingVertical: 13 },
  emptyBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14.5 },

  playerBar: {
    position: 'absolute', left: 12, right: 12, bottom: 12,
    backgroundColor: '#111216', borderRadius: 20, padding: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.28, shadowRadius: 14, elevation: 10
  },
  playerTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  playerTitle: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800' },
  playerSub: { color: '#9CA3AF', fontSize: 11.5, marginTop: 2 },
  progressTrack: { height: 5, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 3, overflow: 'hidden', marginBottom: 12 },
  progressFill: { height: '100%', backgroundColor: '#FFFFFF', borderRadius: 3 },
  playerControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  ctrlIconBtn: { padding: 8 },
  mainPlayBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center' },

  driveOverlay: { flex: 1, backgroundColor: 'rgba(17,18,22,0.58)', justifyContent: 'center', padding: 22 },
  driveCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#E5E7EB' },
  driveTitle: { fontSize: 17.5, fontWeight: '800', color: '#111216' },
  driveSub: { fontSize: 13, color: '#6B7280', lineHeight: 19 },
  driveStatus: { fontSize: 13, fontWeight: '600', color: '#111216', textAlign: 'center' },
  drivePrimaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#111216', borderRadius: 13, paddingVertical: 14,
  },
  drivePrimaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  driveSecondaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#F2F2F7', borderRadius: 13, borderWidth: 1, borderColor: '#E5E7EB', paddingVertical: 14,
  },
  driveSecondaryBtnText: { color: '#111216', fontSize: 14, fontWeight: '700' },
});

const baseFm = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(17,18,22,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '88%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 18, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  headerTitle: { fontSize: 17.5, fontWeight: '800', color: '#111216' },
  label: { fontSize: 12.5, color: '#6B7280', marginTop: 12, marginBottom: 6, fontWeight: '700' },
  input: { backgroundColor: '#F5F5F7', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 14, paddingVertical: 12, color: '#111216', fontSize: 14, ...Platform.select({ web: { outlineStyle: 'none' } }) },
  errText: { color: '#DC2626', fontSize: 13, fontWeight: '600', marginBottom: 6 },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#111216', borderRadius: 13, paddingVertical: 15, marginTop: 20 },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15.5 },
});

const basePl = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(17,18,22,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '86%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 18, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#111216' },
  createRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  createInput: { flex: 1, backgroundColor: '#F5F5F7', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 14, paddingVertical: 12, color: '#111216', fontSize: 14 },
  createBtn: { width: 46, height: 46, borderRadius: 12, backgroundColor: '#111216', justifyContent: 'center', alignItems: 'center' },
  emptyText: { color: '#6B7280', fontSize: 13.5, textAlign: 'center', paddingVertical: 24 },
  plCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F5F5F7', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', padding: 13, marginBottom: 8, gap: 12 },
  plIconWrap: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB', justifyContent: 'center', alignItems: 'center' },
  plName: { fontSize: 15, fontWeight: '700', color: '#111216' },
  plCount: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  playAllBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#111216', borderRadius: 12, paddingVertical: 12, marginBottom: 14 },
  playAllText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  sectionLabel: { fontSize: 11, color: '#6B7280', fontWeight: '800', letterSpacing: 0.8, marginBottom: 8 },
  songRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  checkbox: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: '#D1D5DB', justifyContent: 'center', alignItems: 'center' },
  checkboxOn: { backgroundColor: '#111216', borderColor: '#111216' },
  songTitle: { fontSize: 14, fontWeight: '600', color: '#111216' },
  songArtist: { fontSize: 12, color: '#6B7280', marginTop: 1 },
});

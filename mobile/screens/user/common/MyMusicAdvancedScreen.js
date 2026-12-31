import React, { useContext, useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, SafeAreaView,
  TextInput, Modal, ActivityIndicator, Alert, Platform,
  Linking, FlatList, KeyboardAvoidingView, ScrollView,
  StatusBar, NativeModules, DeviceEventEmitter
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
  Repeat, Shuffle, FolderPlus, Globe, HardDrive, Upload
} from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import SecurityFooter from '../../../components/SecurityFooter';
import { getMusic, addMusic, updateMusic, deleteMusic } from '../../../services/personalDataService';

const { AudioPlayerModule } = NativeModules;

// ── Storage Helpers ───────────────────────────────────────────────────────────
const PLAYLISTS_KEY = (uid) => `tushu_music_playlists_${uid}`;
const uuid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const BASE_FS_DIR = FileSystem?.documentDirectory || FileSystem?.cacheDirectory || null;
const MUSIC_DIR = BASE_FS_DIR ? `${BASE_FS_DIR}chronabook_music/` : null;

const getPlaylists = async (uid) => {
  try { const d = await AsyncStorage.getItem(PLAYLISTS_KEY(uid)); return d ? JSON.parse(d) : []; }
  catch { return []; }
};
const savePlaylists = async (uid, pl) => AsyncStorage.setItem(PLAYLISTS_KEY(uid), JSON.stringify(pl));

const cleanTitleFromFilename = (name) => {
  if (!name) return 'Untitled Track';
  return name
    .replace(/\.(mp3|m4a|wav|aac|ogg|flac|opus|wma|webm)$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Untitled Track';
};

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
      setTitle(editing?.title || '');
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
                placeholderTextColor="#9CA3AF"
                value={title}
                onChangeText={v => { setTitle(v); setError(''); }}
              />

              <Text style={fm.label}>Artist (optional)</Text>
              <TextInput
                style={fm.input}
                placeholder="e.g. Arijit Singh"
                placeholderTextColor="#9CA3AF"
                value={artist}
                onChangeText={setArtist}
              />

              {(!editing || !editing.localUri) && (
                <>
                  <Text style={fm.label}>Online MP3 / Song URL {!editing ? '*' : '(optional)'}</Text>
                  <TextInput
                    style={fm.input}
                    placeholder="https://example.com/song.mp3 or YouTube link"
                    placeholderTextColor="#9CA3AF"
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
                placeholderTextColor="#9CA3AF"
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
                  placeholderTextColor="#9CA3AF"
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
                  <ChevronRight color="#9CA3AF" size={16} />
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
                      <Text style={pl.songTitle} numberOfLines={1}>{song.title}</Text>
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

// ── Song Row ──────────────────────────────────────────────────────────────────
const SongRow = ({ item, isActive, isPlaying, onPlay, onEdit, onDelete, onFavorite, s, dc }) => {
  const isOffline = !!item.localUri;
  const canPlayInApp = isOffline || isDirectAudioURL(item.url);
  const iconMain = isActive ? '#FFFFFF' : dc.icon('#111216');

  return (
    <TouchableOpacity
      style={[s.card, isActive && s.cardActive]}
      onPress={() => onPlay(item)}
      activeOpacity={0.78}
    >
      <View style={[s.playCircle, isActive && s.playCircleActive]}>
        {isActive && isPlaying ? (
          <Pause color="#FFFFFF" size={17} fill="#FFFFFF" />
        ) : canPlayInApp ? (
          <Play color={iconMain} size={17} fill={iconMain} style={{ marginLeft: 2 }} />
        ) : (
          <ExternalLink color={iconMain} size={16} />
        )}
      </View>

      <View style={s.cardInfo}>
        <Text style={[s.cardTitle, isActive && s.cardTitleActive]} numberOfLines={1}>{item.title}</Text>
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

      <View style={s.rowActions}>
        <TouchableOpacity onPress={() => onFavorite(item)} style={s.miniAction}>
          <Star
            color={item.favorite ? dc.icon('#111216') : dc.muted}
            size={17}
            fill={item.favorite ? dc.icon('#111216') : 'none'}
          />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onEdit(item)} style={s.miniAction}>
          <Edit3 color={dc.muted} size={16} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onDelete(item)} style={s.miniAction}>
          <Trash2 color="#DC2626" size={16} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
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

  const [metaModal, setMetaModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [playlistModal, setPlaylistModal] = useState(false);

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

    // If tapping same active song, toggle play/pause
    if (currentSongRef.current?.id === song.id && durationMs > 0) {
      togglePlayPause();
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
    } catch (e) {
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

  const handleSeek = async (evt) => {
    if (!durationMs || !barWidth) return;
    const x = Math.max(0, Math.min(evt.nativeEvent.locationX, barWidth));
    const targetMs = (x / barWidth) * durationMs;
    setPositionMs(targetMs);
    try {
      if (Platform.OS === 'web' && webAudioRef.current) {
        webAudioRef.current.currentTime = targetMs / 1000;
      } else {
        await AudioPlayerModule?.seekTo?.(targetMs);
      }
    } catch {}
  };

  // ── Bulk Offline MP3 Import ─────────────────────────────────────────────────
  const handleImportOfflineSongs = async () => {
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
        const rawName = asset.name || `Song_${Date.now()}_${i}.mp3`;
        const extMatch = rawName.match(/\.(mp3|m4a|wav|aac|ogg|flac|opus|webm)$/i);
        const ext = extMatch ? extMatch[0].toLowerCase() : '.mp3';
        let savedUri = asset.uri;

        if (musicDir && asset.uri) {
          const dest = `${musicDir}${uuid()}${ext}`;
          try {
            await FileSystem.copyAsync({ from: asset.uri, to: dest });
            savedUri = dest;
          } catch {
            // Fallback to picker URI if copy fails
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
    } catch (e) {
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
        (item.title || '').toLowerCase().includes(q) ||
        (item.artist || '').toLowerCase().includes(q) ||
        (item.fileName || '').toLowerCase().includes(q) ||
        (item.notes || '').toLowerCase().includes(q)
      );
    }

    switch (sort) {
      case 'az': list.sort((a, b) => (a.title || '').localeCompare(b.title || '', undefined, { numeric: true, sensitivity: 'base' })); break;
      case 'za': list.sort((a, b) => (b.title || '').localeCompare(a.title || '', undefined, { numeric: true, sensitivity: 'base' })); break;
      case 'artist': list.sort((a, b) => (a.artist || '').localeCompare(b.artist || '', undefined, { numeric: true, sensitivity: 'base' })); break;
      default: list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')); break;
    }
    return list;
  }, [songs, filter, search, sort]);

  const offlineCount = useMemo(() => songs.filter(item => !!item.localUri).length, [songs]);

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
      await updateMusic(user.user_id, item.id, { favorite: !item.favorite, updatedAt: new Date().toISOString() });
      await load();
    } catch {}
  };

  const handleDelete = (item) => {
    const doIt = async () => {
      try {
        if (currentSongRef.current?.id === item.id) {
          await stopPlayback();
          setCurrentSong(null);
        }
        if (item.localUri && MUSIC_DIR && item.localUri.startsWith(MUSIC_DIR)) {
          await FileSystem.deleteAsync(item.localUri, { idempotent: true }).catch(() => {});
        }
        await deleteMusic(user.user_id, item.id);
        await load();
      } catch {}
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete "${item.title}"?`)) doIt();
    } else {
      Alert.alert('Delete Song', `Remove "${item.title}" from your library?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: doIt }
      ]);
    }
  };

  const handlePlayPlaylist = (pItem) => {
    const plSongs = pItem.songIds.map(id => songs.find(x => x.id === id)).filter(Boolean);
    if (plSongs.length > 0) playSong(plSongs[0], plSongs);
  };

  const progressPct = durationMs > 0 ? Math.min(100, (positionMs / durationMs) * 100) : 0;

  return (
    <SafeAreaView style={s.safe}>
      {/* HEADER */}
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        <View style={{ width: 52 }} />
        <Text style={s.headerTitle}>My Music</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <TouchableOpacity style={s.headerIconBtn} onPress={() => setPlaylistModal(true)}>
            <List color={dc.icon('#111216')} size={21} />
          </TouchableOpacity>
          <TouchableOpacity style={s.headerIconBtn} onPress={handleImportOfflineSongs} disabled={importing}>
            <FolderPlus color={dc.icon('#111216')} size={22} />
          </TouchableOpacity>
        </View>
      </View>

      {/* IMPORT ACTION STRIP */}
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
          onPress={() => { setEditing(null); setMetaModal(true); }}
          activeOpacity={0.8}
        >
          <Globe color={dc.icon('#111216')} size={16} />
          <Text style={s.onlineBtnText}>Add Link</Text>
        </TouchableOpacity>
      </View>

      {/* SEARCH + FILTER */}
      <View style={s.searchWrap}>
        <View style={s.searchBar}>
          <Search color="#6B7280" size={17} />
          <TextInput
            style={s.searchInput}
            placeholder="Search songs or artists..."
            placeholderTextColor="#9CA3AF"
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}><X color="#6B7280" size={16} /></TouchableOpacity>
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
          <Search color="#9CA3AF" size={40} />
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
              onPlay={(song) => playSong(song, displayed)}
              onEdit={(song) => { setEditing(song); setMetaModal(true); }}
              onDelete={handleDelete}
              onFavorite={handleFavorite}
              s={s}
              dc={dc}
            />
          )}
          contentContainerStyle={[s.list, currentSong && { paddingBottom: 150 }]}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={<><SecurityFooter /><View style={{ height: 24 }} /></>}
        />
      )}

      {/* NOW PLAYING MINI-PLAYER BAR */}
      {currentSong && (
        <View style={s.playerBar}>
          <View style={s.playerTop}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={s.playerTitle} numberOfLines={1}>{currentSong.title}</Text>
              <Text style={s.playerSub} numberOfLines={1}>
                {currentSong.localUri ? 'Offline MP3' : 'Online Stream'} · {formatTime(positionMs)} / {formatTime(durationMs)}
              </Text>
            </View>
            <TouchableOpacity onPress={async () => { await stopPlayback(); setCurrentSong(null); }} style={{ padding: 4 }}>
              <X color="#9CA3AF" size={18} />
            </TouchableOpacity>
          </View>

          {/* Interactive Progress Bar */}
          <TouchableOpacity
            activeOpacity={0.9}
            style={s.progressTrack}
            onLayout={e => setBarWidth(e.nativeEvent.layout.width)}
            onPress={handleSeek}
          >
            <View style={[s.progressFill, { width: `${progressPct}%` }]} />
          </TouchableOpacity>

          <View style={s.playerControls}>
            <TouchableOpacity onPress={() => setIsShuffle(v => !v)} style={s.ctrlIconBtn}>
              <Shuffle color={isShuffle ? '#FFFFFF' : '#6B7280'} size={18} />
            </TouchableOpacity>
            <TouchableOpacity onPress={playPrev} style={s.ctrlIconBtn}>
              <SkipBack color="#FFFFFF" size={22} fill="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity onPress={togglePlayPause} style={s.mainPlayBtn}>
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
              <Repeat color={isRepeat ? '#FFFFFF' : '#6B7280'} size={18} />
            </TouchableOpacity>
          </View>
        </View>
      )}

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
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F5F7' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12,
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB', backgroundColor: '#FFFFFF'
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#111216', flex: 1, textAlign: 'center' },
  headerIconBtn: { padding: 4 },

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

  searchWrap: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, zIndex: 20 },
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

  dropdown: {
    position: 'absolute', top: 96, left: 16, right: 16, zIndex: 100,
    backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB',
    overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 6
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
  metaText: { fontSize: 11.5, color: '#6B7280', maxWidth: 120 },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  miniAction: { padding: 6 },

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

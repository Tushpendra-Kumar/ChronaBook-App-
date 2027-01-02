/**
 * googleDriveMusicService.js
 * Backs up & restores ChronaBook Offline MP3 songs directly to/from
 * the user's OWN 15 GB free Google Drive (`ChronaBook_Music` folder).
 * - Zero Firebase Storage / server cost (₹0 forever)
 * - Private per-user Google account (scope: drive.file)
 * - Works across multiple Android phones with the same Gmail ID
 */
import { NativeModules, Platform } from 'react-native';
import * as FileSystemRoot from 'expo-file-system';
import { addMusic, updateMusic } from './personalDataService';

let FileSystem = FileSystemRoot;
try {
  const LegacyFS = require('expo-file-system/legacy');
  if (LegacyFS && (LegacyFS.documentDirectory || LegacyFS.uploadAsync)) {
    FileSystem = LegacyFS;
  }
} catch {}

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_NAME = 'ChronaBook_Music';
const INDEX_FILE_NAME = 'chronabook_music_index.json';

const BASE_FS_DIR = FileSystem?.documentDirectory || FileSystem?.cacheDirectory || null;
const MUSIC_DIR = BASE_FS_DIR ? `${BASE_FS_DIR}chronabook_music/` : null;

const getMimeFromName = (name = '') => {
  const lower = name.toLowerCase();
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.aac')) return 'audio/aac';
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.flac')) return 'audio/flac';
  if (lower.endsWith('.webm')) return 'audio/webm';
  return 'audio/mpeg';
};

const ensureMusicDir = async () => {
  if (!MUSIC_DIR) throw new Error('Device storage unavailable.');
  const info = await FileSystem.getInfoAsync(MUSIC_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(MUSIC_DIR, { intermediates: true });
  }
  return MUSIC_DIR;
};

const requestDriveToken = async (email) => {
  if (Platform.OS !== 'android') {
    throw new Error('Google Drive Music Sync is currently supported on Android APK.');
  }
  const picker = NativeModules?.GoogleAccountPicker;
  if (!picker || typeof picker.getDriveAccessToken !== 'function') {
    throw new Error('Please install the latest APK update to enable Google Drive Sync.');
  }
  return await picker.getDriveAccessToken(email);
};

const driveFetchJson = async (url, token, options = {}) => {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch {}
  if (!res.ok) {
    const msg = json?.error?.message || `Google Drive error (${res.status})`;
    if (res.status === 403 && /Drive API has not been used|disabled/i.test(msg)) {
      throw new Error('Google Drive API is not enabled yet in Google Cloud Console (project: chronabook-3cdbd).');
    }
    throw new Error(msg);
  }
  return json;
};

const findOrCreateFolder = async (token) => {
  const q = encodeURIComponent(
    `name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const found = await driveFetchJson(`${DRIVE_API}/files?q=${q}&fields=files(id,name)&spaces=drive`, token);
  if (found?.files?.length > 0) return found.files[0].id;

  const created = await driveFetchJson(`${DRIVE_API}/files?fields=id,name`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  return created.id;
};

const findIndexFileId = async (token, folderId) => {
  const q = encodeURIComponent(`name='${INDEX_FILE_NAME}' and '${folderId}' in parents and trashed=false`);
  const found = await driveFetchJson(`${DRIVE_API}/files?q=${q}&fields=files(id,name)`, token);
  return found?.files?.[0]?.id || null;
};

const saveIndexToDrive = async (token, folderId, items) => {
  const existingId = await findIndexFileId(token, folderId);
  const payload = JSON.stringify({ updatedAt: new Date().toISOString(), songs: items });

  if (existingId) {
    const res = await fetch(`${DRIVE_UPLOAD_API}/files/${existingId}?uploadType=media`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: payload,
    });
    if (!res.ok) throw new Error('Failed to update music index on Google Drive.');
    return existingId;
  }

  const boundary = 'cb_drive_boundary_' + Date.now();
  const meta = JSON.stringify({ name: INDEX_FILE_NAME, parents: [folderId], mimeType: 'application/json' });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${payload}\r\n--${boundary}--`;

  const res = await fetch(`${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  if (!res.ok) throw new Error('Failed to save music index to Google Drive.');
  const json = await res.json();
  return json.id;
};

const uploadBinaryAudioFile = async (token, folderId, localUri, fileName) => {
  const mimeType = getMimeFromName(fileName);
  // Step 1: Start resumable upload session (best for large MP3 files without loading into RAM)
  const startRes = await fetch(`${DRIVE_UPLOAD_API}/files?uploadType=resumable&fields=id,name,size`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': mimeType,
    },
    body: JSON.stringify({
      name: fileName,
      parents: [folderId],
    }),
  });
  if (!startRes.ok) {
    const t = await startRes.text();
    throw new Error(`Could not start Drive upload: ${t || startRes.status}`);
  }
  const uploadUrl = startRes.headers.get('location') || startRes.headers.get('Location');
  if (!uploadUrl) throw new Error('Google Drive did not return an upload URL.');

  // Step 2: Stream local file directly to Google Drive via native uploadAsync
  const uploadRes = await FileSystem.uploadAsync(uploadUrl, localUri, {
    httpMethod: 'PUT',
    uploadType: FileSystem.FileSystemUploadType?.BINARY_CONTENT ?? 0,
    headers: {
      'Content-Type': mimeType,
    },
  });
  if (uploadRes.status < 200 || uploadRes.status >= 300) {
    throw new Error(`Upload failed (${uploadRes.status})`);
  }
  const json = JSON.parse(uploadRes.body || '{}');
  return json.id;
};

/**
 * Backup all local offline songs to user's Google Drive (`ChronaBook_Music` folder).
 * Skips songs that already have a `driveFileId`.
 */
export const backupMusicToDrive = async (user, songs, onProgress) => {
  const email = String(user?.email || '').trim().toLowerCase();
  const userId = user?.user_id;
  if (!email) throw new Error('Please sign in with Google first.');

  onProgress?.('Connecting to Google Drive...');
  const token = await requestDriveToken(email);
  const folderId = await findOrCreateFolder(token);

  const offlineSongs = (songs || []).filter((s) => !!s.localUri);
  let uploadedCount = 0;
  let skippedCount = 0;
  const manifest = [];

  for (let i = 0; i < (songs || []).length; i++) {
    const song = songs[i];
    if (!song.localUri) {
      // Online link — save metadata in index too!
      manifest.push({
        id: song.id,
        title: song.title,
        artist: song.artist || '',
        url: song.url || '',
        notes: song.notes || '',
        favorite: Boolean(song.favorite),
        isOffline: false,
      });
      continue;
    }

    if (song.driveFileId) {
      skippedCount++;
      manifest.push({
        id: song.id,
        title: song.title,
        artist: song.artist || '',
        notes: song.notes || '',
        fileName: song.fileName || `${song.title}.mp3`,
        size: song.size || 0,
        favorite: Boolean(song.favorite),
        isOffline: true,
        driveFileId: song.driveFileId,
      });
      continue;
    }

    const info = await FileSystem.getInfoAsync(song.localUri);
    if (!info.exists) continue;

    onProgress?.(`Uploading ${uploadedCount + skippedCount + 1}/${offlineSongs.length}: ${song.title}`);
    const safeName = (song.fileName || `${song.title}.mp3`).replace(/[/\\?%*:|"<>]/g, '_');
    const driveFileId = await uploadBinaryAudioFile(token, folderId, song.localUri, safeName);
    await updateMusic(userId, song.id, { driveFileId, driveBackedUpAt: new Date().toISOString() });
    uploadedCount++;

    manifest.push({
      id: song.id,
      title: song.title,
      artist: song.artist || '',
      notes: song.notes || '',
      fileName: safeName,
      size: song.size || info.size || 0,
      favorite: Boolean(song.favorite),
      isOffline: true,
      driveFileId,
    });
  }

  onProgress?.('Saving library index...');
  await saveIndexToDrive(token, folderId, manifest);

  return { uploadedCount, skippedCount, totalInDrive: manifest.length };
};

/**
 * Restore all songs from user's Google Drive (`ChronaBook_Music` folder) to this phone.
 * Downloads only songs missing locally.
 */
export const restoreMusicFromDrive = async (user, existingSongs, onProgress) => {
  const email = String(user?.email || '').trim().toLowerCase();
  const userId = user?.user_id;
  if (!email) throw new Error('Please sign in with Google first.');

  onProgress?.('Connecting to Google Drive...');
  const token = await requestDriveToken(email);
  const folderId = await findOrCreateFolder(token);
  const indexId = await findIndexFileId(token, folderId);

  if (!indexId) {
    return { restoredCount: 0, message: 'No backup found in your Google Drive yet. Tap "Backup to Drive" on your first phone.' };
  }

  onProgress?.('Reading Google Drive library...');
  const idxRes = await fetch(`${DRIVE_API}/files/${indexId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!idxRes.ok) throw new Error('Could not read music backup index from Google Drive.');
  const idxData = await idxRes.json();
  const remoteSongs = Array.isArray(idxData?.songs) ? idxData.songs : [];

  if (remoteSongs.length === 0) {
    return { restoredCount: 0, message: 'Your Google Drive music backup is empty.' };
  }

  const existingDriveIds = new Set((existingSongs || []).map((s) => s.driveFileId).filter(Boolean));
  const existingUrls = new Set((existingSongs || []).map((s) => s.url).filter(Boolean));
  const dir = await ensureMusicDir();
  let restoredCount = 0;

  for (let i = 0; i < remoteSongs.length; i++) {
    const r = remoteSongs[i];
    if (!r.isOffline) {
      if (r.url && !existingUrls.has(r.url)) {
        await addMusic(userId, {
          title: r.title || 'Online Track',
          artist: r.artist || '',
          url: r.url,
          notes: r.notes || '',
          favorite: Boolean(r.favorite),
          isOffline: false,
        });
        restoredCount++;
      }
      continue;
    }

    if (!r.driveFileId || existingDriveIds.has(r.driveFileId)) continue;

    onProgress?.(`Downloading ${restoredCount + 1}: ${r.title || 'Song'}`);
    const safeName = (r.fileName || `${r.title || 'song'}.mp3`).replace(/[/\\?%*:|"<>]/g, '_');
    const extMatch = safeName.match(/\.(mp3|m4a|wav|aac|ogg|flac|opus|webm)$/i);
    const ext = extMatch ? extMatch[0].toLowerCase() : '.mp3';
    const dest = `${dir}${Date.now().toString(36)}_${i}${ext}`;

    const dlRes = await FileSystem.downloadAsync(
      `${DRIVE_API}/files/${encodeURIComponent(r.driveFileId)}?alt=media`,
      dest,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (dlRes.status < 200 || dlRes.status >= 300) continue;

    await addMusic(userId, {
      title: r.title || 'Restored Song',
      artist: r.artist || '',
      notes: r.notes || '',
      url: '',
      localUri: dest,
      fileName: safeName,
      size: r.size || 0,
      favorite: Boolean(r.favorite),
      isOffline: true,
      driveFileId: r.driveFileId,
    });
    restoredCount++;
  }

  return { restoredCount, totalRemote: remoteSongs.length };
};

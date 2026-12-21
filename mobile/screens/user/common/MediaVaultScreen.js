import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, SafeAreaView, Alert, Platform, ScrollView } from 'react-native';
import { AuthContext } from '../../../context/AuthContext';
import { getVaultFiles, addVaultFile } from '../../../services/personalDataService';
import { moveToRecycleBin } from '../../../services/recycleBinService';
import { useThemedStyles, useDarkColors } from '../../../utils/useThemedStyles';
import SecurityFooter from '../../../components/SecurityFooter';
import { C } from '../../../constants/theme';
import ParticleBackground from '../../../components/ParticleBackground';
import { Image as ImageIcon, Video, Music, FileText, Plus, Trash2, FolderOpen } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';

export default function MediaVaultScreen({ navigation }) {
  const styles = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const { user } = useContext(AuthContext);
  const userId = user?.user_id || user?.id || user?.email || 'default_user';
  const [files, setFiles] = useState([]);
  const [activeTab, setActiveTab] = useState('Photos');
  
  const tabs = [
    { name: 'Photos', icon: ImageIcon, typePrefix: 'image' },
    { name: 'Videos', icon: Video, typePrefix: 'video' },
    { name: 'Music', icon: Music, typePrefix: 'audio' },
    { name: 'Documents', icon: FileText, typePrefix: 'application' }
  ];

  useEffect(() => {
    if (userId) loadFiles();
  }, [userId]);

  const loadFiles = async () => {
    const allFiles = await getVaultFiles(userId);
    setFiles(allFiles);
  };

  const pickImageOrVideo = async (mediaType) => {
    try {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(
            'Permission Required',
            'Please allow photo/media library access from Settings to add files to Media Vault.'
          );
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: mediaType === 'video' ? ['videos'] : ['images'],
        allowsEditing: false,
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const fileName = asset.fileName || `${mediaType}_${Date.now()}.${mediaType === 'video' ? 'mp4' : 'jpg'}`;
        const fileData = {
          name: fileName,
          uri: asset.uri,
          type: asset.mimeType || (mediaType === 'video' ? 'video/mp4' : 'image/jpeg'),
          size: asset.fileSize ? (asset.fileSize / (1024 * 1024)).toFixed(2) + ' MB' : 'Saved locally',
          category: mediaType === 'video' ? 'Videos' : 'Photos',
          originalLocation: 'Media Vault',
          createdAt: Date.now(),
        };
        await addVaultFile(userId, fileData);
        await loadFiles();
      }
    } catch (e) {
      // Fallback to DocumentPicker if ImagePicker fails on any Android OEM
      try {
        const fallback = await DocumentPicker.getDocumentAsync({
          type: mediaType === 'video' ? 'video/*' : 'image/*',
          copyToCacheDirectory: true,
        });
        if (!fallback.canceled && fallback.assets && fallback.assets.length > 0) {
          const asset = fallback.assets[0];
          const fileData = {
            name: asset.name || `${mediaType}_${Date.now()}`,
            uri: asset.uri,
            type: asset.mimeType || (mediaType === 'video' ? 'video/mp4' : 'image/jpeg'),
            size: asset.size ? (asset.size / (1024 * 1024)).toFixed(2) + ' MB' : 'Saved locally',
            category: mediaType === 'video' ? 'Videos' : 'Photos',
            originalLocation: 'Media Vault',
            createdAt: Date.now(),
          };
          await addVaultFile(userId, fileData);
          await loadFiles();
        }
      } catch (err) {
        Alert.alert('Could Not Open Gallery', err?.message || e?.message || 'Please try again.');
      }
    }
  };

  const pickDocumentOrAudio = async (isAudio) => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: isAudio ? 'audio/*' : '*/*',
        copyToCacheDirectory: true,
      });
      if (!result.canceled && (result.type === 'success' || (result.assets && result.assets.length > 0))) {
        const asset = result.assets ? result.assets[0] : result;
        const fileData = {
          name: asset.name || `${isAudio ? 'audio' : 'doc'}_${Date.now()}`,
          uri: asset.uri,
          type: asset.mimeType || (isAudio ? 'audio/mp3' : 'application/pdf'),
          size: asset.size ? (asset.size / (1024 * 1024)).toFixed(2) + ' MB' : 'Saved locally',
          category: isAudio ? 'Music' : 'Documents',
          originalLocation: 'Media Vault',
          createdAt: Date.now(),
        };
        await addVaultFile(userId, fileData);
        await loadFiles();
      }
    } catch (e) {
      Alert.alert('Could Not Open Files', e?.message || 'Please try again.');
    }
  };

  const handleAdd = () => {
    if (activeTab === 'Photos') pickImageOrVideo('image');
    else if (activeTab === 'Videos') pickImageOrVideo('video');
    else if (activeTab === 'Music') pickDocumentOrAudio(true);
    else pickDocumentOrAudio(false);
  };

  const handleDelete = async (file) => {
    Alert.alert('Move to Recycle Bin?', `${file.name} will be moved to the Recycle Bin and can be restored within 30 days.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Move to Bin', style: 'destructive', onPress: async () => {
        await moveToRecycleBin(userId, file);
        loadFiles();
      }}
    ]);
  };
  
  // For web since Alert doesn't work well
  const handleDeleteWeb = async (file) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`Move ${file.name} to Recycle Bin?`)) {
        await moveToRecycleBin(userId, file);
        loadFiles();
      }
    } else {
      handleDelete(file);
    }
  };

  const filteredFiles = files.filter(f => f.category === activeTab);

  return (
    <SafeAreaView style={styles.container}>
      <ParticleBackground />

      <View style={styles.tabContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingHorizontal: 16}}>
          {tabs.map(tab => (
            <TouchableOpacity 
              key={tab.name} 
              style={[styles.tab, activeTab === tab.name && styles.activeTab]}
              onPress={() => setActiveTab(tab.name)}
            >
              <tab.icon size={16} color={activeTab === tab.name ? '#FFFFFF' : '#6B7280'} />
              <Text style={[styles.tabText, activeTab === tab.name && styles.activeTabText]}>{tab.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={filteredFiles}
        keyExtractor={item => item.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        ListFooterComponent={<SecurityFooter />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <FolderOpen size={48} color={C.textMuted} style={{marginBottom: 16}} />
            <Text style={styles.emptyTitle}>No {activeTab}</Text>
            <Text style={styles.emptySub}>Click the + button below to add {activeTab.toLowerCase()} to your vault.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.iconBox}>
               {activeTab === 'Photos' && <ImageIcon size={24} color={dc.icon('#111216')} />}
               {activeTab === 'Videos' && <Video size={24} color={dc.icon('#111216')} />}
               {activeTab === 'Music' && <Music size={24} color={dc.icon('#111216')} />}
               {activeTab === 'Documents' && <FileText size={24} color={dc.icon('#111216')} />}
            </View>
            <View style={styles.cardMain}>
              <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.cardMeta}>{item.size} • {new Date(item.createdAt).toLocaleDateString()}</Text>
            </View>
            <TouchableOpacity onPress={() => handleDeleteWeb(item)} style={styles.deleteBtn}>
              <Trash2 size={20} color={C.error} />
            </TouchableOpacity>
          </View>
        )}
      />

      <TouchableOpacity style={styles.fab} onPress={handleAdd} activeOpacity={0.85}>
        <Plus size={26} color="#FFFFFF" strokeWidth={2.5} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F7' },
  tabContainer: { marginTop: 12, marginBottom: 8, height: 42 },
  tab: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#FFFFFF', marginRight: 10, borderWidth: 1, borderColor: '#E5E7EB' },
  activeTab: { backgroundColor: '#111216', borderColor: '#111216' },
  tabText: { color: '#6B7280', marginLeft: 8, fontWeight: '600' },
  activeTabText: { color: '#FFFFFF', fontWeight: '700' },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 12, marginBottom: 12 },
  iconBox: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#F2F2F7', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  cardMain: { flex: 1 },
  cardName: { color: '#111216', fontSize: 15, fontWeight: '700', marginBottom: 4 },
  cardMeta: { color: '#6B7280', fontSize: 12 },
  deleteBtn: { padding: 10 },
  fab: { position: 'absolute', bottom: 24, right: 24, width: 56, height: 56, borderRadius: 28, backgroundColor: '#111216', justifyContent: 'center', alignItems: 'center', elevation: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8 },
  emptyContainer: { alignItems: 'center', marginTop: 80 },
  emptyTitle: { color: '#111216', fontSize: 18, fontWeight: '800', marginBottom: 8 },
  emptySub: { color: '#6B7280', textAlign: 'center', paddingHorizontal: 40 }
});

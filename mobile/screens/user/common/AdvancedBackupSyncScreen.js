import React, { useContext, useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, Switch, Alert, Modal, ActivityIndicator, Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import { ChevronRight, Cloud, CloudOff, HardDrive, History, DownloadCloud, Trash2, CheckCircle, RefreshCcw, FileJson, Info } from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import SecurityFooter from '../../../components/SecurityFooter';
import { 
    fetchAvailableDataScopes, 
    getBackupHistory, 
    createLocalBackup, 
    restoreLocalBackup, 
    exportBackupToFile,
    deleteBackup 
} from '../../../services/backupService';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function AdvancedBackupSyncScreen({ navigation }) {
    const s = useThemedStyles(baseStyles);
    const insets = useSafeAreaInsets();
    const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
    const { user } = useContext(AuthContext);
    
    const [history, setHistory] = useState([]);
    const [scopes, setScopes] = useState([]);
    const [selectedScopes, setSelectedScopes] = useState([]);
    
    const [isBackingUp, setIsBackingUp] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    
    // Auto backup fake state
    const [autoBackup, setAutoBackup] = useState(false);
    const [backupFreq, setBackupFreq] = useState('Manual'); // Daily, Weekly, Manual
    
    // Modals
    const [scopeModal, setScopeModal] = useState(false);
    const [historyModal, setHistoryModal] = useState(false);
    
    useEffect(() => {
        const available = fetchAvailableDataScopes();
        setScopes(available);
        loadHistory();
        loadPreferences(available);
    }, []);
    
    const loadPreferences = async (available) => {
        try {
            const prefs = await AsyncStorage.getItem(`tushu_backup_prefs_${user?.user_id}`);
            if (prefs) {
                const parsed = JSON.parse(prefs);
                setAutoBackup(parsed.autoBackup ?? false);
                setBackupFreq(parsed.backupFreq ?? 'Manual');
                if (parsed.selectedScopes && Array.isArray(parsed.selectedScopes)) {
                    const validIds = (available || fetchAvailableDataScopes()).map(s => s.id);
                    const valid = parsed.selectedScopes.filter(id => validIds.includes(id));
                    setSelectedScopes(valid.length > 0 ? valid : validIds);
                } else {
                    setSelectedScopes((available || fetchAvailableDataScopes()).map(s => s.id));
                }
            } else {
                setSelectedScopes((available || fetchAvailableDataScopes()).map(s => s.id));
            }
        } catch(e) {
            setSelectedScopes((available || fetchAvailableDataScopes()).map(s => s.id));
        }
    };

    const savePreferences = async (newPrefs) => {
        try {
            await AsyncStorage.setItem(`tushu_backup_prefs_${user?.user_id}`, JSON.stringify(newPrefs));
        } catch(e) {}
    };

    const loadHistory = async () => {
        if (user?.user_id) {
            const h = await getBackupHistory(user.user_id);
            setHistory(h);
        }
    };

    const handleBackupNow = async () => {
        if (selectedScopes.length === 0) {
            if (Platform.OS === 'web') {
                window.alert('Select Data\n\nPlease select at least one data category to backup.');
            } else {
                Alert.alert("Select Data", "Please select at least one data category to backup.");
            }
            return;
        }
        setIsBackingUp(true);
        try {
            await createLocalBackup(user.user_id, selectedScopes);
            await loadHistory();
            if (Platform.OS === 'web') {
                window.alert('Backup Successful\n\nYour data backup has been created securely.');
            } else {
                Alert.alert("Backup Successful", "Your local data backup has been created securely.");
            }
        } catch (error) {
            console.error('[Backup] Backup failed:', error);
            if (Platform.OS === 'web') {
                window.alert('Backup Failed\n\nAn error occurred: ' + (error.message || 'Unknown error.'));
            } else {
                Alert.alert("Backup Failed", "An error occurred while creating the backup.");
            }
        } finally {
            setIsBackingUp(false);
        }
    };

    const handleSyncNow = () => {
        if (Platform.OS === 'web') {
            window.alert('Cloud Setup Required\n\nCurrently, there is no active cloud backend configuration for this account to perform real-time synchronization. Please use local Backup & Restore for offline preservation until Cloud is provisioned.');
            return;
        }
        Alert.alert(
            "Cloud Setup Required", 
            "Currently, there is no active cloud backend configuration for this account to perform real-time synchronization. \n\nPlease use local Backup & Restore for offline preservation until Cloud is provisioned.",
            [{ text: "OK", style: "cancel" }]
        );
    };

    const handleRestore = (backupId) => {
        if (Platform.OS === 'web') {
            if (window.confirm('Restore Backup\n\nRestoring a backup will replace your current active data for the included categories. A safety snapshot will be created before restoring.\n\nContinue?')) {
                restoreLocalBackup(user.user_id, backupId).then(() => {
                    Alert.alert("Restore Complete", "Data has been successfully restored.");
                    loadHistory();
                }).catch(e => {
                    Alert.alert("Restore Failed", "Failed to restore backup data.");
                });
            }
            return;
        }
        Alert.alert(
            "Restore Backup",
            "Restoring a backup will replace your current active data for the included categories. A safety snapshot will be created before restoring.\n\nContinue?",
            [
                { text: "Cancel", style: "cancel" },
                { text: "Continue", style: "destructive", onPress: async () => {
                    try {
                        await restoreLocalBackup(user.user_id, backupId);
                        Alert.alert("Restore Complete", "Data has been successfully restored.");
                        loadHistory();
                    } catch(e) {
                        Alert.alert("Restore Failed", "Failed to restore backup data.");
                    }
                }}
            ]
        );
    };

    const handleDeleteBackup = (backupId) => {
        if (Platform.OS === 'web') {
            if (window.confirm('Delete this backup?\n\nThis backup will be permanently removed from backup history.')) {
                deleteBackup(user.user_id, backupId).then(() => loadHistory());
            }
            return;
        }
        Alert.alert(
            "Delete this backup?",
            "This backup will be permanently removed from backup history.",
            [
                { text: "Cancel", style: "cancel" },
                { text: "Delete", style: "destructive", onPress: async () => {
                    await deleteBackup(user.user_id, backupId);
                    loadHistory();
                }}
            ]
        );
    };

    const handleExportBackup = async (backupId) => {
        try {
            await exportBackupToFile(user.user_id, backupId);
        } catch (e) {
            Alert.alert("Export Failed", "Could not export backup file.");
        }
    };

    const formatBytes = (bytes) => {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    const formatDate = (ts) => {
        const d = new Date(ts);
        return d.toLocaleDateString() + ' ' + d.toLocaleTimeString();
    };

    const isBackedUp = history.length > 0;
    const lastBackup = isBackedUp ? history[0] : null;

    return (
        <SafeAreaView style={s.safe}>
            <View style={[s.header, { paddingTop: topInset + 10 }]}>
                <View style={{ width: 28 }} />
                <Text style={s.headerTitle}>Advanced Backup & Sync</Text>
                <View style={{ width: 28 }} />
            </View>

            <ScrollView contentContainerStyle={s.scroll}>
                
                {/* STATUS DASHBOARD */}
                <View style={s.statusCard}>
                    <View style={s.statusRow}>
                        <View style={s.statusIconWrap}>
                            {isBackedUp ? <CheckCircle color="#4ADE80" size={22} /> : <HardDrive color="#FFFFFF" size={22} />}
                        </View>
                        <View style={s.statusTextWrap}>
                            <Text style={s.statusLabel}>Backup Status</Text>
                            <Text style={[s.statusValue, { color: isBackedUp ? '#4ADE80' : '#FFFFFF' }]}>
                                {isBackedUp ? 'Backed Up' : 'Not Backed Up'}
                            </Text>
                        </View>
                    </View>
                    
                    <View style={s.statusDivider} />

                    <View style={s.statusRow}>
                        <View style={[s.statusIconWrap, { backgroundColor: 'rgba(248,113,113,0.16)', borderColor: 'rgba(248,113,113,0.35)' }]}>
                            <CloudOff color="#F87171" size={22} />
                        </View>
                        <View style={s.statusTextWrap}>
                            <Text style={s.statusLabel}>Sync Status</Text>
                            <Text style={[s.statusValue, { color: '#F87171' }]}>Not Connected</Text>
                        </View>
                    </View>

                    <View style={s.statusDivider} />

                    <View style={s.statusDetailRow}>
                        <Text style={s.statusDetailLabel}>Last Local Backup:</Text>
                        <Text style={s.statusDetailValue}>{lastBackup ? formatDate(lastBackup.timestamp) : 'Never'}</Text>
                    </View>
                    <View style={[s.statusDetailRow, { marginBottom: 0 }]}>
                        <Text style={s.statusDetailLabel}>Storage Usage:</Text>
                        <Text style={s.statusDetailValue}>{lastBackup ? formatBytes(lastBackup.sizeBytes) : '0 B'}</Text>
                    </View>
                </View>

                {/* PRIMARY ACTIONS */}
                <View style={s.actionRow}>
                    <TouchableOpacity 
                        style={s.actionBtn} 
                        onPress={handleBackupNow}
                        disabled={isBackingUp}
                    >
                        {isBackingUp ? (
                            <ActivityIndicator color="#FFFFFF" size="small" />
                        ) : (
                            <>
                                <HardDrive color="#FFFFFF" size={19} />
                                <Text style={s.actionBtnText}>Backup Now</Text>
                            </>
                        )}
                    </TouchableOpacity>

                    <TouchableOpacity style={s.actionBtnSec} onPress={handleSyncNow}>
                        <RefreshCcw color="#111216" size={19} />
                        <Text style={s.actionBtnTextSec}>Sync Now</Text>
                    </TouchableOpacity>
                </View>

                {/* SETTINGS GROUP */}
                <Text style={s.sectionTitle}>BACKUP SETTINGS</Text>
                
                <View style={s.settingGroup}>
                    {/* Select Data */}
                    <TouchableOpacity style={s.settingRow} onPress={() => setScopeModal(true)}>
                        <View style={s.settingIconBg}><History size={20} color="#111216" /></View>
                        <View style={s.settingTextWrap}>
                            <Text style={s.settingLabel}>Select Backup Data</Text>
                            <Text style={s.settingDesc}>{selectedScopes.length} of {scopes.length} modules selected</Text>
                        </View>
                        <ChevronRight color="#9CA3AF" size={20} />
                    </TouchableOpacity>
                    
                    {/* Backup History */}
                    <TouchableOpacity style={[s.settingRow, { borderBottomWidth: 0 }]} onPress={() => setHistoryModal(true)}>
                        <View style={s.settingIconBg}><FileJson size={20} color="#111216" /></View>
                        <View style={s.settingTextWrap}>
                            <Text style={s.settingLabel}>Backup History & Restore</Text>
                            <Text style={s.settingDesc}>{history.length} available local backups</Text>
                        </View>
                        <ChevronRight color="#9CA3AF" size={20} />
                    </TouchableOpacity>
                </View>

                <Text style={s.sectionTitle}>CLOUD AUTOMATION</Text>
                
                <View style={s.settingGroup}>
                    <View style={[s.settingRow, { borderBottomWidth: 0 }]}>
                        <View style={s.settingIconBg}><Cloud size={20} color="#111216" /></View>
                        <View style={s.settingTextWrap}>
                            <Text style={s.settingLabel}>Automatic Cloud Backup</Text>
                            <Text style={s.settingDesc}>Cloud backend setup required</Text>
                        </View>
                        <Switch 
                            trackColor={{ false: '#D1D5DB', true: '#111216' }}
                            thumbColor="#FFFFFF"
                            value={autoBackup}
                            onValueChange={(val) => {
                                setAutoBackup(val);
                                savePreferences({ autoBackup: val, backupFreq, selectedScopes });
                                if (val) {
                                    if (Platform.OS === 'web') {
                                        window.alert('Cloud Setup Required\n\nAutomatic cloud backup preference saved locally, but requires an active cloud backend configuration to perform real-time synchronization.');
                                    } else {
                                        Alert.alert(
                                            'Cloud Setup Required', 
                                            'Automatic cloud backup preference saved locally, but requires an active cloud backend configuration to perform real-time synchronization.',
                                            [{ text: 'OK' }]
                                        );
                                    }
                                }
                            }}
                        />
                    </View>
                </View>
                
                {!autoBackup && (
                    <View style={s.infoCard}>
                        <Info size={20} color="#6B7280" style={{marginBottom: 8}} />
                        <Text style={s.infoTitle}>Local Architecture Active</Text>
                        <Text style={s.infoDesc}>Data remains securely on your device. Local backups can be manually created and exported as JSON files. Cloud automation features require a connected backend infrastructure.</Text>
                    </View>
                )}

                <View style={{ height: 40 }} />
                <SecurityFooter />

            </ScrollView>

            {/* SCOPE SELECTOR MODAL */}
            <Modal visible={scopeModal} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setScopeModal(false)}>
                <View style={s.modalOverlay}>
                    <View style={s.modalContent}>
                        <View style={s.modalHeader}>
                            <Text style={s.modalTitle}>Backup Scope</Text>
                            <TouchableOpacity onPress={() => setScopeModal(false)}>
                                <Text style={s.modalClose}>Done</Text>
                            </TouchableOpacity>
                        </View>
                        <Text style={s.modalDesc}>Select which modules to include in your local backup. Sensitive security tokens and PINs are always excluded.</Text>
                        
                        <ScrollView style={s.modalList}>
                            {scopes.map(sItem => (
                                <View key={sItem.id} style={s.scopeRow}>
                                    <Text style={s.scopeLabel}>{sItem.label}</Text>
                                    <Switch 
                                        trackColor={{ false: '#D1D5DB', true: '#111216' }}
                                        thumbColor="#FFFFFF"
                                        value={selectedScopes.includes(sItem.id)}
                                        onValueChange={(val) => {
                                            let newS = [...selectedScopes];
                                            if (val) newS.push(sItem.id);
                                            else newS = newS.filter(x => x !== sItem.id);
                                            setSelectedScopes(newS);
                                            savePreferences({ autoBackup, backupFreq, selectedScopes: newS });
                                        }}
                                    />
                                </View>
                            ))}
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* HISTORY MODAL */}
            <Modal visible={historyModal} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setHistoryModal(false)}>
                <View style={s.modalOverlay}>
                    <View style={s.modalContentLarge}>
                        <View style={s.modalHeader}>
                            <Text style={s.modalTitle}>Backup History</Text>
                            <TouchableOpacity onPress={() => setHistoryModal(false)}>
                                <Text style={s.modalClose}>Close</Text>
                            </TouchableOpacity>
                        </View>

                        {history.length === 0 ? (
                            <View style={s.emptyState}>
                                <HardDrive size={48} color="#9CA3AF" />
                                <Text style={s.emptyTitle}>No backups yet</Text>
                                <Text style={s.emptyDesc}>Create your first backup to keep your app data available when you need it.</Text>
                            </View>
                        ) : (
                            <ScrollView style={s.historyList}>
                                {history.map(item => (
                                    <View key={item.id} style={s.historyCard}>
                                        <View style={s.hCardTop}>
                                            <View>
                                                <Text style={s.hCardDate}>{formatDate(item.timestamp)}</Text>
                                                <Text style={s.hCardSize}>{formatBytes(item.sizeBytes)} • {item.scopes.length} Modules</Text>
                                            </View>
                                            <TouchableOpacity onPress={() => handleDeleteBackup(item.id)} style={{padding:4}}>
                                                <Trash2 color="#DC2626" size={18} />
                                            </TouchableOpacity>
                                        </View>
                                        
                                        <View style={s.hCardActions}>
                                            <TouchableOpacity style={s.hActionBtn} onPress={() => handleRestore(item.id)}>
                                                <DownloadCloud color="#FFFFFF" size={16} />
                                                <Text style={s.hActionText}>Restore</Text>
                                            </TouchableOpacity>
                                            
                                            <TouchableOpacity style={s.hActionBtnSec} onPress={() => handleExportBackup(item.id)}>
                                                <FileJson color="#111216" size={16} />
                                                <Text style={s.hActionTextSec}>Export JSON</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                ))}
                            </ScrollView>
                        )}
                    </View>
                </View>
            </Modal>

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
    headerTitle: { fontSize: 17.5, fontWeight: '800', color: '#111216', letterSpacing: 0.1 },
    backBtn: { padding: 4 },
    
    scroll: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 40 },
    
    statusCard: { 
        backgroundColor: '#111216', padding: 20, borderRadius: 20, 
        marginBottom: 18,
        shadowColor: '#000', shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.12, shadowRadius: 12, elevation: 4
    },
    statusRow: { flexDirection: 'row', alignItems: 'center' },
    statusIconWrap: { width: 44, height: 44, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', justifyContent: 'center', alignItems: 'center', marginRight: 14 },
    statusTextWrap: { flex: 1 },
    statusLabel: { fontSize: 10.5, color: '#9CA3AF', fontWeight: '800', letterSpacing: 1.4, textTransform: 'uppercase', marginBottom: 2 },
    statusValue: { fontSize: 16, fontWeight: '700' },
    statusDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.12)', marginVertical: 14 },
    statusDetailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    statusDetailLabel: { fontSize: 13, color: '#9CA3AF' },
    statusDetailValue: { fontSize: 13, color: '#FFFFFF', fontWeight: '600' },

    actionRow: { flexDirection: 'row', gap: 12, marginBottom: 22 },
    actionBtn: { flex: 1, height: 50, borderRadius: 13, backgroundColor: '#111216', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    actionBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
    actionBtnSec: { flex: 1, height: 50, borderRadius: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB', gap: 8 },
    actionBtnTextSec: { color: '#111216', fontSize: 14.5, fontWeight: '700' },

    sectionTitle: { fontSize: 11, color: '#6B7280', fontWeight: '800', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 10, marginTop: 8 },
    settingGroup: { 
        backgroundColor: '#FFFFFF', borderRadius: 16, 
        borderWidth: 1, borderColor: '#E5E7EB', 
        overflow: 'hidden', marginBottom: 18,
        shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 
    },
    settingRow: { flexDirection: 'row', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
    settingIconBg: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    settingTextWrap: { flex: 1 },
    settingLabel: { fontSize: 15, color: '#111216', fontWeight: '700', marginBottom: 2 },
    settingDesc: { fontSize: 12, color: '#6B7280' },

    infoCard: { backgroundColor: '#FFFFFF', padding: 20, borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center' },
    infoTitle: { color: '#111216', fontSize: 15, fontWeight: '700', marginBottom: 6 },
    infoDesc: { color: '#6B7280', fontSize: 13, textAlign: 'center', lineHeight: 20 },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(17,18,22,0.55)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, height: '60%' },
    modalContentLarge: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, height: '80%' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    modalTitle: { fontSize: 18, color: '#111216', fontWeight: '800' },
    modalClose: { fontSize: 15, color: '#111216', fontWeight: '700' },
    modalDesc: { fontSize: 13, color: '#6B7280', marginBottom: 16, lineHeight: 19 },
    
    modalList: { flex: 1 },
    scopeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
    scopeLabel: { fontSize: 15, color: '#111216', fontWeight: '500' },

    emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
    emptyTitle: { fontSize: 17, color: '#111216', fontWeight: '700', marginTop: 14, marginBottom: 6 },
    emptyDesc: { fontSize: 13.5, color: '#6B7280', textAlign: 'center', lineHeight: 20 },

    historyList: { flex: 1 },
    historyCard: { backgroundColor: '#F5F5F7', borderRadius: 14, padding: 15, borderWidth: 1, borderColor: '#E5E7EB', marginBottom: 12 },
    hCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
    hCardDate: { fontSize: 14.5, color: '#111216', fontWeight: '700', marginBottom: 3 },
    hCardSize: { fontSize: 12, color: '#6B7280' },
    hCardActions: { flexDirection: 'row', gap: 10 },
    hActionBtn: { flex: 1, backgroundColor: '#111216', paddingVertical: 10, borderRadius: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
    hActionText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
    hActionBtnSec: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB', paddingVertical: 10, borderRadius: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
    hActionTextSec: { color: '#111216', fontSize: 13.5, fontWeight: '600' }
});

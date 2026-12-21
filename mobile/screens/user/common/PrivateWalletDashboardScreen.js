import React, { useContext, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, RefreshControl, Alert, Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { 
  Wallet, Landmark, CreditCard, TrendingUp,
  ArrowUpRight, ArrowDownRight, HandCoins, FileText, Trash2, ChevronRight
} from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import { AppLockContext } from '../../../context/AppLockContext';
import { getWalletRecords } from '../../../services/personalDataService';
import { useFocusEffect } from '@react-navigation/native';
import SecurityFooter from '../../../components/SecurityFooter';
import { useThemedStyles, useDarkColors } from '../../../utils/useThemedStyles';

export default function PrivateWalletDashboardScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
  const { user } = useContext(AuthContext);
  const { config } = useContext(AppLockContext);
  const [refreshing, setRefreshing] = useState(false);
  const [totals, setTotals] = useState({
    assets: 0, liabilities: 0, moneyGiven: 0, moneyOwed: 0, netWorth: 0
  });
  

  const loadData = async () => {
    if (!user?.user_id) return;
    try {
      const [
        cash, banks, cards, investments, given, owed, loans
      ] = await Promise.all([
        getWalletRecords(user.user_id, 'cash'),
        getWalletRecords(user.user_id, 'banks'),
        getWalletRecords(user.user_id, 'cards'),
        getWalletRecords(user.user_id, 'investments'),
        getWalletRecords(user.user_id, 'money_given'),
        getWalletRecords(user.user_id, 'money_owed'),
        getWalletRecords(user.user_id, 'loans')
        
      ]);

      const sum = (arr, key) => (Array.isArray(arr) ? arr : []).reduce((acc, curr) => acc + (parseFloat(curr[key]) || 0), 0);

      const totalCash = sum(cash, 'amount');
      const totalBanks = sum(banks, 'balance');
      const totalInv = sum(investments, 'current_value');
      const totalAssets = totalCash + totalBanks + totalInv;

      // Card liability could be balance owed, but we just track limits. We'll use loans remaining for liabilities.
      const totalLoans = sum(loans, 'remaining_amount');
      const totalLiabilities = totalLoans; 

      const totalGiven = sum(given, 'amount');
      const totalOwed = sum(owed, 'amount');

      const netWorth = totalAssets + totalGiven - totalLiabilities - totalOwed;

      setTotals({
        assets: totalAssets,
        liabilities: totalLiabilities,
        moneyGiven: totalGiven,
        moneyOwed: totalOwed,
        netWorth: netWorth
      });
      

    } catch (e) {
      console.log('Error loading wallet dashboard', e);
    }
  };

  useFocusEffect(useCallback(() => { loadData(); }, [user?.user_id]));

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const formatCurrency = (val) => {
    if (config?.enabled && config?.privacyControls?.hideAmounts) return '₹ ****';
    if (val === undefined || val === null || isNaN(val)) return '₹0';
    return '₹' + Number(val).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  };

  const categories = [
    { id: 'cash', label: 'Cash & Savings', icon: Wallet, color: dc.icon('#111216') },
    { id: 'banks', label: 'Bank Accounts', icon: Landmark, color: dc.icon('#111216') },
    { id: 'cards', label: 'Cards', icon: CreditCard, color: dc.icon('#111216') },
    { id: 'investments', label: 'Investments', icon: TrendingUp, color: dc.icon('#111216') },
    { id: 'money_given', label: 'Money Given', icon: ArrowUpRight, color: '#16A34A' },
    { id: 'money_owed', label: 'Money Owed', icon: ArrowDownRight, color: '#DC2626' },
    { id: 'loans', label: 'Loans & Debts', icon: HandCoins, color: dc.icon('#111216') },
    { id: 'financial_notes', label: 'Financial Notes', icon: FileText, color: dc.icon('#111216') }
  ];

  return (
    <SafeAreaView style={s.safe}>
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        <View style={{ width: 28 }} />
        <Text style={s.headerTitle}>Private Wallet</Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView 
        contentContainerStyle={s.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#111216" />}
      >
        <View style={s.privacyHeader}>
          <Text style={s.privacyTitle}>Your Private Financial Vault</Text>
          <Text style={s.privacyDesc}>Securely organize your personal financial records in one private place.</Text>
        </View>

        <View style={s.overviewCard}>
          <View style={s.overviewTop}>
            <Text style={s.netWorthLabel}>ESTIMATED NET WORTH</Text>
            <Text style={[s.netWorthValue, { color: totals.netWorth >= 0 ? '#FFFFFF' : '#F87171' }]}>
              {formatCurrency(totals.netWorth)}
            </Text>
          </View>
          <View style={s.overviewGrid}>
            <View style={s.overviewItem}>
              <Text style={s.overviewLabel}>Assets</Text>
              <Text style={[s.overviewAmount, { color: '#4ADE80' }]}>{formatCurrency(totals.assets)}</Text>
            </View>
            <View style={s.overviewItem}>
              <Text style={s.overviewLabel}>Liabilities</Text>
              <Text style={[s.overviewAmount, { color: '#F87171' }]}>{formatCurrency(totals.liabilities)}</Text>
            </View>
            <View style={s.overviewItem}>
              <Text style={s.overviewLabel}>Money Given</Text>
              <Text style={[s.overviewAmount, { color: '#4ADE80' }]}>{formatCurrency(totals.moneyGiven)}</Text>
            </View>
            <View style={s.overviewItem}>
              <Text style={s.overviewLabel}>Money Owed</Text>
              <Text style={[s.overviewAmount, { color: '#F87171' }]}>{formatCurrency(totals.moneyOwed)}</Text>
            </View>
          </View>
        </View>

        <Text style={s.sectionTitle}>CATEGORIES</Text>
        <View style={s.grid}>
          {categories.map((cat, i) => (
            <TouchableOpacity 
              key={i} 
              style={s.catCard} 
              activeOpacity={0.75}
              onPress={() => navigation.navigate('WalletCategory', { category: cat.id, title: cat.label })}
            >
              <View style={s.iconBg}>
                <cat.icon size={22} color={cat.color} />
              </View>
              <Text style={s.catLabel}>{cat.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity 
          style={s.recycleBinCard} 
          activeOpacity={0.75}
          onPress={() => navigation.navigate('WalletRecycleBin')}
        >
          <View style={[s.iconBg, { backgroundColor: '#FEF2F2', borderColor: '#FECACA', marginBottom: 0 }]}>
            <Trash2 size={22} color="#DC2626" />
          </View>
          <View style={s.recycleBinTextContainer}>
            <Text style={s.recycleBinTitle}>Recycle Bin</Text>
            <Text style={s.recycleBinDesc}>View or restore deleted records</Text>
          </View>
          <ChevronRight size={18} color="#9CA3AF" />
        </TouchableOpacity>

        <SecurityFooter />

      </ScrollView>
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
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#111216', letterSpacing: 0.2 },
  backBtn: { padding: 4 },
  headerBtn: { padding: 4 },
  
  scroll: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 40 },
  
  privacyHeader: { alignItems: 'center', marginBottom: 20, marginTop: 2 },
  privacyTitle: { fontSize: 20, fontWeight: '800', color: '#111216', marginBottom: 6, letterSpacing: -0.2 },
  privacyDesc: { fontSize: 13, color: '#6B7280', textAlign: 'center', lineHeight: 19, paddingHorizontal: 16 },
  
  overviewCard: { 
    backgroundColor: '#111216', borderRadius: 20, padding: 20, marginBottom: 24,
    shadowColor: '#000', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14, shadowRadius: 12, elevation: 4,
  },
  overviewTop: { alignItems: 'center', marginBottom: 18 },
  netWorthLabel: { fontSize: 11, color: '#9CA3AF', fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase', marginBottom: 6 },
  netWorthValue: { fontSize: 34, fontWeight: '800', letterSpacing: -0.5 },
  overviewGrid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.12)', paddingTop: 16 },
  overviewItem: { width: '50%', marginBottom: 12 },
  overviewLabel: { fontSize: 11.5, color: '#9CA3AF', fontWeight: '600', marginBottom: 4 },
  overviewAmount: { fontSize: 16, fontWeight: '700' },
  
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, marginTop: 8 },
  sectionTitle: { fontSize: 11, fontWeight: '800', color: '#6B7280', letterSpacing: 1.6, textTransform: 'uppercase', marginBottom: 12 },
  
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 12 },
  catCard: { 
    width: '48%', backgroundColor: '#FFFFFF', padding: 16, borderRadius: 16, 
    alignItems: 'center', marginBottom: 12, borderWidth: 1, borderColor: '#E5E7EB',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  iconBg: { width: 46, height: 46, borderRadius: 14, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  catLabel: { fontSize: 13.5, color: '#111216', fontWeight: '700', textAlign: 'center', letterSpacing: 0.1 },
  
  activityCard: { 
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#FFFFFF', padding: 16, borderRadius: 16, marginBottom: 12,
    borderWidth: 1, borderColor: '#E5E7EB'
  },
  activityLeft: { flex: 1 },
  activityTitle: { fontSize: 14, color: '#111216', fontWeight: '700', marginBottom: 4 },
  activityDate: { fontSize: 11, color: '#6B7280' },
  activityAmount: { fontSize: 14, color: '#111216', fontWeight: '700' },
  
  noDataText: { color: '#6B7280', textAlign: 'center', padding: 20, fontSize: 13 },
  
  recycleBinCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF',
    padding: 14, borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB',
    marginTop: 6, marginBottom: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  recycleBinTextContainer: { flex: 1, marginLeft: 14 },
  recycleBinTitle: { fontSize: 14.5, color: '#111216', fontWeight: '700', marginBottom: 2 },
  recycleBinDesc: { fontSize: 12, color: '#6B7280' }
});

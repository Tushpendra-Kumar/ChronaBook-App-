import React, { useContext, useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, ActivityIndicator, RefreshControl, Platform, StatusBar
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import { useFocusEffect } from '@react-navigation/native';
import {
  ChevronRight, ChevronDown, ChevronUp, Lightbulb, AlertTriangle,
  Wallet, ListTodo, Bell, Calendar, Target, FileText,
  CheckCircle, Clock, ArrowUpRight, Star, Info
} from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import SecurityFooter from '../../../components/SecurityFooter';
import {
  generateInsights, INSIGHT_CATEGORIES
} from '../../../services/insightsEngine';
import { RANGES } from '../../../services/analyticsService';

const PRIORITY_CONFIG = {
  1: { label: 'Critical',         color: '#DC2626', Icon: AlertTriangle },
  2: { label: 'Action Required',  color: '#EA580C', Icon: ArrowUpRight  },
  3: { label: 'Upcoming',         color: '#111216', Icon: Clock         },
  4: { label: 'Info',             color: '#6B7280', Icon: Info          },
  5: { label: 'Positive',         color: '#16A34A', Icon: Star          },
};

// ── Category icon map ────────────────────────────────────────────────────────
const CAT_ICON = {
  Finance:      Wallet,
  Productivity: ListTodo,
  Reminders:    Bell,
  Calendar:     Calendar,
  Goals:        Target,
  Personal:     FileText,
  Important:    AlertTriangle,
};

// ── Ranges (reuse from analyticsService, minus Custom) ───────────────────────
const SMART_RANGES = RANGES.filter(r => r !== 'Custom');

export default function SmartInsightsScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
  const { user } = useContext(AuthContext);
  const [insights, setInsights] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [range, setRange]       = useState('This Month');
  const [showRange, setShowRange] = useState(false);
  const [category, setCategory] = useState('All');

  const load = useCallback(async (r = range, isRefresh = false) => {
    if (!user?.user_id) return;
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const result = await generateInsights(user.user_id, r);
      setInsights(result);
    } catch (e) {}
    setLoading(false);
    setRefreshing(false);
  }, [user?.user_id, range]);

  useFocusEffect(useCallback(() => { load(range); }, [user?.user_id, range]));

  const onRangeSelect = (r) => { setRange(r); setShowRange(false); load(r); };

  const filtered = useMemo(() => {
    if (category === 'All') return insights;
    return insights.filter(i => i.category === category);
  }, [insights, category]);

  const safeNav = (route) => {
    if (!route) return;
    try { navigation.navigate(route); } catch (e) {}
  };

  // ── Count by priority for header summary ────────────────────────────────
  const criticalCount = insights.filter(i => i.priority <= 2).length;

  if (loading) return (
    <SafeAreaView style={s.safe}>
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        <View style={{ width: 32 }} />
        <Text style={s.headerTitle}>Smart Insights</Text>
        <View style={{ width: 32 }} />
      </View>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color="#111216" size="large" />
        <Text style={{ color: '#6B7280', marginTop: 12 }}>Analyzing your data...</Text>
      </View>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={s.safe}>
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        <View style={{ width: 32 }} />
        <Text style={s.headerTitle}>Smart Insights</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(range, true)} tintColor="#111216" />}
      >

        <View style={s.summaryCard}>
          <View style={s.summaryLeft}>
            <View style={s.summaryIconWrap}>
              <Lightbulb color="#FFFFFF" size={20} />
            </View>
            <View>
              <Text style={s.summaryCount}>{insights.length} insight{insights.length !== 1 ? 's' : ''}</Text>
              <Text style={s.summaryRange}>for {range.toLowerCase()}</Text>
            </View>
          </View>
          {criticalCount > 0 && (
            <View style={s.critBadge}>
              <AlertTriangle color="#F87171" size={14} />
              <Text style={s.critBadgeText}>{criticalCount} need attention</Text>
            </View>
          )}
        </View>

        <TouchableOpacity style={s.rangeBtn} onPress={() => setShowRange(p => !p)}>
          <Text style={s.rangeBtnText}>{range}</Text>
          {showRange ? <ChevronUp color="#111216" size={16} /> : <ChevronDown color="#111216" size={16} />}
        </TouchableOpacity>
        {showRange && (
          <View style={s.rangeMenu}>
            {SMART_RANGES.map(r => (
              <TouchableOpacity key={r} style={s.rangeOpt} onPress={() => onRangeSelect(r)}>
                <Text style={[s.rangeOptText, range === r && { color: '#111216', fontWeight: '700' }]}>{r}</Text>
                {range === r && <CheckCircle color="#111216" size={16} />}
              </TouchableOpacity>
            ))}
          </View>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
          {INSIGHT_CATEGORIES.map(cat => {
            const CatIcon = CAT_ICON[cat];
            const count = cat === 'All' ? insights.length : insights.filter(i => i.category === cat).length;
            if (count === 0 && cat !== 'All') return null;
            return (
              <TouchableOpacity
                key={cat}
                style={[s.chip, category === cat && s.chipActive]}
                onPress={() => setCategory(cat)}
              >
                {CatIcon && <CatIcon color={category === cat ? '#FFFFFF' : '#6B7280'} size={13} />}
                <Text style={[s.chipText, category === cat && s.chipTextActive]}>
                  {cat} {count > 0 ? `(${count})` : ''}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {filtered.length === 0 ? (
          <View style={s.emptyState}>
            <Lightbulb color="#9CA3AF" size={48} />
            <Text style={s.emptyTitle}>
              {insights.length === 0 ? 'No smart insights yet' : `No ${category} insights`}
            </Text>
            <Text style={s.emptyDesc}>
              {insights.length === 0
                ? 'Keep using the app to unlock personalized insights. Add expenses, tasks, reminders and events to get started.'
                : 'Try selecting a different category or time range.'}
            </Text>
          </View>
        ) : (
          filtered.map(ins => {
            const pConf  = PRIORITY_CONFIG[ins.priority] || PRIORITY_CONFIG[4];
            const CatIcon = CAT_ICON[ins.category] || Info;
            return (
              <View key={ins.id} style={[s.insightCard, { borderLeftColor: pConf.color }]}>
                <View style={s.cardTop}>
                  <View style={s.cardCatRow}>
                    <View style={s.catIconWrap}>
                      <CatIcon color={pConf.color} size={15} />
                    </View>
                    <Text style={[s.catLabel, { color: pConf.color }]}>{ins.category.toUpperCase()}</Text>
                  </View>
                  <View style={[s.priorityBadge, { backgroundColor: '#F5F5F7', borderColor: '#E5E7EB' }]}>
                    <pConf.Icon color={pConf.color} size={12} />
                    <Text style={[s.priorityBadgeText, { color: pConf.color }]}>{pConf.label}</Text>
                  </View>
                </View>

                <Text style={s.insightTitle}>{ins.title}</Text>
                <Text style={s.insightDetail}>{ins.detail}</Text>

                {ins.value ? (
                  <View style={s.valuePill}>
                    <Text style={s.valuePillText}>{ins.value}</Text>
                  </View>
                ) : null}

                {ins.route && ins.routeLabel ? (
                  <TouchableOpacity style={s.actionBtn} onPress={() => safeNav(ins.route)}>
                    <Text style={s.actionBtnText}>{ins.routeLabel}</Text>
                    <ChevronRight color="#FFFFFF" size={14} />
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          })
        )}

        {filtered.length > 0 && (
          <View style={s.legendCard}>
            <Text style={s.legendTitle}>PRIORITY GUIDE</Text>
            <View style={s.legendGrid}>
              {Object.entries(PRIORITY_CONFIG).map(([p, conf]) => (
                <View key={p} style={s.legendRow}>
                  <conf.Icon color={conf.color} size={13} />
                  <Text style={[s.legendText, { color: conf.color }]}>{conf.label}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <SecurityFooter />
        <View style={{ height: 40 }} />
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
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#111216' },
  backBtn: { padding: 4 },
  scroll: { padding: 16, paddingBottom: 60 },

  summaryCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#111216', borderRadius: 18,
    padding: 18, marginBottom: 12
  },
  summaryLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summaryIconWrap: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)', justifyContent: 'center', alignItems: 'center' },
  summaryCount: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  summaryRange: { fontSize: 12, color: '#9CA3AF', marginTop: 1 },
  critBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(248,113,113,0.18)', paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 8
  },
  critBadgeText: { fontSize: 11.5, color: '#FCA5A5', fontWeight: '700' },

  rangeBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB',
    paddingHorizontal: 16, paddingVertical: 12, marginBottom: 10
  },
  rangeBtnText: { fontSize: 14, color: '#111216', fontWeight: '700' },
  rangeMenu: {
    backgroundColor: '#FFFFFF', borderRadius: 12,
    borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden', marginBottom: 10
  },
  rangeOpt: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 13, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6'
  },
  rangeOptText: { fontSize: 14, color: '#111216' },

  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 13, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1, borderColor: '#E5E7EB', marginRight: 8, backgroundColor: '#FFFFFF'
  },
  chipActive: { backgroundColor: '#111216', borderColor: '#111216' },
  chipText: { fontSize: 12.5, color: '#6B7280', fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },

  insightCard: {
    backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB',
    borderLeftWidth: 4, padding: 16, marginBottom: 10
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  cardCatRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  catIconWrap: { width: 30, height: 30, borderRadius: 8, backgroundColor: '#F2F2F7', justifyContent: 'center', alignItems: 'center' },
  catLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  priorityBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1
  },
  priorityBadgeText: { fontSize: 11, fontWeight: '700' },
  insightTitle: { fontSize: 16, fontWeight: '700', color: '#111216', marginBottom: 5 },
  insightDetail: { fontSize: 13.5, color: '#6B7280', lineHeight: 20, marginBottom: 10 },
  valuePill: {
    alignSelf: 'flex-start', backgroundColor: '#F2F2F7',
    borderRadius: 8, borderWidth: 1, borderColor: '#E5E7EB',
    paddingHorizontal: 10, paddingVertical: 4, marginBottom: 10
  },
  valuePillText: { fontSize: 13, color: '#111216', fontWeight: '700' },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    alignSelf: 'flex-start', backgroundColor: '#111216',
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10
  },
  actionBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },

  emptyState: { paddingTop: 50, alignItems: 'center', paddingHorizontal: 24, paddingBottom: 24 },
  emptyTitle: { fontSize: 17, color: '#111216', fontWeight: '700', marginTop: 14, marginBottom: 6 },
  emptyDesc: { fontSize: 13.5, color: '#6B7280', textAlign: 'center', lineHeight: 20 },

  legendCard: {
    backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB',
    padding: 15, marginTop: 8, marginBottom: 8
  },
  legendTitle: { fontSize: 11, color: '#6B7280', fontWeight: '800', letterSpacing: 1, marginBottom: 10 },
  legendGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6, width: '45%' },
  legendText: { fontSize: 12, fontWeight: '700' },
});

import React, { useContext, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, ActivityIndicator, RefreshControl, Platform, StatusBar
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import { useFocusEffect } from '@react-navigation/native';
import {
  ChevronRight, LayoutDashboard, ListTodo, Bell,
  Calendar, Wallet, Target, FileText, ShoppingCart, Car, Globe,
  Music, Paperclip, Plus, Clock, AlertTriangle,
  Receipt, CreditCard, BookOpen, User, Activity,
  ArrowUpRight, Layers
} from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import { loadDashboard, formatCurrency, formatDate, formatTime, relativeTime } from '../../../services/dashboardService';

const SECTION_ICONS = {
  'Work Tasks': <ListTodo color="#111216" size={18} />,
  'Reminders': <Bell color="#111216" size={18} />,
  'Calendar': <Calendar color="#111216" size={18} />,
  'Expenses': <Wallet color="#111216" size={18} />,
  'Goals': <Target color="#111216" size={18} />,
  'Notes': <FileText color="#111216" size={18} />,
  'Shopping': <ShoppingCart color="#111216" size={18} />,
  'Vehicle': <Car color="#111216" size={18} />,
  'Website': <Globe color="#111216" size={18} />,
  'Music': <Music color="#111216" size={18} />,
  'Bill': <Receipt color="#111216" size={18} />,
  'EMI': <CreditCard color="#111216" size={18} />,
  'Khata': <BookOpen color="#111216" size={18} />,
  'Event': <Calendar color="#111216" size={18} />,
  'Reminder': <Bell color="#111216" size={18} />,
  'Task': <ListTodo color="#111216" size={18} />,
  'Note': <FileText color="#111216" size={18} />,
  'Expense': <Wallet color="#111216" size={18} />,
};

const QUICK_ACTIONS = [
  { label: 'Add Task', icon: ListTodo, route: 'TaskManager' },
  { label: 'Reminder', icon: Bell, route: 'AdvancedReminders' },
  { label: 'Event', icon: Calendar, route: 'AdvancedCalendar' },
  { label: 'Expense', icon: Wallet, route: 'ExpenseTracker' },
  { label: 'Note', icon: FileText, route: 'QuickNotes' },
  { label: 'Search', icon: Globe, route: 'AdvancedSearch' },
];

const MODULE_SHORTCUTS = [
  { label: 'Reminders', icon: Bell, route: 'AdvancedReminders' },
  { label: 'Calendar', icon: Calendar, route: 'AdvancedCalendar' },
  { label: 'Search', icon: Globe, route: 'AdvancedSearch' },
  { label: 'Tasks', icon: ListTodo, route: 'TaskManager' },
  { label: 'Notes', icon: FileText, route: 'QuickNotes' },
  { label: 'Files', icon: Paperclip, route: 'ExtraStorage' },
];

const HOME_STACK_ROUTES = new Set([
  'TaskManager', 'QuickNotes', 'ExpenseTracker', 'VehicleManager', 'MyMusic',
  'ShoppingList', 'MonthlyBudget', 'BillsPayments', 'EMIReminder', 'GoalsSavings',
  'KhataBook', 'PasswordVault', 'WebsiteLinks', 'MediaVault'
]);

// ── Reusable sub-components ──
const SectionHeader = ({ title, icon, onPress }) => {
  const s = useThemedStyles(baseStyles);
  return (
  <View style={s.secHeader}>
    <View style={s.secHeaderLeft}>{icon}<Text style={s.secTitle}>{title}</Text></View>
    {onPress && (
      <TouchableOpacity onPress={onPress} style={s.secAction}>
        <Text style={s.secActionText}>See all</Text>
        <ChevronRight color="#6B7280" size={14} />
      </TouchableOpacity>
    )}
  </View>
  );
};

const StatCard = ({ label, value, icon }) => {
  const s = useThemedStyles(baseStyles);
  return (
  <View style={s.statCard}>
    <View style={s.statIcon}>{icon}</View>
    <Text style={s.statValue}>{value}</Text>
    <Text style={s.statLabel}>{label}</Text>
  </View>
  );
};

const ItemRow = ({ icon, title, subtitle, badge, onPress }) => {
  const s = useThemedStyles(baseStyles);
  return (
  <TouchableOpacity style={s.itemRow} onPress={onPress} activeOpacity={onPress ? 0.7 : 1}>
    <View style={s.itemIcon}>{icon}</View>
    <View style={s.itemBody}>
      <Text style={s.itemTitle} numberOfLines={1}>{title}</Text>
      {subtitle ? <Text style={s.itemSub} numberOfLines={1}>{subtitle}</Text> : null}
    </View>
    {badge ? <View style={[s.badge, { backgroundColor: '#F2F2F7', borderColor: '#E5E7EB' }]}>
      <Text style={[s.badgeText, { color: badge.color || '#111216' }]}>{badge.text}</Text>
    </View> : null}
  </TouchableOpacity>
  );
};

const EmptyRow = ({ text }) => {
  const s = useThemedStyles(baseStyles);
  return (
  <View style={s.emptyRow}>
    <Text style={s.emptyRowText}>{text}</Text>
  </View>
  );
};

export default function AdvancedHomeDashboardScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
  const { user } = useContext(AuthContext);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [hiddenSections, setHiddenSections] = useState({});

  const load = useCallback(async (isRefresh = false) => {
    if (!user?.user_id) return;
    if (isRefresh) setRefreshing(true);
    else if (!data) setLoading(true);
    try {
      const result = await loadDashboard(user.user_id);
      setData(result);
    } catch (e) {}
    setLoading(false);
    setRefreshing(false);
  }, [user?.user_id, data]);

  useFocusEffect(useCallback(() => { load(false); }, [user?.user_id]));

  const safeNav = (route, params = {}) => {
    if (!route) return;
    const aliases = {
      TaskManagerScreen: 'TaskManager',
      QuickNotesScreen: 'QuickNotes',
      ExpenseTrackerScreen: 'ExpenseTracker',
      VehicleManagerScreen: 'VehicleManager',
      MyMusicScreen: 'MyMusic',
    };
    const target = aliases[route] || route;
    try {
      if (HOME_STACK_ROUTES.has(target)) {
        navigation.navigate('HomeTab', { screen: target, params });
      } else {
        navigation.navigate(target, params);
      }
    } catch (e) {}
  };

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good Morning';
    if (h < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  const toggleSection = (key) => setHiddenSections(prev => ({ ...prev, [key]: !prev[key] }));

  if (loading) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={[s.header, { paddingTop: topInset + 10 }]}>
          <View style={{ width: 32 }} />
          <Text style={s.headerTitle}>Home Dashboard</Text>
          <View style={{ width: 32 }} />
        </View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator color="#111216" size="large" />
          <Text style={{ color: '#6B7280', marginTop: 12 }}>Loading your dashboard...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const d = data || {};
  const { today = {}, stats = {}, finance = {}, tasks = {}, personal = {}, upcoming = [], recentActivity = [] } = d;

  const overdueCount = (today.overdueTasks?.length || 0) + (today.overdueReminders?.length || 0) + (today.overdueBills?.length || 0);

  return (
    <SafeAreaView style={s.safe}>
      {/* ── HEADER ── */}
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        <View style={{ width: 28 }} />
        <Text style={s.headerTitle}>Home Dashboard</Text>
        <TouchableOpacity onPress={() => setShowCustomize(!showCustomize)} style={s.backBtn}>
          <Layers color="#111216" size={21} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor="#111216" />}
      >

        {/* ── GREETING ── */}
        <View style={s.greetCard}>
          <View style={s.greetIconWrap}><User color="#111216" size={22} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.greetText}>{greeting()}, {user?.name || user?.username || 'User'}</Text>
            <Text style={s.greetDate}>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
          </View>
          {overdueCount > 0 && (
            <View style={s.urgentBadge}>
              <AlertTriangle color="#DC2626" size={14} />
              <Text style={s.urgentBadgeText}>{overdueCount} overdue</Text>
            </View>
          )}
        </View>

        {/* ── CUSTOMIZE TOGGLE ── */}
        {showCustomize && (
          <View style={s.customizeCard}>
            <Text style={s.customizeTitle}>Show / Hide Sections</Text>
            {['today', 'stats', 'finance', 'tasks', 'upcoming', 'personal', 'recent', 'shortcuts'].map(key => (
              <TouchableOpacity key={key} style={s.customizeRow} onPress={() => toggleSection(key)}>
                <Text style={s.customizeLabel}>{key.charAt(0).toUpperCase() + key.slice(1)}</Text>
                <View style={[s.customizeToggle, !hiddenSections[key] && s.customizeToggleOn]}>
                  <Text style={{ fontSize: 11, color: !hiddenSections[key] ? '#FFFFFF' : '#6B7280', fontWeight: '700' }}>
                    {!hiddenSections[key] ? 'ON' : 'OFF'}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* ── QUICK ACTIONS ── */}
        <View style={s.section}>
          <SectionHeader title="QUICK ACTIONS" icon={<Plus color="#111216" size={16} />} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.qaRow}>
            {QUICK_ACTIONS.map(qa => (
              <TouchableOpacity key={qa.label} style={s.qaBtn} onPress={() => safeNav(qa.route)}>
                <View style={s.qaIcon}><qa.icon color="#FFFFFF" size={19} /></View>
                <Text style={s.qaLabel}>{qa.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* ── TODAY OVERVIEW ── */}
        {!hiddenSections['today'] && (
          <View style={s.section}>
            <SectionHeader title="TODAY" icon={<Clock color="#111216" size={16} />} />

            {overdueCount > 0 && (
              <View style={s.overdueCard}>
                <AlertTriangle color="#DC2626" size={16} />
                <Text style={s.overdueText}>{overdueCount} overdue item{overdueCount !== 1 ? 's' : ''} need attention</Text>
              </View>
            )}

            {today.todayTasks?.length > 0 ? today.todayTasks.slice(0, 3).map(t => (
              <ItemRow key={t.id} icon={<ListTodo color="#111216" size={16} />}
                title={t.title} subtitle={t.category || t.priority}
                badge={{ text: 'Task', color: '#111216' }} onPress={() => safeNav('TaskManagerScreen')} />
            )) : <EmptyRow text="No tasks for today" />}

            {today.todayReminders?.length > 0 ? today.todayReminders.slice(0, 2).map(r => (
              <ItemRow key={r.id} icon={<Bell color="#111216" size={16} />}
                title={r.title} subtitle={r.time ? formatTime(r.time) : 'All day'}
                badge={{ text: 'Reminder', color: '#111216' }} onPress={() => safeNav('AdvancedReminders')} />
            )) : <EmptyRow text="No reminders for today" />}

            {today.todayEvents?.length > 0 ? today.todayEvents.slice(0, 2).map(e => (
              <ItemRow key={e.id} icon={<Calendar color="#111216" size={16} />}
                title={e.title} subtitle={e.time ? formatTime(e.time) : 'All day'}
                badge={{ text: 'Event', color: '#16A34A' }} onPress={() => safeNav('AdvancedCalendar')} />
            )) : <EmptyRow text="No events for today" />}
          </View>
        )}

        {/* ── QUICK STATS ── */}
        {!hiddenSections['stats'] && (
          <View style={s.section}>
            <SectionHeader title="OVERVIEW" icon={<Activity color="#111216" size={16} />} />
            <View style={s.statsGrid}>
              <StatCard label="Pending Tasks" value={stats.pendingTasks || 0} icon={<ListTodo color="#111216" size={18} />} />
              <StatCard label="Reminders" value={stats.upcomingReminders || 0} icon={<Bell color="#111216" size={18} />} />
              <StatCard label="Events" value={stats.upcomingEvents || 0} icon={<Calendar color="#111216" size={18} />} />
              <StatCard label="Active Goals" value={stats.activeGoals || 0} icon={<Target color="#111216" size={18} />} />
              <StatCard label="Notes" value={stats.totalNotes || 0} icon={<FileText color="#111216" size={18} />} />
              <StatCard label="Websites" value={stats.totalWebsites || 0} icon={<Globe color="#111216" size={18} />} />
            </View>
          </View>
        )}

        {/* ── FINANCIAL OVERVIEW ── */}
        {!hiddenSections['finance'] && (
          <View style={s.section}>
            <SectionHeader title="FINANCIAL OVERVIEW" icon={<Wallet color="#111216" size={16} />} />

            <View style={s.finRow}>
              <View style={[s.finCard, { flex: 1, marginRight: 6 }]}>
                <Text style={s.finLabel}>This Month</Text>
                <Text style={s.finValue}>{formatCurrency(finance.thisMonthExpenses)}</Text>
                <Text style={s.finSub}>Expenses</Text>
              </View>
              <View style={[s.finCard, { flex: 1, marginLeft: 6 }]}>
                <Text style={s.finLabel}>Budget</Text>
                <Text style={[s.finValue, { color: finance.budgetAmount > 0 ? '#111216' : '#6B7280' }]}>
                  {finance.budgetAmount > 0 ? formatCurrency(finance.budgetAmount) : 'Not set'}
                </Text>
                {finance.budgetAmount > 0 && (
                  <Text style={[s.finSub, { color: finance.thisMonthExpenses > finance.budgetAmount ? '#DC2626' : '#16A34A' }]}>
                    {finance.thisMonthExpenses > finance.budgetAmount ? 'Over budget' : 'Within budget'}
                  </Text>
                )}
              </View>
            </View>

            <View style={s.finRow}>
              <View style={[s.finCard, { flex: 1, marginRight: 6 }]}>
                <Text style={s.finLabel}>Pending Bills</Text>
                <Text style={[s.finValue, { color: finance.pendingBillsTotal > 0 ? '#DC2626' : '#6B7280' }]}>
                  {formatCurrency(finance.pendingBillsTotal)}
                </Text>
                <Text style={s.finSub}>{finance.pendingBills?.length || 0} bills</Text>
              </View>
              <View style={[s.finCard, { flex: 1, marginLeft: 6 }]}>
                <Text style={s.finLabel}>Khata Book</Text>
                <Text style={[s.finValue, { color: '#16A34A' }]}>{formatCurrency(finance.khataTotalGiven)}</Text>
                <Text style={s.finSub}>to receive</Text>
              </View>
            </View>

            {finance.goalsWithProgress?.length > 0 && (
              <>
                <Text style={s.subSectionLabel}>GOALS PROGRESS</Text>
                {finance.goalsWithProgress.map(g => {
                  const pct = g.target > 0 ? Math.min((g.current / g.target) * 100, 100) : 0;
                  return (
                    <View key={g.id} style={s.goalRow}>
                      <View style={s.goalHeader}>
                        <Text style={s.goalTitle} numberOfLines={1}>{g.title}</Text>
                        <Text style={s.goalPct}>{Math.round(pct)}%</Text>
                      </View>
                      <View style={s.goalBar}>
                        <View style={[s.goalFill, { width: `${pct}%` }]} />
                      </View>
                      <Text style={s.goalAmounts}>{formatCurrency(g.current)} / {formatCurrency(g.target)}</Text>
                    </View>
                  );
                })}
              </>
            )}

            {finance.upcomingEmis?.length > 0 && (
              <>
                <Text style={s.subSectionLabel}>UPCOMING EMIs</Text>
                {finance.upcomingEmis.map(e => (
                  <ItemRow key={e.id} icon={<CreditCard color="#111216" size={16} />}
                    title={e.title || 'EMI'} subtitle={`Due: ${formatDate(e.nextDueDate)}`}
                    badge={{ text: formatCurrency(e.amount), color: '#DC2626' }} />
                ))}
              </>
            )}
          </View>
        )}

        {/* ── TASK & PRODUCTIVITY ── */}
        {!hiddenSections['tasks'] && (
          <View style={s.section}>
            <SectionHeader title="TASKS & PRODUCTIVITY" icon={<ListTodo color="#111216" size={16} />} onPress={() => safeNav('TaskManagerScreen')} />
            {tasks.allTasks?.length > 0 ? tasks.allTasks.map(t => (
              <ItemRow key={t.id} icon={<ListTodo color="#111216" size={16} />}
                title={t.title}
                subtitle={t.dueDate ? `Due: ${formatDate(t.dueDate)}` : t.priority || 'Task'}
                badge={t.priority === 'Urgent' ? { text: 'Urgent', color: '#DC2626' } : null}
                onPress={() => safeNav('TaskManagerScreen')} />
            )) : <EmptyRow text="No pending tasks" />}
          </View>
        )}

        {/* ── UPCOMING ── */}
        {!hiddenSections['upcoming'] && (
          <View style={s.section}>
            <SectionHeader title="UPCOMING" icon={<ArrowUpRight color="#111216" size={16} />} />
            {upcoming.length > 0 ? upcoming.map((item, i) => (
              <ItemRow key={item.id + i} icon={SECTION_ICONS[item.type] || <Clock color="#111216" size={16} />}
                title={item.title}
                subtitle={`${item.type} • ${formatDate(item.date)}${item.time ? ' ' + formatTime(item.time) : ''}`}
                onPress={item.module ? () => safeNav(item.module) : null} />
            )) : <EmptyRow text="Nothing upcoming" />}
          </View>
        )}

        {/* ── PERSONAL LIFE ── */}
        {!hiddenSections['personal'] && (
          <View style={s.section}>
            <SectionHeader title="PERSONAL LIFE" icon={<LayoutDashboard color="#111216" size={16} />} />

            {personal.pendingShoppingItems > 0 && (
              <ItemRow icon={<ShoppingCart color="#111216" size={16} />}
                title="Shopping Lists"
                subtitle={`${personal.pendingShoppingItems} items pending`}
                badge={{ text: personal.activeShoppingLists?.length + ' lists', color: '#16A34A' }} />
            )}

            {personal.vehicles?.length > 0 && personal.vehicles.map(v => (
              <ItemRow key={v.id} icon={<Car color="#111216" size={16} />}
                title={v.name || `${v.make || ''} ${v.model || ''}`.trim() || 'Vehicle'}
                subtitle={v.plateNumber || v.type || 'Vehicle'}
                onPress={() => safeNav('VehicleManagerScreen')} />
            ))}

            {personal.music?.length > 0 && (
              <ItemRow icon={<Music color="#111216" size={16} />}
                title="My Music"
                subtitle={`${personal.music.length} saved tracks`}
                onPress={() => safeNav('MyMusicScreen')} />
            )}

            {personal.familyEvents?.length > 0 && personal.familyEvents.map(e => (
              <ItemRow key={e.id} icon={<Calendar color="#111216" size={16} />}
                title={e.title || 'Family Event'}
                subtitle={e.date ? formatDate(e.date) : ''} />
            ))}

            {personal.vehicles?.length === 0 && personal.music?.length === 0 &&
             personal.familyEvents?.length === 0 && personal.pendingShoppingItems === 0 && (
              <EmptyRow text="Add vehicles, music, family events or shopping lists to see them here" />
            )}
          </View>
        )}

        {/* ── RECENT ACTIVITY ── */}
        {!hiddenSections['recent'] && (
          <View style={s.section}>
            <SectionHeader title="RECENT ACTIVITY" icon={<Activity color="#111216" size={16} />} />
            {recentActivity.length > 0 ? recentActivity.map((a, i) => (
              <ItemRow key={i}
                icon={SECTION_ICONS[a.label] || <Activity color="#111216" size={16} />}
                title={a.title || 'Untitled'}
                subtitle={`${a.label} • ${relativeTime(a.ts)}`} />
            )) : <EmptyRow text="No recent activity" />}
          </View>
        )}

        {/* ── MODULE SHORTCUTS ── */}
        {!hiddenSections['shortcuts'] && (
          <View style={s.section}>
            <SectionHeader title="MODULE SHORTCUTS" icon={<Layers color="#111216" size={16} />} />
            <View style={s.shortcutsGrid}>
              {MODULE_SHORTCUTS.map(m => (
                <TouchableOpacity key={m.label} style={s.shortcutCard} onPress={() => safeNav(m.route)}>
                  <View style={s.shortcutIcon}><m.icon color="#111216" size={20} /></View>
                  <Text style={s.shortcutLabel}>{m.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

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

  greetCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, marginBottom: 14 },
  greetIconWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', justifyContent: 'center', alignItems: 'center' },
  greetText: { fontSize: 16.5, fontWeight: '800', color: '#111216' },
  greetDate: { fontSize: 12.5, color: '#6B7280', marginTop: 2 },
  urgentBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FEF2F2', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: '#FECACA' },
  urgentBadgeText: { fontSize: 11, color: '#DC2626', fontWeight: '700' },

  customizeCard: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, marginBottom: 14 },
  customizeTitle: { fontSize: 13, fontWeight: '700', color: '#111216', marginBottom: 10 },
  customizeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  customizeLabel: { fontSize: 14, color: '#111216' },
  customizeToggle: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB' },
  customizeToggleOn: { backgroundColor: '#111216', borderColor: '#111216' },

  section: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 15, marginBottom: 14 },
  secHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  secHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  secTitle: { fontSize: 11.5, fontWeight: '800', color: '#111216', letterSpacing: 1 },
  secAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  secActionText: { fontSize: 12, color: '#111216', fontWeight: '600' },
  subSectionLabel: { fontSize: 11, color: '#6B7280', fontWeight: '800', letterSpacing: 0.8, marginTop: 14, marginBottom: 8 },

  qaRow: { gap: 12, paddingBottom: 4 },
  qaBtn: { alignItems: 'center', gap: 6 },
  qaIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#111216', justifyContent: 'center', alignItems: 'center' },
  qaLabel: { fontSize: 11.5, color: '#111216', fontWeight: '600', textAlign: 'center' },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statCard: { width: '30%', flex: 1, backgroundColor: '#F5F5F7', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', padding: 11, alignItems: 'center', minWidth: 90 },
  statIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', marginBottom: 6, borderWidth: 1, borderColor: '#E5E7EB' },
  statValue: { fontSize: 20, fontWeight: '800', color: '#111216' },
  statLabel: { fontSize: 11, color: '#6B7280', textAlign: 'center', marginTop: 2, fontWeight: '500' },

  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  itemIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#F2F2F7', justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  itemBody: { flex: 1 },
  itemTitle: { fontSize: 14, fontWeight: '700', color: '#111216' },
  itemSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  emptyRow: { paddingVertical: 10 },
  emptyRowText: { fontSize: 13, color: '#6B7280', fontStyle: 'italic' },

  overdueCard: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FEF2F2', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#FECACA', marginBottom: 10 },
  overdueText: { fontSize: 13, color: '#DC2626', fontWeight: '700' },

  finRow: { flexDirection: 'row', marginBottom: 8 },
  finCard: { backgroundColor: '#F5F5F7', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', padding: 12 },
  finLabel: { fontSize: 11, color: '#6B7280', marginBottom: 4, fontWeight: '600' },
  finValue: { fontSize: 18, fontWeight: '800', color: '#111216' },
  finSub: { fontSize: 11, color: '#6B7280', marginTop: 3 },

  goalRow: { marginBottom: 10 },
  goalHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  goalTitle: { fontSize: 13, color: '#111216', fontWeight: '600', flex: 1 },
  goalPct: { fontSize: 13, color: '#111216', fontWeight: '800' },
  goalBar: { height: 6, backgroundColor: '#E5E7EB', borderRadius: 3, overflow: 'hidden' },
  goalFill: { height: '100%', backgroundColor: '#111216', borderRadius: 3 },
  goalAmounts: { fontSize: 11, color: '#6B7280', marginTop: 4 },

  shortcutsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  shortcutCard: { width: '30%', flex: 1, backgroundColor: '#F5F5F7', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', padding: 12, alignItems: 'center', gap: 8, minWidth: 80 },
  shortcutIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB', justifyContent: 'center', alignItems: 'center' },
  shortcutLabel: { fontSize: 12, color: '#111216', fontWeight: '600', textAlign: 'center' },
});

import React, { useContext, useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, TextInput, ActivityIndicator, FlatList, Keyboard, Platform, StatusBar
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import { useFocusEffect } from '@react-navigation/native';
import {
  Search, X, Clock, SlidersHorizontal,
  FolderOpen, CircleDollarSign, Calendar, CheckSquare, 
  ChevronRight, Bookmark, Film
} from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';

import { searchAll, getRecentSearches, saveRecentSearch, clearRecentSearches } from '../../../services/searchService';

const FILTER_TABS = ['All', 'Tasks', 'Finance', 'Reminders', 'Calendar', 'Entertainment'];

const FILTER_ICONS = {
  All: <FolderOpen size={14} color="#6B7280" />,
  Tasks: <CheckSquare size={14} color="#6B7280" />,
  Finance: <CircleDollarSign size={14} color="#6B7280" />,
  Reminders: <Bookmark size={14} color="#6B7280" />,
  Calendar: <Calendar size={14} color="#6B7280" />,
  Entertainment: <Film size={14} color="#6B7280" />,
};

// Map screen filter tabs to underlying engine categories
const mapFilterToCategory = (filterTab) => {
  if (filterTab === 'All') return null;
  return filterTab; // Engine already maps these string keywords (Tasks, Finance, etc)
};

export default function AdvancedSearchScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
  const { user } = useContext(AuthContext);

  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  
  const [recents, setRecents] = useState([]);
  
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false); // Did user execute a search?

  // 1. Load Recents
  const loadRecents = useCallback(async () => {
    if (!user?.user_id) return;
    const r = await getRecentSearches(user.user_id);
    setRecents(r);
  }, [user?.user_id]);

  useFocusEffect(useCallback(() => { loadRecents(); }, [loadRecents]));

  // 2. Perform Search
  const runSearch = async (qText) => {
    const term = qText.trim();
    if (!term) {
      setSearched(false);
      setResults([]);
      return;
    }
    setLoading(true);
    setSearched(true);
    
    // Engine performs search across all real module data
    const res = await searchAll(user.user_id, term);
    setResults(res);
    setLoading(false);

    // Save to recents
    await saveRecentSearch(user.user_id, term);
    loadRecents();
  };

  // Automatically search as you type (debounced manually via UX)
  useEffect(() => {
    const t = setTimeout(() => {
      if (query.trim().length > 1) runSearch(query);
      else if (query.trim().length === 0) setSearched(false);
    }, 400); // 400ms debounce
    return () => clearTimeout(t);
  }, [query]);

  // Apply Filter UI-side
  const displayResults = React.useMemo(() => {
    if (activeFilter === 'All') return results;
    // Map tab to matching modules
    return results.filter(r => {
      if (activeFilter === 'Tasks') return ['Daily Planner', 'Work Tasks'].includes(r.moduleName);
      if (activeFilter === 'Finance') return ['Expense Tracker', 'Khata Book', 'Monthly Budget', 'Bills & Payments', 'EMI Reminder', 'Goals & Savings', 'Wallet'].includes(r.moduleName);
      if (activeFilter === 'Reminders') return ['Advanced Reminders', 'EMI Reminder'].includes(r.moduleName);
      if (activeFilter === 'Calendar') return ['Advanced Calendar', 'Family Events', 'Personal Events', 'Birthdays'].includes(r.moduleName);
      if (activeFilter === 'Entertainment') return ['Movies & Series', 'My Music', 'Website & Link Manager'].includes(r.moduleName || r.module);
      return true;
    });
  }, [results, activeFilter]);

  // Actions
  const onChangeText = (text) => setQuery(text);
  const onClear = () => { setQuery(''); setSearched(false); setResults([]); setActiveFilter('All'); Keyboard.dismiss(); };
  const onRecentTap = (term) => { setQuery(term); runSearch(term); };
  const onClearRecents = async () => { await clearRecentSearches(user.user_id); setRecents([]); };

  // Result Click Navigation — Real Data Links
  const handleResultClick = (item) => {
    if (!item.route) return; // safeguard
    navigation.navigate(item.route);
  };

  // Render Result Card
  const renderResult = ({ item }) => (
    <TouchableOpacity style={s.resultCard} onPress={() => handleResultClick(item)}>
      <View style={s.resultIconWrap}>
        <Search color="#111216" size={18} />
      </View>
      <View style={s.resultBody}>
        <View style={s.resultTopRow}>
          <Text style={s.resultTitle} numberOfLines={1}>{item.title}</Text>
          <ChevronRight color="#9CA3AF" size={16} />
        </View>
        <Text style={s.resultModule}>{item.moduleName.toUpperCase()}</Text>
        {item.subtitle ? <Text style={s.resultDetail} numberOfLines={2}>{item.subtitle}</Text> : null}
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={s.safe}>
      {/* HEADER */}
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        <View style={{ width: 32 }} />
        <Text style={s.headerTitle}>Advanced Search</Text>
        <View style={{ width: 32 }} />
      </View>

      {/* SEARCH BAR */}
      <View style={s.searchBarWrap}>
        <View style={s.searchBar}>
          <Search color="#6B7280" size={18} />
          <TextInput
            style={s.searchInput}
            placeholder="Search anything across your app..."
            placeholderTextColor="#9CA3AF"
            value={query}
            onChangeText={onChangeText}
            autoFocus={false}
            returnKeyType="search"
            onSubmitEditing={() => runSearch(query)}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={onClear} style={{ padding: 4 }}>
              <X color="#6B7280" size={16} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* FILTER CHIPS */}
      <View style={s.filterWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterScroll}>
          {FILTER_TABS.map(f => {
            const isActive = activeFilter === f;
            return (
              <TouchableOpacity
                key={f}
                style={[s.chip, isActive && s.chipActive]}
                onPress={() => setActiveFilter(f)}
                activeOpacity={0.7}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {React.cloneElement(FILTER_ICONS[f], { color: isActive ? '#FFFFFF' : '#6B7280' })}
                  <Text style={[s.chipText, isActive && s.chipTextActive]}>{f}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* MAIN CONTENT */}
      {loading ? (
        <View style={s.centerState}>
          <ActivityIndicator color="#111216" size="large" />
          <Text style={s.centerText}>Searching...</Text>
        </View>
      ) : !searched ? (
        <ScrollView contentContainerStyle={s.initialContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {recents.length > 0 && (
            <View style={s.recentsSection}>
              <View style={s.recentHeader}>
                <Text style={s.sectionLabel}>RECENT SEARCHES</Text>
                <TouchableOpacity onPress={onClearRecents}>
                  <Text style={s.clearAll}>Clear All</Text>
                </TouchableOpacity>
              </View>
              {recents.map((r, i) => (
                <TouchableOpacity key={i} style={[s.recentItem, i === recents.length - 1 && { borderBottomWidth: 0 }]} onPress={() => onRecentTap(r)}>
                  <Clock color="#6B7280" size={15} />
                  <Text style={s.recentText}>{r}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <View style={s.tipsSection}>
            <Text style={[s.sectionLabel, { marginBottom: 6 }]}>SEARCH ACROSS</Text>
            {[
              'Work Tasks, Daily Tasks, Quick Notes',
              'Expenses, Khata Book, Bills, EMIs, Goals',
              'Vehicle Manager, Shopping Lists',
              'Family Events, Website & Links, Music',
              'Advanced Reminders, Advanced Calendar',
              'Attachments & Files'
            ].map((tip, i, arr) => (
              <View key={i} style={[s.tipRow, i === arr.length - 1 && { borderBottomWidth: 0 }]}>
                <View style={s.tipDot} />
                <Text style={s.tipText}>{tip}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      ) : displayResults.length === 0 ? (
        <View style={s.centerState}>
          <Search color="#9CA3AF" size={48} />
          <Text style={s.emptyTitle}>No results found</Text>
          <Text style={s.emptyDesc}>Try a different keyword or choose a different category.</Text>
          <TouchableOpacity onPress={onClear} style={{ marginTop: 20, paddingHorizontal: 20, paddingVertical: 11, backgroundColor: '#111216', borderRadius: 10 }}>
            <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>Clear Search</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <View style={s.resultsHeader}>
            <SlidersHorizontal color="#6B7280" size={14} />
            <Text style={s.resultsCount}>{displayResults.length} result{displayResults.length !== 1 ? 's' : ''}</Text>
          </View>
          <FlatList
            data={displayResults}
            keyExtractor={item => item.id}
            renderItem={renderResult}
            contentContainerStyle={s.resultsList}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          />
        </View>
      )}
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

  searchBarWrap: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#FFFFFF', borderRadius: 14,
    borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 14, height: 48
  },
  searchInput: { 
    flex: 1, color: '#111216', fontSize: 15, 
    ...Platform.select({ web: { outlineStyle: 'none' } })
  },

  filterWrap: { paddingBottom: 10 },
  filterScroll: { paddingHorizontal: 16, gap: 8 },
  chip: { 
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, 
    borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#FFFFFF',
    ...Platform.select({ web: { outlineStyle: 'none' } })
  },
  chipActive: { backgroundColor: '#111216', borderColor: '#111216' },
  chipText: { fontSize: 13, color: '#6B7280', fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },

  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingBottom: 60 },
  centerText: { color: '#6B7280', marginTop: 12, fontSize: 14 },
  emptyTitle: { fontSize: 18, color: '#111216', fontWeight: '700', marginTop: 14, marginBottom: 6 },
  emptyDesc: { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20 },

  resultsHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 10 },
  resultsCount: { fontSize: 12, color: '#6B7280', fontWeight: '700' },
  resultsList: { paddingHorizontal: 16, paddingBottom: 40 },
  resultCard: {
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB',
    padding: 14, marginBottom: 8
  },
  resultIconWrap: { width: 38, height: 38, borderRadius: 11, backgroundColor: '#F2F2F7', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  resultBody: { flex: 1 },
  resultTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  resultTitle: { fontSize: 15, fontWeight: '700', color: '#111216', flex: 1 },
  resultModule: { fontSize: 10.5, color: '#6B7280', fontWeight: '700', letterSpacing: 0.5, marginBottom: 4 },
  resultDetail: { fontSize: 13, color: '#6B7280', lineHeight: 18 },

  initialContent: { padding: 16, paddingBottom: 60 },
  recentsSection: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, marginBottom: 14 },
  recentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionLabel: { fontSize: 11, color: '#6B7280', fontWeight: '800', letterSpacing: 1.2 },
  clearAll: { fontSize: 12, color: '#111216', fontWeight: '700' },
  recentItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  recentText: { fontSize: 14, color: '#111216', fontWeight: '500' },

  tipsSection: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 16 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  tipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#111216' },
  tipText: { fontSize: 13.5, color: '#111216', flex: 1, lineHeight: 20, fontWeight: '500' },
});

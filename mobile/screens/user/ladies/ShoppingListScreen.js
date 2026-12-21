import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, Modal, SafeAreaView, Platform, Alert, ScrollView } from 'react-native';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import { AuthContext } from '../../../context/AuthContext';
import { getShoppingLists, addShoppingList, deleteShoppingList, addShoppingItem, toggleShoppingItem, deleteShoppingItem, updateShoppingItem } from '../../../services/personalDataService';
import SecurityFooter from '../../../components/SecurityFooter';
import ParticleBackground from '../../../components/ParticleBackground';
import { C } from '../../../constants/theme';
import { ShoppingCart, Shirt, Home, Sparkles, Activity, Smartphone, Briefcase, Baby, Car, Gift, PawPrint, Wrench, Package, Search, Plus, Trash2, ArrowLeft, CheckCircle, Circle, Edit2, ChevronRight, X } from 'lucide-react-native';

const CATEGORIES = [
  { id: 'Grocery', name: 'Grocery & Food', icon: ShoppingCart, desc: 'Fruits, veggies, daily needs' },
  { id: 'Clothing', name: 'Clothing & Fashion', icon: Shirt, desc: 'Men, women, kids apparel' },
  { id: 'Household', name: 'Home & Household', icon: Home, desc: 'Decor, cleaning, furniture' },
  { id: 'Personal', name: 'Personal Care', icon: Sparkles, desc: 'Skincare, haircare, bath' },
  { id: 'Health', name: 'Health & Wellness', icon: Activity, desc: 'Fitness, supplements' },
  { id: 'Electronics', name: 'Electronics', icon: Smartphone, desc: 'Gadgets, accessories' },
  { id: 'Office', name: 'Office & Study', icon: Briefcase, desc: 'Stationery, books' },
  { id: 'Kids', name: 'Kids & Baby', icon: Baby, desc: 'Toys, care, school' },
  { id: 'Vehicle', name: 'Vehicle & Travel', icon: Car, desc: 'Car/bike, travel items' },
  { id: 'Gifts', name: 'Gifts & Occasions', icon: Gift, desc: 'Birthdays, festivals' },
  { id: 'Pets', name: 'Pets', icon: PawPrint, desc: 'Pet food, toys, grooming' },
  { id: 'Tools', name: 'Tools & Hardware', icon: Wrench, desc: 'DIY, repairs, hardware' },
  { id: 'Other', name: 'Other', icon: Package, desc: 'Custom shopping needs' }
];

const UNITS = ['pcs', 'kg', 'g', 'litre', 'ml', 'pack', 'box', 'bottle', 'dozen', 'pair', 'set', 'other'];
const PRIORITIES = ['Low', 'Medium', 'High'];
const PRIORITY_COLORS = { 'Low': '#66BB6A', 'Medium': '#FFA726', 'High': '#EF5350' };

export default function ShoppingListScreen({ navigation }) {
  const s = useThemedStyles(baseStyles);
  const { user } = useContext(AuthContext);
  const userId = user?.user_id;
  const keyboardHeight = useKeyboardHeight();
  
  const [lists, setLists] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  
  const [selectedList, setSelectedList] = useState(null);
  
  // List Creation Flow
  const [catModalVisible, setCatModalVisible] = useState(false);
  const [nameModalVisible, setNameModalVisible] = useState(false);
  const [selectedCat, setSelectedCat] = useState(null);
  const [listName, setListName] = useState('');
  
  // Item Creation/Edit Flow
  const [itemModalVisible, setItemModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemName, setItemName] = useState('');
  const [itemQty, setItemQty] = useState('');
  const [itemUnit, setItemUnit] = useState('pcs');
  const [itemNotes, setItemNotes] = useState('');
  const [itemPriority, setItemPriority] = useState('Medium');

  // Delete State
  const [deleteData, setDeleteData] = useState(null);

  useEffect(() => { load(); }, []);

  const load = async () => {
    const data = await getShoppingLists(userId);
    setLists(data);
    if (selectedList) {
      const updated = data.find(l => l.id === selectedList.id);
      setSelectedList(updated || null);
    }
  };

  const startCreateList = () => {
    setSelectedCat(null);
    setListName('');
    setCatModalVisible(true);
  };

  const handleSelectCategory = (cat) => {
    setSelectedCat(cat);
    setCatModalVisible(false);
    setTimeout(() => setNameModalVisible(true), 150); // slight delay for smooth transition
  };

  const handleCreateList = async () => {
    if (!listName.trim()) return Alert.alert('Error', 'List name is required');
    await addShoppingList(userId, { name: listName.trim(), category: selectedCat.name });
    setNameModalVisible(false);
    load();
  };

  const getCategoryIcon = (catName) => {
    const cat = CATEGORIES.find(c => c.name === catName);
    return cat ? cat.icon : Package;
  };

  const confirmDelete = async () => {
    if (deleteData.type === 'list') {
      await deleteShoppingList(userId, deleteData.id);
    } else {
      await deleteShoppingItem(userId, deleteData.listId, deleteData.id);
    }
    setDeleteData(null);
    load();
  };

  const openAddItem = () => {
    setEditingItem(null);
    setItemName(''); setItemQty(''); setItemUnit('pcs'); setItemNotes(''); setItemPriority('Medium');
    setItemModalVisible(true);
  };

  const openEditItem = (item) => {
    setEditingItem(item);
    setItemName(item.text || ''); 
    setItemQty(item.quantity || ''); 
    setItemUnit(item.unit || 'pcs'); 
    setItemNotes(item.notes || ''); 
    setItemPriority(item.priority || 'Medium');
    setItemModalVisible(true);
  };

  const handleSaveItem = async () => {
    if (!itemName.trim()) return Alert.alert('Error', 'Item name is required');
    
    const itemData = {
      name: itemName.trim(),
      quantity: itemQty.trim(),
      unit: itemUnit,
      notes: itemNotes.trim(),
      priority: itemPriority
    };

    if (editingItem) {
      await updateShoppingItem(userId, selectedList.id, editingItem.id, itemData);
    } else {
      await addShoppingItem(userId, selectedList.id, itemData);
    }
    
    setItemModalVisible(false);
    load();
  };

  const handleDeleteRequest = (type, id, name, listId = null) => {
    let cleanName = typeof name === 'object' ? name.name : name;
    setDeleteData({ type, id, name: cleanName, listId });
  };

  const getListName = (l) => (typeof l?.name === 'object' ? (l.name?.name || '') : (l?.name || ''));
  const getListCategory = (l) => l?.category || (typeof l?.name === 'object' ? l.name?.category : null) || 'Other';

  const filteredLists = lists.filter(l => {
    const listTitle = getListName(l);
    const listCat = getListCategory(l);
    const matchesSearch = listTitle.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = activeFilter === 'All' || listCat === activeFilter;
    return matchesSearch && matchesFilter;
  });

  const availableFilters = ['All', ...new Set(lists.map(l => getListCategory(l)))];

  // ===================== INDIVIDUAL LIST ITEMS VIEW =====================
  if (selectedList) {
    const items = selectedList.items || [];
    const done = items.filter(i => i.purchased).length;
    const total = items.length;
    
    const ListIcon = getCategoryIcon(selectedList.category);

    return (
      <SafeAreaView style={s.safe}>
        <ParticleBackground />
        
        <View style={s.subHeader}>
          <TouchableOpacity onPress={() => setSelectedList(null)} style={s.subBackBtn}>
            <Text style={s.subBackText}>All Lists</Text>
          </TouchableOpacity>
        </View>

        <View style={s.listHeaderInfo}>
          <View style={s.listHeaderIconWrap}>
            <ListIcon size={28} color="#111216" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.listHeaderTitle} numberOfLines={1}>{getListName(selectedList)}</Text>
            <Text style={s.listHeaderSub}>{getListCategory(selectedList)}</Text>
          </View>
        </View>

        <View style={s.progressContainer}>
          <View style={s.progressRow}>
            <Text style={s.progressText}>{done} of {total} items purchased</Text>
            {total > 0 && <Text style={s.progressPercent}>{Math.round((done/total)*100)}%</Text>}
          </View>
          <View style={s.progressBarBg}>
            <View style={[s.progressBarFill, { width: total > 0 ? `${(done/total)*100}%` : '0%' }]} />
          </View>
        </View>

        <FlatList
          data={items} 
          keyExtractor={i => i.id}
          contentContainerStyle={s.list}
          renderItem={({ item }) => (
            <View style={[s.itemCard, item.purchased && s.itemCardCompleted]}>
              <TouchableOpacity onPress={() => { toggleShoppingItem(userId, selectedList.id, item.id).then(load); }} style={s.checkbox}>
                {item.purchased ? <CheckCircle size={24} color={C.success} /> : <Circle size={24} color={C.textMuted} />}
              </TouchableOpacity>
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={[s.itemName, item.purchased && s.strikethrough]}>{item.text}</Text>
                
                <View style={s.itemMetaRow}>
                  {item.quantity ? <Text style={[s.itemMeta, item.purchased && s.strikethrough]}>{item.quantity} {item.unit}</Text> : null}
                  {item.priority && item.priority !== 'Medium' && (
                    <View style={[s.priorityBadge, { backgroundColor: PRIORITY_COLORS[item.priority] + '20' }]}>
                      <Text style={[s.priorityText, { color: PRIORITY_COLORS[item.priority] }]}>{item.priority.toUpperCase()}</Text>
                    </View>
                  )}
                </View>
                
                {item.notes ? <Text style={[s.itemNotes, item.purchased && s.strikethrough]}>{item.notes}</Text> : null}
              </View>
              <View style={s.itemActions}>
                <TouchableOpacity onPress={() => openEditItem(item)} style={s.actionBtn}>
                  <Edit2 size={16} color={item.purchased ? '#9CA3AF' : '#111216'} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDeleteRequest('item', item.id, item.text, selectedList.id)} style={s.actionBtn}>
                  <Trash2 size={16} color={C.error} />
                </TouchableOpacity>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <ShoppingCart size={48} color={C.textMuted} style={{ marginBottom: 12 }} />
              <Text style={s.emptyText}>List is empty</Text>
              <Text style={s.emptySub}>Tap + to add items</Text>
            </View>
          }
          ListFooterComponent={<SecurityFooter style={{ marginTop: 24 }} />}
        />

        <TouchableOpacity style={s.fab} onPress={openAddItem} activeOpacity={0.85}>
          <Plus size={26} color="#FFFFFF" strokeWidth={2.5} />
        </TouchableOpacity>

        {/* Delete Confirmation Modal */}
        <Modal visible={!!deleteData} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setDeleteData(null)}>
          <View style={s.overlayCenter}>
            <View style={s.alertBox}>
              <Text style={s.modalTitle}>{deleteData?.type === 'list' ? 'Delete List' : 'Delete Item'}</Text>
              <Text style={{ fontSize: 14, color: '#6B7280', marginBottom: 20, marginTop: 8, lineHeight: 22 }}>
                Are you sure you want to delete "{deleteData?.name}"?
              </Text>
              <View style={s.modalBtns}>
                <TouchableOpacity style={s.cancelBtn} onPress={() => setDeleteData(null)}><Text style={s.cancelText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={[s.saveBtn, { backgroundColor: '#DC2626' }]} onPress={confirmDelete}><Text style={[s.saveText, { color: '#FFFFFF' }]}>Delete</Text></TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Add/Edit Item Modal */}
        <Modal visible={itemModalVisible} animationType="slide" transparent statusBarTranslucent onRequestClose={() => setItemModalVisible(false)}>
          <View style={[s.overlay, { paddingBottom: keyboardHeight }]}>
            <View style={s.modal}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <Text style={s.modalTitle}>{editingItem ? 'Edit Item' : 'Add Item'}</Text>
                <TouchableOpacity onPress={() => setItemModalVisible(false)}><X size={24} color="#6B7280"/></TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Text style={s.label}>ITEM NAME *</Text>
                <TextInput style={s.input} value={itemName} onChangeText={setItemName} placeholder="e.g. Basmati Rice" placeholderTextColor="#8E8E93" />
                
                <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.label}>QUANTITY</Text>
                    <TextInput style={s.input} value={itemQty} onChangeText={setItemQty} placeholder="e.g. 5" placeholderTextColor="#8E8E93" keyboardType="numeric" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.label}>UNIT</Text>
                    <View style={[s.input, { padding: 0 }]}>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 10, alignItems: 'center' }}>
                        {UNITS.map(u => (
                          <TouchableOpacity key={u} style={[s.unitChip, itemUnit === u && s.unitChipActive]} onPress={() => setItemUnit(u)}>
                            <Text style={[s.unitText, itemUnit === u && s.unitTextActive]}>{u}</Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  </View>
                </View>

                <Text style={s.label}>PRIORITY</Text>
                <View style={s.priorityRow}>
                  {PRIORITIES.map(p => (
                    <TouchableOpacity key={p} style={[s.priorityBtn, itemPriority === p && { backgroundColor: '#111216', borderColor: '#111216' }]} onPress={() => setItemPriority(p)}>
                      <Text style={[s.priorityBtnText, itemPriority === p && { color: '#FFFFFF' }]}>{p.toUpperCase()}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={s.label}>NOTES (OPTIONAL)</Text>
                <TextInput style={[s.input, { minHeight: 70, height: 'auto', textAlignVertical: 'top' }]} value={itemNotes} onChangeText={setItemNotes} multiline placeholder="Any specific brand or detail..." placeholderTextColor="#8E8E93" />

                <TouchableOpacity style={[s.saveBtn, { marginTop: 24, flex: 0 }]} onPress={handleSaveItem}>
                  <Text style={s.saveText}>{editingItem ? 'Update Item' : 'Add Item'}</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </Modal>

      </SafeAreaView>
    );
  }

  // ===================== MAIN LISTS VIEW =====================
  return (
    <SafeAreaView style={s.safe}>
      <ParticleBackground />

      <View style={s.searchContainer}>
        <View style={s.searchBar}>
          <Search size={20} color={C.textMuted} />
          <TextInput style={s.searchInput} placeholder="Search lists..." placeholderTextColor={C.textMuted} value={searchQuery} onChangeText={setSearchQuery} />
        </View>
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
          {availableFilters.map(f => (
            <TouchableOpacity key={f} style={[s.filterTab, activeFilter === f && s.filterTabActive]} onPress={() => setActiveFilter(f)}>
              <Text style={[s.filterText, activeFilter === f && s.filterTextActive]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={filteredLists} 
        keyExtractor={l => l.id}
        contentContainerStyle={s.list}
        renderItem={({ item }) => {
          const done = (item.items || []).filter(i => i.purchased).length;
          const total = (item.items || []).length;
          const listTitle = getListName(item);
          const listCat = getListCategory(item);
          const ListIcon = getCategoryIcon(listCat);
          
          return (
            <TouchableOpacity style={s.listCardMain} onPress={() => setSelectedList(item)} activeOpacity={0.8}>
              <View style={s.listIconMain}>
                <ListIcon size={24} color="#111216" />
              </View>
              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={s.listNameMain}>{listTitle}</Text>
                <Text style={s.listCategoryText}>{listCat}</Text>
                <View style={s.listMiniProgress}>
                  <Text style={s.listMetaMain}>{done}/{total} items completed</Text>
                  <View style={s.miniBarBg}>
                    <View style={[s.miniBarFill, { width: total > 0 ? `${(done/total)*100}%` : '0%' }]} />
                  </View>
                </View>
              </View>
              <TouchableOpacity onPress={() => handleDeleteRequest('list', item.id, item.name)} style={s.actionBtn}>
                <Trash2 size={18} color={C.error} />
              </TouchableOpacity>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={s.emptyMain}>
            <ShoppingCart size={64} color="#111216" style={{ marginBottom: 16, opacity: 0.85 }} />
            <Text style={s.emptyTextMain}>No shopping lists yet</Text>
            <Text style={s.emptySubMain}>Create your first shopping list to get started.</Text>
          </View>
        }
        ListFooterComponent={<SecurityFooter style={{ marginTop: 24 }} />}
      />

      {/* Delete Confirmation Modal */}
      <Modal visible={!!deleteData} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setDeleteData(null)}>
        <View style={s.overlayCenter}>
          <View style={s.alertBox}>
            <Text style={s.modalTitle}>{deleteData?.type === 'list' ? 'Delete List' : 'Delete Item'}</Text>
            <Text style={{ fontSize: 14, color: '#6B7280', marginBottom: 20, marginTop: 8, lineHeight: 22 }}>
              Are you sure you want to delete "{deleteData?.name}"?
            </Text>
            <View style={s.modalBtns}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setDeleteData(null)}><Text style={s.cancelText}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity style={[s.saveBtn, { backgroundColor: '#DC2626' }]} onPress={confirmDelete}><Text style={[s.saveText, { color: '#FFFFFF' }]}>Delete</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* CATEGORY SELECTION MODAL */}
      <Modal visible={catModalVisible} animationType="slide" transparent statusBarTranslucent onRequestClose={() => setCatModalVisible(false)}>
        <View style={s.overlay}>
          <View style={[s.modal, { height: '85%' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text style={s.modalTitle}>Create Shopping List</Text>
              <TouchableOpacity onPress={() => setCatModalVisible(false)}><X size={24} color="#6B7280"/></TouchableOpacity>
            </View>
            <Text style={s.modalSub}>What are you shopping for?</Text>
            
            <FlatList
              data={CATEGORIES}
              keyExtractor={c => c.id}
              numColumns={2}
              showsVerticalScrollIndicator={false}
              columnWrapperStyle={{ gap: 12 }}
              contentContainerStyle={{ paddingBottom: 40, paddingTop: 16 }}
              renderItem={({ item }) => {
                const IconComp = item.icon;
                return (
                  <TouchableOpacity style={s.catCard} onPress={() => handleSelectCategory(item)}>
                    <View style={s.catIconWrap}><IconComp size={24} color="#111216" /></View>
                    <Text style={s.catName}>{item.name}</Text>
                    <Text style={s.catDesc} numberOfLines={2}>{item.desc}</Text>
                  </TouchableOpacity>
                )
              }}
            />
          </View>
        </View>
      </Modal>

      {/* NAME INPUT MODAL */}
      <Modal visible={nameModalVisible} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setNameModalVisible(false)}>
        <View style={[s.overlayCenter, { paddingBottom: keyboardHeight }]}>
          <View style={s.alertBox}>
            <Text style={s.modalTitle}>Name Your List</Text>
            <View style={s.selectedCatBadge}>
              {selectedCat && <selectedCat.icon size={16} color="#111216" />}
              <Text style={s.selectedCatText}>{selectedCat?.name}</Text>
            </View>
            <TextInput style={[s.input, { marginTop: 16 }]} value={listName} onChangeText={setListName} placeholder="e.g. Monthly Grocery, Winter Clothes" placeholderTextColor="#8E8E93" />
            <View style={s.modalBtns}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setNameModalVisible(false)}><Text style={s.cancelText}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity style={s.saveBtn} onPress={handleCreateList}><Text style={s.saveText}>Create List</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <TouchableOpacity style={s.fab} onPress={startCreateList} activeOpacity={0.85}>
        <Plus size={26} color="#FFFFFF" strokeWidth={2.5} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F5F7' },
  // Common
  fab: { position: 'absolute', bottom: 24, right: 24, backgroundColor: '#111216', width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8 },
  list: { padding: 16, paddingBottom: 100 },
  actionBtn: { padding: 8 },
  label: { fontSize: 10, fontWeight: '700', color: '#6B7280', letterSpacing: 1.2, marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, padding: 14, fontSize: 15, color: '#111216', outlineStyle: 'none', height: 50, justifyContent: 'center' },
  
  // Modals
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  overlayCenter: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modal: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 32, maxHeight: '90%' },
  alertBox: { backgroundColor: '#FFFFFF', width: '100%', maxWidth: 380, borderRadius: 20, padding: 24, borderWidth: 1, borderColor: '#E5E7EB' },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#111216' },
  modalSub: { fontSize: 14, color: '#6B7280', marginBottom: 12 },
  modalBtns: { flexDirection: 'row', gap: 12, marginTop: 24 },
  cancelBtn: { flex: 1, padding: 15, borderRadius: 12, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center' },
  cancelText: { color: '#111216', fontWeight: '700', fontSize: 15 },
  saveBtn: { flex: 1, backgroundColor: '#111216', padding: 15, borderRadius: 12, alignItems: 'center' },
  saveText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  
  // Main View
  searchContainer: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 14, height: 46 },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 15, color: '#111216', outlineStyle: 'none' },
  filters: { paddingHorizontal: 16, paddingVertical: 10, gap: 10 },
  filterTab: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB' },
  filterTabActive: { backgroundColor: '#111216', borderColor: '#111216' },
  filterText: { fontSize: 13, color: '#6B7280', fontWeight: '600' },
  filterTextActive: { color: '#FFFFFF' },
  listCardMain: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  listIconMain: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#F2F2F7', justifyContent: 'center', alignItems: 'center' },
  listNameMain: { fontSize: 17, fontWeight: '700', color: '#111216' },
  listCategoryText: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  listMiniProgress: { marginTop: 8 },
  listMetaMain: { fontSize: 11, color: '#6B7280', marginBottom: 4 },
  miniBarBg: { height: 4, backgroundColor: '#E5E7EB', borderRadius: 2, overflow: 'hidden' },
  miniBarFill: { height: '100%', backgroundColor: '#111216' },
  emptyMain: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 40 },
  emptyTextMain: { fontSize: 20, fontWeight: '800', color: '#111216', marginBottom: 8, textAlign: 'center' },
  emptySubMain: { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20 },

  // Category Selection
  catCard: { flex: 1, backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 16, padding: 16, marginBottom: 12, alignItems: 'center', textAlign: 'center' },
  catIconWrap: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', marginBottom: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  catName: { fontSize: 14, fontWeight: '700', color: '#111216', marginBottom: 4, textAlign: 'center' },
  catDesc: { fontSize: 11, color: '#6B7280', textAlign: 'center', lineHeight: 16 },
  selectedCatBadge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', backgroundColor: '#F2F2F7', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, gap: 6, marginTop: 12 },
  selectedCatText: { color: '#111216', fontSize: 12, fontWeight: '700' },

  // Items View
  subHeader: { paddingHorizontal: 16, paddingTop: 12 },
  subBackBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 14, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB', alignSelf: 'flex-start' },
  subBackText: { color: '#111216', fontSize: 13, fontWeight: '700' },
  listHeaderInfo: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginTop: 12, marginBottom: 20 },
  listHeaderIconWrap: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  listHeaderTitle: { fontSize: 24, fontWeight: '800', color: '#111216' },
  listHeaderSub: { fontSize: 14, color: '#6B7280', marginTop: 4 },
  progressContainer: { paddingHorizontal: 16, marginBottom: 20 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressText: { fontSize: 13, color: '#6B7280' },
  progressPercent: { fontSize: 13, fontWeight: '700', color: '#111216' },
  progressBarBg: { height: 6, backgroundColor: '#E5E7EB', borderRadius: 3, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: '#111216' },
  
  itemCard: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#E5E7EB' },
  itemCardCompleted: { opacity: 0.6 },
  checkbox: { padding: 4, paddingTop: 0 },
  itemName: { fontSize: 16, color: '#111216', fontWeight: '700' },
  itemMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  itemMeta: { fontSize: 13, color: '#6B7280' },
  itemNotes: { fontSize: 12, color: '#6B7280', marginTop: 8, fontStyle: 'italic' },
  itemActions: { flexDirection: 'row', gap: 4 },
  strikethrough: { textDecorationLine: 'line-through', textDecorationStyle: 'solid', color: '#9CA3AF' },
  priorityRow: { flexDirection: 'row', gap: 10 },
  priorityBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7', alignItems: 'center' },
  priorityBtnText: { fontSize: 12, fontWeight: '700', color: '#6B7280' },
  priorityBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  priorityText: { fontSize: 9, fontWeight: '800' },
  unitChip: { paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', borderRightWidth: 1, borderRightColor: '#E5E7EB', height: '100%' },
  unitChipActive: { backgroundColor: '#111216' },
  unitText: { fontSize: 14, color: '#6B7280', fontWeight: '500' },
  unitTextActive: { color: '#FFFFFF', fontWeight: '700' }
});

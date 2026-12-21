import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, Modal, SafeAreaView, Alert, ScrollView, Platform } from 'react-native';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import { useThemedStyles, useDarkColors } from '../../../utils/useThemedStyles';
import { AuthContext } from '../../../context/AuthContext';
import { getRecipes, addRecipe, updateRecipe, deleteRecipe } from '../../../services/personalDataService';
import SecurityFooter from '../../../components/SecurityFooter';
import { C } from '../../../constants/theme';
import { ArrowLeft, Plus, Trash2, Clock, ChefHat, BookOpen } from 'lucide-react-native';
import ParticleBackground from '../../../components/ParticleBackground';

export default function RecipesScreen({ navigation }) {
  const styles = useThemedStyles(baseStyles);
  const dc = useDarkColors();
  const { user } = useContext(AuthContext);
  const userId = user?.user_id || user?.id;
  const keyboardHeight = useKeyboardHeight();
  const [recipes, setRecipes] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isDetailModalVisible, setIsDetailModalVisible] = useState(false);
  const [isRandomModalVisible, setIsRandomModalVisible] = useState(false);
  
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Breakfast');
  const [cookingTime, setCookingTime] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [steps, setSteps] = useState('');
  const [notes, setNotes] = useState('');
  
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [deleteRecipeId, setDeleteRecipeId] = useState(null);

  const categories = ['Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Dessert', 'Drinks', 'Other'];

  useEffect(() => {
    if (userId) {
      loadRecipes();
    }
  }, [userId]);

  const loadRecipes = async () => {
    try {
      const data = await getRecipes(userId);
      setRecipes(Array.isArray(data) ? data : []);
    } catch (e) {
      setRecipes([]);
    }
  };

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setCategory('Breakfast');
    setCookingTime('');
    setIngredients('');
    setSteps('');
    setNotes('');
    setIsModalVisible(true);
  };

  const openEditModal = (recipe) => {
    setEditingId(recipe.id);
    setName(recipe.name);
    setCategory(recipe.category);
    setCookingTime(recipe.cookingTime || '');
    setIngredients(recipe.ingredients || '');
    setSteps(recipe.steps || '');
    setNotes(recipe.notes || '');
    setIsDetailModalVisible(false);
    setIsModalVisible(true);
  };

  const handleSave = async () => {
    if (!name.trim()) return Alert.alert('Validation', 'Please enter a recipe name.');
    try {
      const recipeData = {
        name: name.trim(),
        category,
        cookingTime: cookingTime.trim(),
        ingredients: ingredients.trim(),
        steps: steps.trim(),
        notes: notes.trim(),
        updatedAt: new Date().toISOString()
      };

      if (editingId) {
        await updateRecipe(userId, editingId, recipeData);
      } else {
        await addRecipe(userId, recipeData);
      }

      setIsModalVisible(false);
      await loadRecipes();
    } catch (e) {
      Alert.alert('Error', 'Could not save recipe. Please try again.');
    }
  };

  const handleDelete = (id) => {
    setDeleteRecipeId(id);
  };

  const confirmDelete = async () => {
    if (!deleteRecipeId) return;
    await deleteRecipe(userId, deleteRecipeId);
    setDeleteRecipeId(null);
    setIsDetailModalVisible(false);
    await loadRecipes();
  };

  const pickRandom = () => {
    if (recipes.length === 0) return Alert.alert('No recipes', 'Add some recipes first!');
    const random = recipes[Math.floor(Math.random() * recipes.length)];
    setSelectedRecipe(random);
    setIsRandomModalVisible(true);
  };

  const filteredRecipes = recipes.filter(r => (r.name || '').toLowerCase().includes(searchQuery.toLowerCase()));

    const renderRecipeItem = ({ item }) => (
    <TouchableOpacity style={styles.card} onPress={() => { setSelectedRecipe(item); setIsDetailModalVisible(true); }}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>{item.name}</Text>
        <View style={styles.cardActions}>
          <Text style={styles.cardCat}>{item.category}</Text>
          <TouchableOpacity onPress={() => handleDelete(item.id)} style={{padding: 4}}>
            <Trash2 size={20} color={C.error} />
          </TouchableOpacity>
        </View>
      </View>
      {item.cookingTime ? <View style={{flexDirection: 'row', alignItems: 'center', marginTop: 4}}><Clock size={12} color={C.textMuted} /><Text style={styles.cardTime}> {item.cookingTime}</Text></View> : null}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <ParticleBackground />
      

      <View style={styles.topActions}>
        <TouchableOpacity style={[styles.randomBtn, {flexDirection: 'row', alignItems: 'center', justifyContent: 'center'}]} onPress={pickRandom} activeOpacity={0.85}>
          <ChefHat size={20} color="#FFFFFF" style={{marginRight: 8}}/><Text style={styles.randomBtnText}>Aaj Kya Banaye?</Text>
        </TouchableOpacity>
        <TextInput
          style={styles.searchBar}
          placeholder="Search recipes..."
          placeholderTextColor="#8E8E93"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {recipes.length === 0 ? (
        <View style={styles.emptyContainer}>
          <BookOpen size={48} color={C.textMuted} style={{marginBottom: 12}} />
          <Text style={styles.emptyText}>No recipes saved yet.</Text>
        </View>
      ) : (
        <FlatList
          data={filteredRecipes}
          keyExtractor={(item, idx) => item?.id || String(idx)}
          renderItem={renderRecipeItem}
          contentContainerStyle={styles.listContent}
          ListFooterComponent={<SecurityFooter />}
        />
      )}

      {/* Add/Edit Modal */}
      <Modal visible={isModalVisible} animationType="slide" transparent={true} statusBarTranslucent onRequestClose={() => setIsModalVisible(false)}>
        <View style={[styles.modalOverlay, { paddingBottom: keyboardHeight }]}>
          <View style={styles.modalContentFullscreen}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setIsModalVisible(false)} style={styles.modalHeaderCancel}><Text style={{color: dc.icon('#111216'), fontWeight: '700'}}>Cancel</Text></TouchableOpacity>
              <Text style={styles.modalTitle}>{editingId ? 'Edit Recipe' : 'Add Recipe'}</Text>
              <TouchableOpacity onPress={handleSave} style={styles.modalHeaderSave}><Text style={{color: '#FFFFFF', fontWeight:'700'}}>Save</Text></TouchableOpacity>
            </View>
            <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Recipe Name</Text>
              <TextInput style={styles.input} placeholder="e.g. Paneer Butter Masala" placeholderTextColor="#8E8E93" value={name} onChangeText={setName} />
              
              <Text style={styles.label}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
                {categories.map(cat => (
                  <TouchableOpacity key={cat} style={[styles.catBtn, category === cat && styles.catBtnActive]} onPress={() => setCategory(cat)}>
                    <Text style={[styles.catBtnText, category === cat && styles.catBtnTextActive]}>{cat}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              
              <Text style={styles.label}>Cooking Time</Text>
              <TextInput style={styles.input} placeholder="e.g. 45 mins" placeholderTextColor="#8E8E93" value={cookingTime} onChangeText={setCookingTime} />
              
              <Text style={styles.label}>Ingredients (comma separated or new lines)</Text>
              <TextInput style={[styles.input, styles.textArea]} placeholder="Ingredients..." placeholderTextColor="#8E8E93" multiline value={ingredients} onChangeText={setIngredients} />
              
              <Text style={styles.label}>Steps</Text>
              <TextInput style={[styles.input, styles.textArea]} placeholder="Cooking steps..." placeholderTextColor="#8E8E93" multiline value={steps} onChangeText={setSteps} />
              
              <Text style={styles.label}>Notes</Text>
              <TextInput style={styles.input} placeholder="Any tips?" placeholderTextColor="#8E8E93" value={notes} onChangeText={setNotes} />
              <View style={{height: 50}} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Detail Modal */}
      <Modal visible={isDetailModalVisible} animationType="fade" transparent={true} statusBarTranslucent onRequestClose={() => setIsDetailModalVisible(false)}>
        <View style={styles.modalOverlayCenter}>
          <View style={styles.detailCard}>
            {selectedRecipe && (
              <ScrollView>
                <View style={styles.detailHeader}>
                  <Text style={styles.detailTitle}>{selectedRecipe.name}</Text>
                  <TouchableOpacity onPress={() => setIsDetailModalVisible(false)}><Text style={{color: '#6B7280', fontSize: 24, fontWeight: '700'}}>×</Text></TouchableOpacity>
                </View>
                <Text style={styles.detailMeta}>{selectedRecipe.category} {selectedRecipe.cookingTime ? `â€¢ â±ï¸ ${selectedRecipe.cookingTime}` : ''}</Text>
                
                {selectedRecipe.ingredients ? (
                  <>
                    <Text style={styles.sectionTitle}>Ingredients</Text>
                    <Text style={styles.detailText}>{selectedRecipe.ingredients}</Text>
                  </>
                ) : null}

                {selectedRecipe.steps ? (
                  <>
                    <Text style={styles.sectionTitle}>Steps</Text>
                    <Text style={styles.detailText}>{selectedRecipe.steps}</Text>
                  </>
                ) : null}

                {selectedRecipe.notes ? (
                  <>
                    <Text style={styles.sectionTitle}>Notes</Text>
                    <Text style={styles.detailText}>{selectedRecipe.notes}</Text>
                  </>
                ) : null}

                <View style={styles.detailActions}>
                  <TouchableOpacity style={styles.editBtn} onPress={() => openEditModal(selectedRecipe)}>
                    <Text style={styles.editBtnText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(selectedRecipe.id)}>
                    <Text style={styles.deleteBtnText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Random Modal */}
      <Modal visible={isRandomModalVisible} animationType="fade" transparent={true} statusBarTranslucent onRequestClose={() => setIsRandomModalVisible(false)}>
        <View style={styles.modalOverlayCenter}>
          <View style={styles.randomCard}>
            <Text style={styles.randomHeader}>You should make:</Text>
            {selectedRecipe && (
              <>
                <Text style={styles.randomTitle}>{selectedRecipe.name}</Text>
                <Text style={styles.randomCat}>{selectedRecipe.category}</Text>
                <View style={styles.randomActions}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setIsRandomModalVisible(false)}>
                    <Text style={styles.cancelBtnText}>Maybe Later</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.saveBtn} onPress={() => { setIsRandomModalVisible(false); setIsDetailModalVisible(true); }}>
                    <Text style={styles.saveBtnText}>View Recipe</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      <TouchableOpacity style={{ position: 'absolute', bottom: 24, right: 24, backgroundColor: '#111216', width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8 }} onPress={openAddModal} activeOpacity={0.85}>
        <Plus size={26} color="#FFFFFF" strokeWidth={2.5} />
      </TouchableOpacity>
    
      {/* Delete Confirmation Modal */}
      <Modal visible={!!deleteRecipeId} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setDeleteRecipeId(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#FFFFFF', width: '100%', maxWidth: 340, borderRadius: 20, padding: 24, borderWidth: 1, borderColor: '#E5E7EB' }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#111216', marginBottom: 10 }}>Delete Recipe</Text>
            <Text style={{ fontSize: 14, color: '#6B7280', marginBottom: 20, lineHeight: 20 }}>Are you sure you want to delete this recipe?</Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity style={{ flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center' }} onPress={() => setDeleteRecipeId(null)}>
                <Text style={{ color: '#111216', fontWeight: '700' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={{ flex: 1, backgroundColor: '#DC2626', padding: 14, borderRadius: 12, alignItems: 'center' }} onPress={confirmDelete}>
                <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F7' },
  topActions: { padding: 16, gap: 12 },
  randomBtn: { backgroundColor: '#111216', padding: 14, borderRadius: 14, alignItems: 'center' },
  randomBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  searchBar: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, color: '#111216', padding: 12, fontSize: 15, outlineStyle: 'none' },
  listContent: { padding: 16, gap: 12, paddingBottom: 100 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingBottom: 60 },
  emptyText: { color: '#111216', fontSize: 16, fontWeight: '700' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 16 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { color: '#111216', fontSize: 16, fontWeight: '700', flex: 1 },
  cardCat: { color: '#111216', fontSize: 12, fontWeight: '600', backgroundColor: '#F2F2F7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, overflow: 'hidden' },
  cardTime: { color: '#6B7280', fontSize: 12 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalOverlayCenter: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContentFullscreen: { backgroundColor: '#FFFFFF', flex: 1, marginTop: 40, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderColor: '#E5E7EB' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  modalHeaderCancel: { backgroundColor: '#F2F2F7', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10 },
  modalHeaderSave: { backgroundColor: '#111216', paddingHorizontal: 16, paddingVertical: 7, borderRadius: 10 },
  modalTitle: { color: '#111216', fontSize: 18, fontWeight: '800' },
  modalScroll: { padding: 16 },
  label: { color: '#6B7280', marginBottom: 8, marginTop: 12, fontSize: 12, fontWeight: '700' },
  input: { backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, color: '#111216', padding: 12, fontSize: 15, outlineStyle: 'none' },
  textArea: { height: 100, textAlignVertical: 'top' },
  catScroll: { flexDirection: 'row', marginBottom: 8 },
  catBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7', marginRight: 8 },
  catBtnActive: { backgroundColor: '#111216', borderColor: '#111216' },
  catBtnText: { color: '#6B7280', fontSize: 14, fontWeight: '600' },
  catBtnTextActive: { color: '#FFFFFF', fontWeight: '700' },
  detailCard: { backgroundColor: '#FFFFFF', width: '100%', borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', padding: 22, maxHeight: '80%' },
  detailHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  detailTitle: { color: '#111216', fontSize: 22, fontWeight: '800', flex: 1, marginRight: 16 },
  detailMeta: { color: '#6B7280', fontSize: 14, marginBottom: 16, marginTop: 4, fontWeight: '600' },
  sectionTitle: { color: '#6B7280', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', marginBottom: 8, marginTop: 16 },
  detailText: { color: '#111216', fontSize: 15, lineHeight: 22 },
  detailActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 28, gap: 12 },
  editBtn: { flex: 1, backgroundColor: '#111216', padding: 12, borderRadius: 10, alignItems: 'center' },
  editBtnText: { color: '#FFFFFF', fontWeight: '700' },
  deleteBtn: { flex: 1, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', padding: 12, borderRadius: 10, alignItems: 'center' },
  deleteBtnText: { color: '#DC2626', fontWeight: '700' },
  randomCard: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', padding: 28, width: '100%', maxWidth: 360, alignItems: 'center' },
  randomHeader: { color: '#6B7280', fontSize: 15, marginBottom: 12, fontWeight: '600' },
  randomTitle: { color: '#111216', fontSize: 26, fontWeight: '800', textAlign: 'center', marginBottom: 8 },
  randomCat: { color: '#6B7280', fontSize: 14, marginBottom: 28 },
  randomActions: { flexDirection: 'row', gap: 12, width: '100%' },
  cancelBtn: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center' },
  cancelBtnText: { color: '#111216', fontWeight: '700' },
  saveBtn: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#111216', alignItems: 'center' },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700' },
});



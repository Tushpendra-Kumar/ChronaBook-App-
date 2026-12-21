import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, Modal, SafeAreaView, Alert, Platform, ScrollView } from 'react-native';
import useKeyboardHeight from '../../../hooks/useKeyboardHeight';
import { useThemedStyles } from '../../../utils/useThemedStyles';
import { AuthContext } from '../../../context/AuthContext';
import { getBudget, saveBudget } from '../../../services/personalDataService';
import SecurityFooter from '../../../components/SecurityFooter';
import { C } from '../../../constants/theme';
import { ArrowLeft, Plus, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react-native';
import ParticleBackground from '../../../components/ParticleBackground';

export default function MonthlyBudgetScreen({ navigation }) {
  const styles = useThemedStyles(baseStyles);
  const formatCurrency = (val) => '₹' + (Number(val) || 0).toLocaleString('en-IN');
  const { user } = useContext(AuthContext);
  const keyboardHeight = useKeyboardHeight();
  const [currentMonth, setCurrentMonth] = useState('');
  const [budgetData, setBudgetData] = useState({ budget: 0, expenses: [] });
  const [isBudgetModalVisible, setIsBudgetModalVisible] = useState(false);
  const [isExpenseModalVisible, setIsExpenseModalVisible] = useState(false);
  
  // Budget form
  const [budgetAmount, setBudgetAmount] = useState('');
  
  // Expense form
  const [amount, setAmount] = useState('');
  const [deleteExpenseId, setDeleteExpenseId] = useState(null);
  const [category, setCategory] = useState('Other');
  const [description, setDescription] = useState('');
  
  const categories = ['Grocery', 'Household', 'Clothing', 'Medical', 'Education', 'Entertainment', 'Other'];

  useEffect(() => {
    const today = new Date();
    const monthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    setCurrentMonth(monthStr);
  }, []);

  useEffect(() => {
    if (user && currentMonth) {
      loadBudget();
    }
  }, [user, currentMonth]);

  const loadBudget = async () => {
    try {
      // fallback in case getBudget is not generic
      const data = await getBudget(user.id, currentMonth);
      if (data) {
        setBudgetData(data);
      } else {
        setBudgetData({ budget: 0, expenses: [] });
      }
    } catch (e) {
      setBudgetData({ budget: 0, expenses: [] });
    }
  };

  const handleSaveBudget = async () => {
    if (!budgetAmount || isNaN(budgetAmount)) return Alert.alert('Error', 'Please enter a valid amount');
    const newBudgetData = { ...budgetData, budget: parseFloat(budgetAmount) };
    setBudgetData(newBudgetData);
    await saveBudget(user.id, currentMonth, newBudgetData);
    setIsBudgetModalVisible(false);
    setBudgetAmount('');
  };

  const handleAddExpense = async () => {
    if (!amount || isNaN(amount)) return Alert.alert('Error', 'Please enter a valid amount');
    if (!description) return Alert.alert('Error', 'Please enter a description');
    
    const newExpense = {
      id: Date.now().toString(),
      amount: parseFloat(amount),
      category,
      description,
      date: new Date().toISOString()
    };
    
    const newBudgetData = { ...budgetData, expenses: [...budgetData.expenses, newExpense] };
    setBudgetData(newBudgetData);
    await saveBudget(user.id, currentMonth, newBudgetData);
    
    setIsExpenseModalVisible(false);
    setAmount('');
    setCategory('Other');
    setDescription('');
  };

  const handleDeleteExpense = (id) => {
    setDeleteExpenseId(id);
  };

  const confirmDeleteExpense = async () => {
    if (!deleteExpenseId) return;
    const newBudgetData = { ...budgetData, expenses: budgetData.expenses.filter(e => e.id !== deleteExpenseId) };
    setBudgetData(newBudgetData);
    await saveBudget(user?.user_id || user?.id, currentMonth, newBudgetData);
    setDeleteExpenseId(null);
  };


  const totalSpent = budgetData.expenses ? budgetData.expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0) : 0;
  const remaining = (budgetData.budget || 0) - totalSpent;
  const spentPercent = budgetData.budget > 0 ? (totalSpent / budgetData.budget) * 100 : 0;
  
  let progressBarColor = C.success;
  if (spentPercent > 90) progressBarColor = C.error;
  else if (spentPercent > 75) progressBarColor = C.gold;

  const categoryBreakdown = {};
  if (budgetData.expenses) {
    budgetData.expenses.forEach(item => {
      categoryBreakdown[item.category] = (categoryBreakdown[item.category] || 0) + (Number(item.amount) || 0);
    });
  }

  const handlePrevMonth = () => {
    if (!currentMonth) return;
    const [y, m] = currentMonth.split('-');
    let date = new Date(parseInt(y), parseInt(m) - 1 - 1, 1);
    setCurrentMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  };

  const handleNextMonth = () => {
    if (!currentMonth) return;
    const [y, m] = currentMonth.split('-');
    let date = new Date(parseInt(y), parseInt(m) - 1 + 1, 1);
    setCurrentMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  };

  const renderMonthNav = () => {
    if (!currentMonth) return null;
    const [y, m] = currentMonth.split('-');
    const date = new Date(parseInt(y), parseInt(m) - 1, 1);
    const formatted = date.toLocaleString('default', { month: 'long', year: 'numeric' });
    
    return (
      <View style={styles.monthNav}>
        <Text style={styles.monthTitle}>{formatted}</Text>
      </View>
    );
  };

    return (
    <SafeAreaView style={styles.container}>
      <ParticleBackground />
      

      {renderMonthNav()}

      {budgetData.budget === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No budget set for this month.</Text>
          <TouchableOpacity style={styles.addBtn} onPress={() => setIsBudgetModalVisible(true)}>
            <Text style={styles.addBtnText}>Set Budget</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView style={styles.content}>
          <View style={styles.summaryContainer}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Budget</Text>
              <Text style={styles.summaryValue}>{formatCurrency(budgetData.budget)}</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Spent</Text>
              <Text style={[styles.summaryValue, {color: C.error}]}>{formatCurrency(totalSpent)}</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Remaining</Text>
              <Text style={[styles.summaryValue, {color: remaining >= 0 ? C.success : C.error}]}>{formatCurrency(remaining)}</Text>
            </View>
          </View>

          <View style={styles.progressContainer}>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${Math.min(spentPercent, 100)}%`, backgroundColor: progressBarColor }]} />
            </View>
            <Text style={styles.progressText}>{(Number(spentPercent) || 0).toFixed(1)}% Used</Text>
          </View>

          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Expenses</Text>
            <TouchableOpacity onPress={() => setIsExpenseModalVisible(true)} activeOpacity={0.85}>
              <View style={{flexDirection: 'row', alignItems: 'center', backgroundColor: '#111216', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20}}><Plus size={16} color="#FFFFFF" /><Text style={{color: '#FFFFFF', fontWeight: '700', marginLeft: 4}}>Add</Text></View>
            </TouchableOpacity>
          </View>

          {Object.keys(categoryBreakdown).length > 0 && (
            <View style={styles.breakdownContainer}>
              <Text style={styles.breakdownTitle}>By Category:</Text>
              <View style={styles.breakdownTags}>
                {Object.entries(categoryBreakdown).map(([cat, amt]) => (
                  <View key={cat} style={styles.breakdownTag}>
                    <Text style={styles.breakdownCat}>{cat}</Text>
                    <Text style={styles.breakdownAmt}>{formatCurrency(amt)}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {budgetData.expenses.length === 0 ? (
            <View style={{alignItems: 'center', marginVertical: 32}}>
              <Text style={{color: C.textMuted, fontSize: 14}}>No expenses recorded yet.</Text>
            </View>
          ) : budgetData.expenses.map(item => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardMain}>
                <Text style={styles.cardDesc}>{item.description}</Text>
                <Text style={styles.cardCat}>{item.category}</Text>
              </View>
              <View style={styles.cardRight}>
                <Text style={styles.cardAmt}>{formatCurrency(item.amount)}</Text>
                <TouchableOpacity onPress={() => handleDeleteExpense(item.id)} style={styles.deleteBtn}>
                  <Trash2 size={16} color="#DC2626" />
                </TouchableOpacity>
              </View>
            </View>
          ))}
          <View style={{height: 100}} />
        </ScrollView>
      )}

      {/* Set Budget Modal */}
      <Modal visible={isBudgetModalVisible} animationType="slide" transparent={true} statusBarTranslucent onRequestClose={() => setIsBudgetModalVisible(false)}>
        <View style={[styles.modalOverlay, { paddingBottom: keyboardHeight }]}>
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.modalTitle}>Set Monthly Budget</Text>
              <TextInput
                style={styles.input}
                placeholder="Amount (e.g. 15000)"
                placeholderTextColor="#8E8E93"
                keyboardType="numeric"
                value={budgetAmount}
                onChangeText={setBudgetAmount}
              />
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setIsBudgetModalVisible(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSaveBudget}>
                  <Text style={styles.saveBtnText}>Save</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add Expense Modal */}
      <Modal visible={isExpenseModalVisible} animationType="slide" transparent={true} statusBarTranslucent onRequestClose={() => setIsExpenseModalVisible(false)}>
        <View style={[styles.modalOverlay, { paddingBottom: keyboardHeight }]}>
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.modalTitle}>Add Expense</Text>
              <TextInput
                style={styles.input}
                placeholder="Amount"
                placeholderTextColor="#8E8E93"
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
              />
              <TextInput
                style={styles.input}
                placeholder="Description"
                placeholderTextColor="#8E8E93"
                value={description}
                onChangeText={setDescription}
              />
              <Text style={styles.label}>Category</Text>
              <View style={styles.catWrap}>
                {categories.map(cat => (
                  <TouchableOpacity 
                    key={cat} 
                    style={[styles.catBtn, category === cat && styles.catBtnActive]}
                    onPress={() => setCategory(cat)}
                  >
                    <Text style={[styles.catBtnText, category === cat && styles.catBtnTextActive]}>{cat}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setIsExpenseModalVisible(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleAddExpense}>
                  <Text style={styles.saveBtnText}>Save</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
      
      <SecurityFooter />
    
      <Modal visible={!!deleteExpenseId} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setDeleteExpenseId(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#FFFFFF', width: '100%', maxWidth: 340, borderRadius: 20, padding: 24, borderWidth: 1, borderColor: '#E5E7EB' }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#111216', marginBottom: 10 }}>Delete Expense</Text>
            <Text style={{ fontSize: 14, color: '#6B7280', marginBottom: 20, lineHeight: 20 }}>Are you sure you want to delete this expense?</Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity style={{ flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center' }} onPress={() => setDeleteExpenseId(null)}>
                <Text style={{ color: '#111216', fontWeight: '700' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={{ flex: 1, backgroundColor: '#DC2626', padding: 14, borderRadius: 12, alignItems: 'center' }} onPress={confirmDeleteExpense}>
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
  monthNav: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  monthTitle: { color: '#111216', fontSize: 18, fontWeight: '800' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  emptyText: { color: '#6B7280', fontSize: 16, marginBottom: 20 },
  addBtn: { backgroundColor: '#111216', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  addBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  content: { flex: 1, padding: 16 },
  summaryContainer: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  summaryCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', padding: 12, marginHorizontal: 4, alignItems: 'center' },
  summaryLabel: { color: '#6B7280', fontSize: 12, marginBottom: 4, fontWeight: '600' },
  summaryValue: { color: '#111216', fontSize: 16, fontWeight: '800' },
  progressContainer: { marginBottom: 24 },
  progressBarBg: { height: 10, backgroundColor: '#E5E7EB', borderRadius: 5, overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 5 },
  progressText: { color: '#6B7280', fontSize: 12, marginTop: 8, textAlign: 'right', fontWeight: '600' },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sectionTitle: { color: '#111216', fontSize: 18, fontWeight: '800' },
  breakdownContainer: { marginBottom: 20, backgroundColor: '#FFFFFF', padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB' },
  breakdownTitle: { color: '#6B7280', fontSize: 13, fontWeight: '700', marginBottom: 8 },
  breakdownTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  breakdownTag: { flexDirection: 'row', backgroundColor: '#F5F5F7', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  breakdownCat: { color: '#4B5563', fontSize: 12, marginRight: 6, fontWeight: '500' },
  breakdownAmt: { color: '#111216', fontSize: 12, fontWeight: '700' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardMain: { flex: 1 },
  cardDesc: { color: '#111216', fontSize: 16, fontWeight: '600', marginBottom: 4 },
  cardCat: { color: '#6B7280', fontSize: 12 },
  cardRight: { flexDirection: 'row', alignItems: 'center' },
  cardAmt: { color: '#111216', fontSize: 16, fontWeight: '800', marginRight: 12 },
  deleteBtn: { padding: 6, backgroundColor: '#FEE2E2', borderRadius: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 32, maxHeight: '90%' },
  modalTitle: { color: '#111216', fontSize: 20, fontWeight: '800', marginBottom: 16 },
  input: { backgroundColor: '#F5F5F7', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, color: '#111216', padding: 14, marginBottom: 14, fontSize: 15, outlineStyle: 'none' },
  label: { color: '#6B7280', fontSize: 12, fontWeight: '700', marginBottom: 8 },
  catWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  catBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F5F5F7' },
  catBtnActive: { backgroundColor: '#111216', borderColor: '#111216' },
  catBtnText: { color: '#6B7280', fontSize: 12, fontWeight: '600' },
  catBtnTextActive: { color: '#FFFFFF', fontWeight: '700' },
  modalActions: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 10 },
  cancelBtn: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#F2F2F7', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center' },
  cancelBtnText: { color: '#111216', fontWeight: '700', fontSize: 15 },
  saveBtn: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#111216', alignItems: 'center' },
  saveBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
});



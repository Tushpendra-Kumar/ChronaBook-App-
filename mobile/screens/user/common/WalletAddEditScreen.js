import React, { useContext, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, TextInput, KeyboardAvoidingView, Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Save } from 'lucide-react-native';
import { AuthContext } from '../../../context/AuthContext';
import { saveWalletRecord, updateWalletRecord } from '../../../services/personalDataService';
import { useThemedStyles } from '../../../utils/useThemedStyles';


const InputField = ({ label, keyName, keyboardType = 'default', placeholder = '', formData, handleChange }) => {
  const s = useThemedStyles(baseStyles);
  return (
  <View style={s.inputGroup}>
    <Text style={s.label}>{label}</Text>
    <TextInput
      style={s.input}
      value={formData[keyName] !== undefined ? String(formData[keyName]) : ''}
      onChangeText={(val) => handleChange(keyName, val)}
      keyboardType={keyboardType}
      placeholder={placeholder}
      placeholderTextColor="#9CA3AF"
    />
  </View>
  );
};

export default function WalletAddEditScreen({ route, navigation }) {
  const s = useThemedStyles(baseStyles);
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0);
  const { category, title, record } = route.params;
  const { user } = useContext(AuthContext);
  const isEditing = !!record;

  const [formData, setFormData] = useState(record || { date: new Date().toISOString() });
  const [error, setError] = useState('');

  const handleChange = (key, value) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    setError('');
  };

  const handleSave = async () => {
    try {
      // Validations
      if (category === 'cash') {
        if (!formData.amount || isNaN(formData.amount)) return setError('Valid Amount is required');
        if (!formData.title) return setError('Title is required');
      } else if (category === 'banks') {
        if (!formData.bank_name) return setError('Bank Name is required');
        if (!formData.balance || isNaN(formData.balance)) return setError('Valid Balance is required');
      } else if (category === 'cards') {
        if (!formData.provider) return setError('Provider is required');
      } else if (category === 'investments') {
        if (!formData.name) return setError('Investment Name is required');
        if (!formData.amount || isNaN(formData.amount)) return setError('Valid Invested Amount is required');
        if (!formData.current_value || isNaN(formData.current_value)) return setError('Valid Current Value is required');
      } else if (category === 'money_given' || category === 'money_owed') {
        if (!formData.person) return setError('Person Name is required');
        if (!formData.amount || isNaN(formData.amount)) return setError('Valid Amount is required');
      } else if (category === 'loans') {
        if (!formData.name) return setError('Loan Name is required');
        if (!formData.total_amount || isNaN(formData.total_amount)) return setError('Valid Total Amount is required');
        if (!formData.remaining_amount || isNaN(formData.remaining_amount)) return setError('Valid Remaining Amount is required');
      } else if (category === 'financial_notes') {
        if (!formData.title) return setError('Title is required');
      }

      if (isEditing) {
        await updateWalletRecord(user.user_id, category, record.id, formData);
      } else {
        await saveWalletRecord(user.user_id, category, formData);
      }
      navigation.goBack();
    } catch (e) {
      setError('Failed to save record.');
    }
  };

  

  const renderForm = () => {
    switch (category) {
      case 'cash':
        return (
          <>
            <InputField label="Amount (₹)" keyName="amount" keyboardType="numeric"  formData={formData} handleChange={handleChange} />
            <InputField label="Title / Name" keyName="title"  formData={formData} handleChange={handleChange} />
            <InputField label="Account Type (e.g., Safe, Drawer)" keyName="account_type"  formData={formData} handleChange={handleChange} />
            <InputField label="Note" keyName="note"  formData={formData} handleChange={handleChange} />
          </>
        );
      case 'banks':
        return (
          <>
            <InputField label="Bank Name" keyName="bank_name"  formData={formData} handleChange={handleChange} />
            <InputField label="Nickname" keyName="nickname"  formData={formData} handleChange={handleChange} />
            <InputField label="Account Type (Saving, Current)" keyName="account_type"  formData={formData} handleChange={handleChange} />
            <InputField label="Last 4 Digits (Optional)" keyName="last_4" keyboardType="numeric"  formData={formData} handleChange={handleChange} />
            <InputField label="Current Balance (₹)" keyName="balance" keyboardType="numeric"  formData={formData} handleChange={handleChange} />
            <InputField label="Note" keyName="note"  formData={formData} handleChange={handleChange} />
          </>
        );
      case 'cards':
        return (
          <>
            <InputField label="Provider / Bank" keyName="provider"  formData={formData} handleChange={handleChange} />
            <InputField label="Card Nickname" keyName="nickname"  formData={formData} handleChange={handleChange} />
            <InputField label="Card Type (Credit, Debit)" keyName="card_type"  formData={formData} handleChange={handleChange} />
            <InputField label="Last 4 Digits" keyName="last_4" keyboardType="numeric"  formData={formData} handleChange={handleChange} />
            <InputField label="Limit / Balance (₹)" keyName="limit" keyboardType="numeric"  formData={formData} handleChange={handleChange} />
            <InputField label="Note" keyName="note"  formData={formData} handleChange={handleChange} />
          </>
        );
      case 'investments':
        return (
          <>
            <InputField label="Investment Name" keyName="name"  formData={formData} handleChange={handleChange} />
            <InputField label="Institution" keyName="institution"  formData={formData} handleChange={handleChange} />
            <InputField label="Invested Amount (₹)" keyName="amount" keyboardType="numeric"  formData={formData} handleChange={handleChange} />
            <InputField label="Current Estimated Value (₹)" keyName="current_value" keyboardType="numeric"  formData={formData} handleChange={handleChange} />
            <InputField label="Note" keyName="note"  formData={formData} handleChange={handleChange} />
          </>
        );
      case 'money_given':
      case 'money_owed':
        return (
          <>
            <InputField label="Person Name" keyName="person"  formData={formData} handleChange={handleChange} />
            <InputField label="Amount (₹)" keyName="amount" keyboardType="numeric"  formData={formData} handleChange={handleChange} />
            <InputField label="Purpose" keyName="purpose"  formData={formData} handleChange={handleChange} />
            <InputField label="Status (Pending / Received)" keyName="status" placeholder="e.g. Pending"  formData={formData} handleChange={handleChange} />
            <InputField label="Note" keyName="note"  formData={formData} handleChange={handleChange} />
          </>
        );
      case 'loans':
        return (
          <>
            <InputField label="Loan / Debt Name" keyName="name"  formData={formData} handleChange={handleChange} />
            <InputField label="Lender / Borrower" keyName="lender"  formData={formData} handleChange={handleChange} />
            <InputField label="Total Amount (₹)" keyName="total_amount" keyboardType="numeric"  formData={formData} handleChange={handleChange} />
            <InputField label="Remaining Amount (₹)" keyName="remaining_amount" keyboardType="numeric"  formData={formData} handleChange={handleChange} />
            <InputField label="Monthly Payment (₹) Optional" keyName="monthly_payment" keyboardType="numeric"  formData={formData} handleChange={handleChange} />
            <InputField label="Due Date" keyName="due_date" placeholder="DD-MM-YYYY"  formData={formData} handleChange={handleChange} />
            <InputField label="Note" keyName="note"  formData={formData} handleChange={handleChange} />
          </>
        );
      case 'financial_notes':
        return (
          <>
            <InputField label="Title" keyName="title"  formData={formData} handleChange={handleChange} />
            <View style={s.inputGroup}>
              <Text style={s.label}>Note Content</Text>
              <TextInput
                style={[s.input, { height: 120, textAlignVertical: 'top' }]}
                value={formData.content || ''}
                onChangeText={(val) => handleChange('content', val)}
                multiline
                placeholder="Write your financial note..."
                placeholderTextColor="#9CA3AF"
              />
            </View>
          </>
        );
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <View style={[s.header, { paddingTop: topInset + 10 }]}>
        <View style={{ width: 28 }} />
        <Text style={s.headerTitle}>{isEditing ? 'Edit' : 'Add'} {title}</Text>
        <View style={{ width: 28 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {error ? (
          <View style={s.errorBox}>
            <Text style={s.error}>{error}</Text>
          </View>
        ) : null}
        
        <View style={s.formContainer}>
          {renderForm()}
        </View>

        <TouchableOpacity style={s.saveBtn} onPress={handleSave} activeOpacity={0.85}>
          <Save color="#FFFFFF" size={19} />
          <Text style={s.saveBtnText}>{isEditing ? 'Update Record' : 'Save Record'}</Text>
        </TouchableOpacity>
      </ScrollView>
      </KeyboardAvoidingView>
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
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#111216', letterSpacing: 0.1 },
  backBtn: { padding: 4 },
  
  scroll: { padding: 16, paddingBottom: 44 },
  
  errorBox: {
    backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA',
    borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, marginBottom: 14
  },
  error: { color: '#DC2626', textAlign: 'center', fontWeight: '600', fontSize: 13.5 },
  
  formContainer: {
    backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18,
    borderWidth: 1, borderColor: '#E5E7EB',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1
  },
  
  inputGroup: { marginBottom: 15 },
  label: { fontSize: 11.5, color: '#6B7280', marginBottom: 6, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    backgroundColor: '#F5F5F7',
    borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
    color: '#111216', fontSize: 15,
    ...Platform.select({ web: { outlineStyle: 'none' } })
  },
  
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#111216', paddingVertical: 15, borderRadius: 13, marginTop: 20, gap: 8
  },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15.5 }
});

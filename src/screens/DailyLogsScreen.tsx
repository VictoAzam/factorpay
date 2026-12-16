import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, TextInput, Switch, TouchableOpacity, FlatList, StyleSheet, Alert,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Plus, Trash2, Pencil, X } from 'lucide-react-native';
import FactorpayOverlay from '../../modules/factorpay-overlay/src';
import { useDeliveryStore } from '../store/useDeliveryStore';
import {
  calculateCostPerKm, calculateDailyRow, formatBRL, resolveCurrentPrices,
} from '../domain/calculations';
import { colors, radius, spacing } from '../theme/tokens';
import { getLocalDateString, isValidDateString } from '../domain/date';
import { ExpenseCategory } from '../types/models';

const getLocalTimeString = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

export function DailyLogsScreen() {
  const { entries, priceHistory, settings, maintenanceItems, expenses, addEntry, updateEntry, deleteEntry, addExpense, addSavedRoute } = useDeliveryStore();

  const [grossText, setGrossText] = useState('');
  const [kmText, setKmText] = useState('');
  const [dateText, setDateText] = useState(getLocalDateString());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [meiPaid, setMeiPaid] = useState(false);
  const [startTime, setStartTime] = useState(getLocalTimeString());
  const [endTime, setEndTime] = useState(getLocalTimeString());
  const [expenseCategory, setExpenseCategory] = useState<ExpenseCategory>('Outros');
  const [expenseDescription, setExpenseDescription] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');

  const kmCosts = useMemo(() => {
    const prices = resolveCurrentPrices(priceHistory, settings);
    return calculateCostPerKm(prices, settings, maintenanceItems);
  }, [priceHistory, settings, maintenanceItems]);

  useEffect(() => {
    const grossToday = entries
      .filter((entry) => entry.date === getLocalDateString())
      .reduce((sum, entry) => sum + entry.grossValue, 0);
    FactorpayOverlay?.syncDailyProgress(grossToday, settings.dailyGoal);
  }, [entries, settings.dailyGoal]);

  const grossVal = parseFloat(grossText.replace(',', '.')) || 0;
  const kmVal = parseFloat(kmText.replace(',', '.')) || 0;

  // Preview em tempo real do split antes de salvar
  const preview = useMemo(
    () =>
      calculateDailyRow(
        { id: 'preview', date: dateText, grossValue: grossVal, kmDriven: kmVal, meiPaid },
        settings,
        kmCosts.cheapestFuelCostKm
      ),
    [grossVal, kmVal, meiPaid, dateText, settings, kmCosts.cheapestFuelCostKm]
  );

  const resetForm = () => {
    setGrossText('');
    setKmText('');
    setDateText(getLocalDateString());
    setMeiPaid(false);
    setStartTime(getLocalTimeString());
    setEndTime(getLocalTimeString());
    setEditingId(null);
  };

  const handleStartEdit = (entry: (typeof entries)[number]) => {
    setEditingId(entry.id);
    setGrossText(String(entry.grossValue).replace('.', ','));
    setKmText(String(entry.kmDriven).replace('.', ','));
    setDateText(entry.date);
    setMeiPaid(entry.meiPaid);
  };

  const handleSave = () => {
    if (grossVal <= 0 || kmVal <= 0) {
      Alert.alert('Campos obrigatórios', 'Informe o valor bruto ganho e os KM rodados.');
      return;
    }
    if (!isValidDateString(dateText)) {
      Alert.alert('Data inválida', 'Use uma data válida no formato YYYY-MM-DD.');
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const entry = {
      date: dateText,
      grossValue: grossVal,
      kmDriven: kmVal,
      meiPaid,
    };

    if (editingId) {
      updateEntry(editingId, entry);
    } else {
      addEntry(entry);
      addSavedRoute({ date: dateText, startTime, endTime, grossValue: grossVal, kmDriven: kmVal });
    }

    resetForm();
  };

  const handleAddExpense = () => {
    const amount = Number(expenseAmount.replace(',', '.'));
    if (!expenseDescription.trim() || amount <= 0 || !Number.isFinite(amount)) {
      Alert.alert('Despesa inválida', 'Informe uma descrição e um valor maior que zero.');
      return;
    }
    addExpense({ date: getLocalDateString(), category: expenseCategory, description: expenseDescription.trim(), amount });
    setExpenseDescription('');
    setExpenseAmount('');
  };

  return (
    <FlatList
      style={styles.container}
      data={entries}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.historyContent}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={(
        <>
      {/* Formulário Rápido */}
      <View style={styles.formCard}>
        <Text style={styles.formTitle}>{editingId ? 'Editar lançamento' : 'Fechar Dia de Entregas'}</Text>

        <View style={styles.dateInputBox}>
          <Text style={styles.label}>Data (YYYY-MM-DD)</Text>
          <TextInput
            style={styles.input}
            keyboardType="numbers-and-punctuation"
            placeholder={getLocalDateString()}
            placeholderTextColor={colors.textMuted}
            value={dateText}
            onChangeText={setDateText}
          />
        </View>

        <View style={styles.inputRow}>
          <View style={styles.inputBox}>
            <Text style={styles.label}>Valor Bruto (R$)</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              placeholder="Ex: 120,00"
              placeholderTextColor={colors.textMuted}
              value={grossText}
              onChangeText={setGrossText}
            />
          </View>
          <View style={styles.inputBox}>
            <Text style={styles.label}>KM Rodados</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              placeholder="Ex: 65"
              placeholderTextColor={colors.textMuted}
              value={kmText}
              onChangeText={setKmText}
            />
          </View>
        </View>

        {!editingId && (
          <View style={styles.inputRow}>
            <View style={styles.inputBox}>
              <Text style={styles.label}>Início do turno</Text>
              <TextInput style={styles.input} value={startTime} onChangeText={setStartTime} placeholder="08:00" />
            </View>
            <View style={styles.inputBox}>
              <Text style={styles.label}>Fim do turno</Text>
              <TextInput style={styles.input} value={endTime} onChangeText={setEndTime} placeholder="17:00" />
            </View>
          </View>
        )}

        <View style={styles.switchRow}>
          <View>
            <Text style={styles.switchLabel}>DAS MEI já está pago este mês?</Text>
            <Text style={styles.switchHint}>
              {meiPaid ? 'Lucro livre sobe para 82%' : 'Separando 19% p/ DAS (lucro livre 63%)'}
            </Text>
          </View>
          <Switch
            value={meiPaid}
            onValueChange={setMeiPaid}
            trackColor={{ false: colors.surfaceAlt, true: colors.success }}
            thumbColor="#fff"
          />
        </View>

        {grossVal > 0 && (
          <View style={styles.previewBox}>
            <Text style={styles.previewText}>
              Guardar: <Text style={styles.bold}>{formatBRL(preview.totalReserve)}</Text> (Gas {formatBRL(preview.sepGas)} • Manut {formatBRL(preview.sepManut)} • DAS {formatBRL(preview.sepDas)})
            </Text>
            <Text style={[styles.previewText, { color: colors.success, fontWeight: '800', marginTop: 4 }]}>
              Lucro Livre do Dia: {formatBRL(preview.netProfit)}
            </Text>
          </View>
        )}

        <View style={styles.saveActions}>
          {editingId && (
            <TouchableOpacity style={styles.cancelBtn} onPress={resetForm}>
              <X size={18} color={colors.textSecondary} />
              <Text style={styles.cancelBtnText}>Cancelar</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
            {editingId ? <Pencil size={18} color="#fff" /> : <Plus size={18} color="#fff" />}
            <Text style={styles.saveBtnText}>{editingId ? 'Salvar alterações' : 'Lançar Dia'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.expenseCard}>
        <Text style={styles.formTitle}>Despesa rápida do turno</Text>
        <View style={styles.categoryRow}>
          {(['Manutenção', 'Alimentação', 'Equipamento', 'Outros'] as ExpenseCategory[]).map((category) => (
            <TouchableOpacity key={category} style={[styles.categoryButton, expenseCategory === category && styles.categoryButtonActive]} onPress={() => setExpenseCategory(category)}>
              <Text style={[styles.categoryText, expenseCategory === category && styles.categoryTextActive]}>{category}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.inputRow}>
          <TextInput style={[styles.input, styles.expenseDescription]} placeholder="Descrição" placeholderTextColor={colors.textMuted} value={expenseDescription} onChangeText={setExpenseDescription} />
          <TextInput style={styles.expenseAmount} keyboardType="decimal-pad" placeholder="R$" placeholderTextColor={colors.textMuted} value={expenseAmount} onChangeText={setExpenseAmount} />
          <TouchableOpacity style={styles.expenseAddButton} onPress={handleAddExpense} accessibilityLabel="Adicionar despesa">
            <Plus size={18} color="#fff" />
          </TouchableOpacity>
        </View>
        {expenses.filter((expense) => expense.date === getLocalDateString()).slice(0, 3).map((expense) => (
          <Text key={expense.id} style={styles.expenseHint}>{expense.category} • {expense.description}: {formatBRL(expense.amount)}</Text>
        ))}
      </View>
        </>
      )}
      renderItem={({ item }) => {
        const calc = calculateDailyRow(item, settings, kmCosts.cheapestFuelCostKm);
        return (
          <View style={styles.entryCard}>
            <View style={styles.entryTop}>
              <Text style={styles.entryDate}>
                {item.date.split('-').reverse().join('/')} • {item.kmDriven} km
              </Text>
              <TouchableOpacity onPress={() => handleStartEdit(item)}>
                <Pencil size={16} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => deleteEntry(item.id)}>
                <Trash2 size={16} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={styles.entryBottom}>
              <View>
                <Text style={styles.muted}>Bruto: {formatBRL(calc.grossValue)}</Text>
                <Text style={styles.muted}>Guardar: {formatBRL(calc.totalReserve)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.profitValue}>{formatBRL(calc.netProfit)}</Text>
                <Text style={styles.muted}>Lucro Livre</Text>
              </View>
            </View>
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  formCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    marginBottom: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  formTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  expenseCard: { marginHorizontal: spacing.md, marginBottom: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border, gap: 10 },
  categoryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  categoryButton: { backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, paddingHorizontal: 9, paddingVertical: 7 },
  categoryButtonActive: { backgroundColor: colors.primary },
  categoryText: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' },
  categoryTextActive: { color: '#fff' },
  expenseDescription: { flex: 1, minWidth: 0 },
  expenseAmount: { width: 70, backgroundColor: colors.bg, color: colors.textPrimary, borderWidth: 1, borderColor: colors.primary, borderRadius: radius.sm, paddingHorizontal: 8, height: 48 },
  expenseAddButton: { width: 48, height: 48, backgroundColor: colors.primary, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  expenseHint: { color: colors.textSecondary, fontSize: 11 },
  dateInputBox: { width: '100%', gap: 6, marginBottom: 4 },
  inputRow: { flexDirection: 'row', gap: spacing.sm, marginTop: 4 },
  inputBox: { flex: 1, minWidth: 0, gap: 4 },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: colors.bg,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    height: 48,
    fontSize: 16,
    fontWeight: '700',
  },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  switchLabel: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  switchHint: { color: colors.textSecondary, fontSize: 12 },
  previewBox: {
    backgroundColor: colors.surfaceAlt,
    padding: 10,
    borderRadius: radius.sm,
  },
  previewText: { color: colors.textSecondary, fontSize: 12 },
  bold: { color: colors.textPrimary, fontWeight: '700' },
  saveBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    height: 50,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  cancelBtn: {
    backgroundColor: colors.surface,
    height: 40,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelBtnText: { color: colors.textSecondary, fontWeight: '600', fontSize: 14 },
  entryCard: {
    marginHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  entryTop: { flexDirection: 'row', justifyContent: 'space-between' },
  entryDate: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  entryBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  muted: { color: colors.textSecondary, fontSize: 12 },
  profitValue: { color: colors.success, fontSize: 18, fontWeight: '800' },
  saveActions: { flexDirection: 'row', gap: 8 },
  historyContent: {
    paddingTop: 0,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
});
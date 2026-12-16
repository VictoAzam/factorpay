import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useDeliveryStore } from '../store/useDeliveryStore';
import {
  calculateCostPerKm, evaluateRide, formatBRL, resolveCurrentPrices,
} from '../domain/calculations';
import { FuelType } from '../types/models';
import { colors, radius, spacing } from '../theme/tokens';

const POCKET_VALUES = [6, 8, 10, 12, 14, 16, 18, 20, 25, 30];
const POCKET_KMS = [3, 4, 5, 6, 8, 10, 12, 15];

export function CalculatorScreen() {
  const { priceHistory, settings, maintenanceItems } = useDeliveryStore();
  const [valueStr, setValueStr] = useState('12');
  const [kmGoStr, setKmGoStr] = useState('5');
  const [kmBackStr, setKmBackStr] = useState('2');
  const [minutesStr, setMinutesStr] = useState('');
  const [fuel, setFuel] = useState<FuelType>('Gasolina');

  const prices = useMemo(() => resolveCurrentPrices(priceHistory, settings), [priceHistory, settings]);
  const kmCosts = useMemo(() => calculateCostPerKm(prices, settings, maintenanceItems), [prices, settings, maintenanceItems]);

  const result = useMemo(
    () =>
      evaluateRide(
        parseFloat(valueStr.replace(',', '.')) || 0,
        parseFloat(kmGoStr.replace(',', '.')) || 0,
        parseFloat(kmBackStr.replace(',', '.')) || 0,
        fuel,
        parseFloat(minutesStr) || null,
        prices,
        settings,
        maintenanceItems
      ),
    [valueStr, kmGoStr, kmBackStr, fuel, minutesStr, prices, settings, maintenanceItems]
  );

  const verdictStyle =
    result.verdict === 'good'
      ? { bg: colors.successBg, border: colors.success, text: colors.success }
      : result.verdict === 'average'
      ? { bg: colors.warningBg, border: colors.warning, text: colors.warning }
      : result.verdict === 'loss'
      ? { bg: colors.dangerBg, border: colors.danger, text: colors.danger }
      : { bg: colors.surface, border: colors.border, text: colors.textSecondary };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Veredito Instantâneo no Topo */}
      <View style={[styles.verdictCard, { backgroundColor: verdictStyle.bg, borderColor: verdictStyle.border }]}>
        <Text style={[styles.verdictTitle, { color: verdictStyle.text }]}>{result.verdictLabel}</Text>
        <Text style={styles.verdictBig}>{formatBRL(result.payPerKm)} / km</Text>
        <Text style={styles.verdictSub}>
          Lucro líquido: {formatBRL(result.profit)} • Mínimo p/ aceitar: {formatBRL(result.minRecommendedValue)}
        </Text>
        {result.hourlyRate && (
          <Text style={styles.verdictSub}>Ganho estimado: {formatBRL(result.hourlyRate)} / hora</Text>
        )}
      </View>

      {/* Inputs Rápidos */}
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.label}>Valor da Corrida (R$)</Text>
            <TextInput style={styles.input} keyboardType="decimal-pad" value={valueStr} onChangeText={setValueStr} />
          </View>
          <View style={styles.col}>
            <Text style={styles.label}>Tempo (min - opc.)</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              placeholder="Ex: 20"
              placeholderTextColor={colors.textMuted}
              value={minutesStr}
              onChangeText={setMinutesStr}
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.label}>KM Ida</Text>
            <TextInput style={styles.input} keyboardType="decimal-pad" value={kmGoStr} onChangeText={setKmGoStr} />
          </View>
          <View style={styles.col}>
            <Text style={styles.label}>KM Volta (vazio)</Text>
            <TextInput style={styles.input} keyboardType="decimal-pad" value={kmBackStr} onChangeText={setKmBackStr} />
          </View>
        </View>

        <View style={styles.toggleRow}>
          {(['Gasolina', 'Álcool'] as FuelType[]).map((item) => (
            <TouchableOpacity
              key={item}
              style={[styles.toggleBtn, fuel === item && styles.toggleActive]}
              onPress={() => setFuel(item)}
            >
              <Text style={[styles.toggleText, fuel === item && { color: '#fff' }]}>{item}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.breakdownRow}>
          <Text style={styles.muted}>Combustível: {formatBRL(result.fuelCost)}</Text>
          <Text style={styles.muted}>Manutenção: {formatBRL(result.manutCost)}</Text>
          <Text style={styles.muted}>Total: {result.totalKm.toFixed(1)} km</Text>
        </View>
      </View>

      {/* Tabela de Bolso (Seção 4 da Planilha) */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Tabela de Bolso (R$/km • Meta ≥ {formatBRL(settings.metaKm)})</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View>
            <View style={styles.tableRow}>
              <Text style={[styles.cell, styles.headerCell]}>R$ \ km</Text>
              {POCKET_KMS.map((km) => (
                <Text key={km} style={[styles.cell, styles.headerCell]}>{km}km</Text>
              ))}
            </View>
            {POCKET_VALUES.map((val) => (
              <View key={val} style={styles.tableRow}>
                <Text style={[styles.cell, styles.headerCell]}>R${val}</Text>
                {POCKET_KMS.map((km) => {
                  const ratio = val / km;
                  const bg =
                    ratio >= settings.metaKm
                      ? colors.successBg
                      : ratio >= kmCosts.cheapestFuelCostKm
                      ? colors.warningBg
                      : colors.dangerBg;
                  const fg =
                    ratio >= settings.metaKm
                      ? colors.success
                      : ratio >= kmCosts.cheapestFuelCostKm
                      ? colors.warning
                      : colors.danger;
                  return (
                    <Text key={km} style={[styles.cell, { backgroundColor: bg, color: fg }]}>
                      {ratio.toFixed(2)}
                    </Text>
                  );
                })}
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: 40 },
  verdictCard: { borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1.5, alignItems: 'center', gap: 4 },
  verdictTitle: { fontSize: 15, fontWeight: '800', letterSpacing: 0.5 },
  verdictBig: { color: colors.textPrimary, fontSize: 34, fontWeight: '900' },
  verdictSub: { color: colors.textPrimary, fontSize: 13, opacity: 0.9 },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border, gap: 12 },
  row: { flexDirection: 'row', gap: spacing.sm },
  col: { flex: 1, gap: 4 },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: colors.bg, color: colors.textPrimary, borderWidth: 1, borderColor: colors.primary,
    borderRadius: radius.sm, paddingHorizontal: 12, height: 48, fontSize: 17, fontWeight: '700',
  },
  toggleRow: { flexDirection: 'row', gap: spacing.sm },
  toggleBtn: { flex: 1, height: 44, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  toggleActive: { backgroundColor: colors.primary },
  toggleText: { color: colors.textSecondary, fontWeight: '700' },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 },
  muted: { color: colors.textSecondary, fontSize: 12 },
  sectionTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  tableRow: { flexDirection: 'row', gap: 3, marginBottom: 3 },
  cell: { width: 52, textAlign: 'center', paddingVertical: 6, borderRadius: 6, fontSize: 11, fontWeight: '700' },
  headerCell: { backgroundColor: colors.surfaceAlt, color: colors.textPrimary },
});
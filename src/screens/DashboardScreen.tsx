import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Fuel, Wrench, Landmark, TrendingUp, CheckCircle2, AlertTriangle } from 'lucide-react-native';
import { useDeliveryStore } from '../store/useDeliveryStore';
import { calculateDashboardSummary, calculateRouteProfitability, DashboardPeriod, formatBRL } from '../domain/calculations';
import { colors, radius, spacing } from '../theme/tokens';

export function DashboardScreen() {
  const { entries, priceHistory, settings, maintenanceItems, expenses, savedRoutes, registerOilChange } = useDeliveryStore();
  const [period, setPeriod] = useState<DashboardPeriod>('all');

  const summary = useMemo(
    () => calculateDashboardSummary(entries, priceHistory, settings, maintenanceItems, expenses, period),
    [entries, priceHistory, settings, maintenanceItems, expenses, period]
  );
  const routeProfitability = useMemo(() => calculateRouteProfitability(savedRoutes), [savedRoutes]);

  const handleOilChange = () => {
    Alert.alert(
      'Registrar Troca de Óleo',
      `Atualizar KM da última troca para ${summary.oil.estimatedOdometer.toFixed(0)} km e zerar o contador?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            registerOilChange(summary.oil.estimatedOdometer);
          },
        },
      ]
    );
  };

  const oilBadgeColor =
    summary.oil.status === 'ok'
      ? colors.success
      : summary.oil.status === 'soon'
      ? colors.warning
      : colors.danger;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.periodSelector}>
        {([
          ['today', 'Hoje'], ['week', 'Semana'], ['month', 'Mês'], ['all', 'Tudo'],
        ] as [DashboardPeriod, string][]).map(([key, label]) => (
          <TouchableOpacity key={key} style={[styles.periodButton, period === key && styles.periodButtonActive]} onPress={() => setPeriod(key)}>
            <Text style={[styles.periodText, period === key && styles.periodTextActive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {/* Hero Card: Lucro Livre */}
      <View style={styles.heroCard}>
        <Text style={styles.heroLabel}>LUCRO LIVRE • {period === 'all' ? 'TUDO' : period.toUpperCase()}</Text>
        <Text style={styles.heroValue}>{formatBRL(summary.totalNetProfit)}</Text>
        <View style={styles.heroRow}>
          <Text style={styles.heroSub}>Bruto: {formatBRL(summary.totalGross)}</Text>
          <Text style={styles.heroSub}>•</Text>
          <Text style={styles.heroSub}>Média/dia: {formatBRL(summary.avgNetProfitPerDay)}</Text>
        </View>
        <Text style={styles.heroSub}>KM: {summary.totalKm.toFixed(1)} • Média: {formatBRL(summary.avgGrossPerKm)}/km</Text>
      </View>

      {/* Caixinhas de Separação */}
      <Text style={styles.sectionTitle}>Suas Caixinhas (Total a Guardar: {formatBRL(summary.totalReserve)})</Text>
      <View style={styles.grid}>
        <View style={styles.miniCard}>
          <Fuel size={18} color={colors.primary} />
          <Text style={styles.miniLabel}>Gasolina ({Math.round(settings.pctGas * 100)}%)</Text>
          <Text style={styles.miniValue}>{formatBRL(summary.totalGas)}</Text>
          <Text style={styles.miniHint}>
            Sobra: {formatBRL(summary.fuelReserveSurplus)}
          </Text>
        </View>

        <View style={styles.miniCard}>
          <Wrench size={18} color={colors.warning} />
          <Text style={styles.miniLabel}>Manutenção ({Math.round(settings.pctManut * 100)}%)</Text>
          <Text style={styles.miniValue}>{formatBRL(summary.totalManut)}</Text>
          <Text style={styles.miniHint}>
            Troca: {formatBRL(summary.prices.oilChangeCost)}
          </Text>
        </View>

        <View style={styles.miniCard}>
          <Landmark size={18} color={colors.success} />
          <Text style={styles.miniLabel}>DAS MEI ({Math.round(settings.pctDas * 100)}%)</Text>
          <Text style={styles.miniValue}>{formatBRL(summary.totalDasAllTime)}</Text>
          <Text style={styles.miniHint}>Meta: {formatBRL(settings.dasMeta)}</Text>
        </View>
      </View>

      {/* Card DAS MEI */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>DAS MEI • Vence {summary.das.dueDateStr}</Text>
          <View
            style={[
              styles.badge,
              { backgroundColor: summary.das.achieved ? colors.successBg : colors.dangerBg },
            ]}
          >
            <Text style={{ color: summary.das.achieved ? colors.success : colors.danger, fontWeight: '700', fontSize: 12 }}>
              {summary.das.achieved ? 'META ATINGIDA' : `FALTAM ${formatBRL(summary.das.missing)}`}
            </Text>
          </View>
        </View>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${summary.das.progress * 100}%`, backgroundColor: colors.success }]} />
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.mutedText}>
            Acumulado no mês: <Text style={styles.boldWhite}>{formatBRL(summary.das.accumulated)}</Text>
          </Text>
          <Text style={styles.mutedText}>
            {summary.das.daysUntilDue >= 0
              ? `${summary.das.daysUntilDue} dias p/ vencer`
              : `Venceu há ${Math.abs(summary.das.daysUntilDue)} dias`}
          </Text>
        </View>
      </View>

      {/* Card Manutenção */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Manutenção da Moto</Text>
          <Text style={{ color: oilBadgeColor, fontWeight: '800', fontSize: 12 }}>
            {summary.oil.statusLabel}
          </Text>
        </View>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${summary.oil.progress * 100}%`, backgroundColor: oilBadgeColor }]} />
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.mutedText}>
            Hodômetro: <Text style={styles.boldWhite}>{summary.oil.estimatedOdometer.toFixed(0)} km</Text>
          </Text>
          <Text style={styles.mutedText}>
            Reserva após custos: <Text style={styles.boldWhite}>{formatBRL(summary.totalManut)}</Text>
          </Text>
        </View>

        {summary.maintenance.map((item) => {
          const itemColor = item.status === 'ok' ? colors.success : item.status === 'soon' ? colors.warning : colors.danger;
          return (
            <View key={item.id} style={styles.maintenanceRow}>
              <View style={styles.maintenanceTitleRow}>
                <Text style={styles.mutedText}>{item.name}</Text>
                <Text style={{ color: itemColor, fontSize: 11, fontWeight: '800' }}>{item.status.toUpperCase()}</Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${item.progress * 100}%`, backgroundColor: itemColor }]} />
              </View>
              <Text style={styles.mutedText}>{item.kmSinceChange.toFixed(0)} / {item.intervalKm} km • {formatBRL(item.cost)}</Text>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => {
                Alert.alert('Registrar troca', `Atualizar ${item.name} para ${summary.oil.estimatedOdometer.toFixed(0)} km?`, [
                  { text: 'Cancelar', style: 'cancel' },
                  { text: 'Confirmar', onPress: () => useDeliveryStore.getState().registerMaintenanceChange(item.id, summary.oil.estimatedOdometer) },
                ]);
              }}>
                <Text style={styles.secondaryBtnText}>Registrar troca</Text>
              </TouchableOpacity>
            </View>
          );
        })}

        <View style={styles.oilCheckRow}>
          {summary.oil.reserveCoversChange ? (
            <CheckCircle2 size={16} color={colors.success} />
          ) : (
            <AlertTriangle size={16} color={colors.warning} />
          )}
          <Text style={styles.mutedText}>
            {summary.oil.reserveCoversChange
              ? `Reserva cobre a troca (sobra ${formatBRL(summary.oil.reserveAfterChange)})`
              : `Faltam ${formatBRL(Math.abs(summary.oil.reserveAfterChange))} na reserva de manutenção`}
          </Text>
        </View>

        {summary.maintenance.length === 0 && (
          <TouchableOpacity style={styles.secondaryBtn} onPress={handleOilChange}>
            <Text style={styles.secondaryBtnText}>Registrar Troca de Óleo Agora</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Despesas do período</Text>
        <View style={styles.cardFooter}>
          <Text style={styles.mutedText}>Total: {formatBRL(summary.totalExpenses)}</Text>
          <Text style={styles.mutedText}>Manutenção: {formatBRL(summary.maintenanceExpenses)}</Text>
        </View>
        <Text style={styles.mutedText}>Despesas fora da reserva: {formatBRL(summary.nonMaintenanceExpenses)}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Melhores horários e dias</Text>
        {routeProfitability.days.length === 0 && routeProfitability.timeSlots.length === 0 ? (
          <Text style={styles.mutedText}>Registre fechamentos com horário para criar este resumo.</Text>
        ) : (
          <View style={styles.routeSummaryRow}>
            <View style={styles.routeSummaryCol}>
              <Text style={styles.mutedText}>Dias</Text>
              {routeProfitability.days.slice(0, 3).map((item) => <Text key={item.label} style={styles.routeValue}>{item.label} • {formatBRL(item.averagePerKm)}/km</Text>)}
            </View>
            <View style={styles.routeSummaryCol}>
              <Text style={styles.mutedText}>Faixas</Text>
              {routeProfitability.timeSlots.slice(0, 3).map((item) => <Text key={item.label} style={styles.routeValue}>{item.label} • {formatBRL(item.averagePerKm)}/km</Text>)}
            </View>
          </View>
        )}
      </View>

      {/* Insight Rápido */}
      <View style={styles.insightCard}>
        <TrendingUp size={18} color={colors.primary} />
        <Text style={styles.insightText}>
          Combustível mais barato hoje: <Text style={styles.boldWhite}>{summary.kmCosts.cheapestFuel}</Text> ({formatBRL(summary.kmCosts.cheapestFuelCostKm)}/km).{' '}
          {summary.reserveCoversFuel
            ? 'Sua reserva de 11% cobre o gasto real.'
            : `Atenção: você precisaria de ${(summary.requiredFuelPct * 100).toFixed(1)}% para cobrir o combustível.`}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, paddingBottom: 40, gap: spacing.md },
  periodSelector: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.sm, padding: 4, gap: 4 },
  periodButton: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  periodButtonActive: { backgroundColor: colors.primary },
  periodText: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  periodTextActive: { color: '#fff' },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  heroLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  heroValue: { color: colors.success, fontSize: 36, fontWeight: '800', marginVertical: 6 },
  heroRow: { flexDirection: 'row', gap: 10 },
  heroSub: { color: colors.textSecondary, fontSize: 13 },
  sectionTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700', marginTop: 4 },
  grid: { flexDirection: 'row', gap: spacing.sm },
  miniCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  miniLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: '600' },
  miniValue: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  miniHint: { color: colors.textMuted, fontSize: 10 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  progressTrack: {
    height: 10,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: radius.pill },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between' },
  mutedText: { color: colors.textSecondary, fontSize: 13 },
  boldWhite: { color: colors.textPrimary, fontWeight: '700' },
  oilCheckRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  maintenanceRow: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, gap: 6 },
  maintenanceTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  routeSummaryRow: { flexDirection: 'row', gap: 14 },
  routeSummaryCol: { flex: 1, gap: 6 },
  routeValue: { color: colors.textPrimary, fontSize: 12, fontWeight: '700' },
  secondaryBtn: {
    backgroundColor: colors.surfaceAlt,
    paddingVertical: 12,
    borderRadius: radius.sm,
    alignItems: 'center',
    marginTop: 4,
  },
  secondaryBtnText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  insightCard: {
    flexDirection: 'row',
    backgroundColor: '#111B2E',
    borderColor: '#1E3A5F',
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 10,
    alignItems: 'center',
  },
  insightText: { flex: 1, color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
});
import React, { useEffect, useMemo, useState } from 'react';
import { AppState, PermissionsAndroid, Platform, ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, Switch } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import FactorpayOverlay from '../../modules/factorpay-overlay/src';
import { useDeliveryStore } from '../store/useDeliveryStore';
import { calculateCostPerKm, calculateMaintenanceStatuses, formatBRL, resolveCurrentPrices } from '../domain/calculations';
import { colors, radius, spacing } from '../theme/tokens';
import { getLocalDateString } from '../domain/date';
import { getOverlayPermissionStatus } from '../utils/overlayPermissions';
import { FuelType, MaintenanceItem } from '../types/models';

type BackupPayload = Parameters<ReturnType<typeof useDeliveryStore.getState>['restoreBackup']>[0];

function isBackupData(value: unknown): value is BackupPayload {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<BackupPayload>;
  return Array.isArray(candidate.entries) &&
    Array.isArray(candidate.priceHistory) &&
    typeof candidate.settings === 'object' && candidate.settings !== null &&
    Array.isArray(candidate.maintenanceItems) &&
    Array.isArray(candidate.fuelRecords) &&
    Array.isArray(candidate.expenses) &&
    Array.isArray(candidate.savedRoutes) &&
    typeof candidate.vehicleName === 'string';
}

export function PricesScreen() {
  const {
    entries, priceHistory, settings, maintenanceItems, fuelRecords,
    vehicleName, addPriceRecord, updateSettings, setVehicleName, addMaintenanceItem,
    updateMaintenanceItem, deleteMaintenanceItem, registerMaintenanceChange, addFuelRecord,
    restoreBackup,
  } = useDeliveryStore();
  const [gasStr, setGasStr] = useState('');
  const [alcStr, setAlcStr] = useState('');
  const [oilStr, setOilStr] = useState('');
  const [filterStr, setFilterStr] = useState('');
  const [batteryPermission, setBatteryPermission] = useState(false);
  const [accessibilityPermission, setAccessibilityPermission] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState(false);
  const [maintenanceName, setMaintenanceName] = useState('');
  const [maintenanceInterval, setMaintenanceInterval] = useState('');
  const [maintenanceCost, setMaintenanceCost] = useState('');
  const [fuelType, setFuelType] = useState<FuelType>('Gasolina');
  const [fuelLiters, setFuelLiters] = useState('');
  const [fuelPaid, setFuelPaid] = useState('');
  const [fuelTrip, setFuelTrip] = useState('');

  const prices = useMemo(() => resolveCurrentPrices(priceHistory, settings), [priceHistory, settings]);
  const kmDriven = entries.reduce((sum, entry) => sum + entry.kmDriven, 0);
  const estimatedOdometer = settings.initialOdometer + kmDriven;
  const maintenanceStatus = useMemo(
    () => calculateMaintenanceStatuses(maintenanceItems, estimatedOdometer),
    [maintenanceItems, estimatedOdometer]
  );
  const kmCosts = useMemo(() => calculateCostPerKm(prices, settings, maintenanceItems), [prices, settings, maintenanceItems]);

  const handleSaveMaintenance = () => {
    const intervalKm = Number(maintenanceInterval.replace(',', '.'));
    const cost = Number(maintenanceCost.replace(',', '.'));
    if (!maintenanceName.trim() || intervalKm <= 0 || cost < 0 || !Number.isFinite(intervalKm + cost)) {
      Alert.alert('Dados inválidos', 'Informe nome, intervalo maior que zero e custo válido.');
      return;
    }
    addMaintenanceItem({ name: maintenanceName.trim(), intervalKm, cost, lastChangeKm: estimatedOdometer });
    setMaintenanceName('');
    setMaintenanceInterval('');
    setMaintenanceCost('');
  };

  const confirmMaintenanceChange = (item: MaintenanceItem) => Alert.alert(
    'Registrar troca',
    `Registrar a troca de ${item.name} no hodômetro ${estimatedOdometer.toFixed(0)} km?`,
    [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Confirmar', onPress: () => registerMaintenanceChange(item.id, estimatedOdometer) },
    ]
  );

  const handleFuelRecord = (updateAverage: boolean) => {
    const liters = Number(fuelLiters.replace(',', '.'));
    const totalPaid = Number(fuelPaid.replace(',', '.'));
    const tripKm = Number(fuelTrip.replace(',', '.'));
    if (liters <= 0 || totalPaid <= 0 || tripKm <= 0 || !Number.isFinite(liters + totalPaid + tripKm)) {
      Alert.alert('Dados inválidos', 'Informe litros, valor pago e KM do Trip 1 maiores que zero.');
      return;
    }
    const realAutonomy = tripKm / liters;
    const matching = fuelRecords.filter((record) => record.fuelType === fuelType).slice(0, 4);
    const average = [...matching.map((record) => record.realAutonomy), realAutonomy]
      .reduce((sum, value) => sum + value, 0) / (matching.length + 1);
    addFuelRecord({ date: getLocalDateString(), fuelType, liters, totalPaid, tripKm });
    if (updateAverage) updateSettings(fuelType === 'Gasolina' ? { autonomyGas: average } : { autonomyAlc: average });
    setFuelLiters('');
    setFuelPaid('');
    setFuelTrip('');
    Alert.alert('Abastecimento salvo', `Autonomia deste tanque: ${realAutonomy.toFixed(1)} km/L${updateAverage ? ` • média atualizada para ${average.toFixed(1)} km/L` : ''}.`);
  };

  const shareTextFile = async (filename: string, content: string, mimeType: string) => {
    const file = new File(Paths.cache, filename);
    file.create({ overwrite: true, intermediates: true });
    await file.write(content);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: 'Compartilhar arquivo FactorPay' });
    } else {
      Alert.alert('Compartilhamento indisponível', 'Este dispositivo não oferece compartilhamento de arquivos.');
    }
  };

  const exportBackup = async () => {
    const state = useDeliveryStore.getState();
    const backup = {
      version: 2,
      entries: state.entries,
      priceHistory: state.priceHistory,
      settings: state.settings,
      maintenanceItems: state.maintenanceItems,
      fuelRecords: state.fuelRecords,
      expenses: state.expenses,
      savedRoutes: state.savedRoutes,
      vehicleName: state.vehicleName,
    };
    try {
      await shareTextFile(`factorpay-backup-${getLocalDateString()}.json`, JSON.stringify(backup, null, 2), 'application/json');
    } catch {
      Alert.alert('Falha ao exportar', 'Não foi possível gerar o backup neste dispositivo.');
    }
  };

  const restoreBackupFromFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/json'],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const selected = result.assets[0];
      if (!selected.name.toLowerCase().endsWith('.json')) {
        Alert.alert('Arquivo inválido', 'Selecione um backup FactorPay no formato JSON.');
        return;
      }
      const parsed: unknown = JSON.parse(await new File(selected.uri).text());
      if (!isBackupData(parsed)) {
        Alert.alert('Backup inválido', 'O arquivo não contém as coleções e configurações esperadas.');
        return;
      }
      Alert.alert('Restaurar backup?', 'Os dados atuais serão substituídos pelos dados deste arquivo.', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Restaurar', style: 'destructive', onPress: () => restoreBackup(parsed) },
      ]);
    } catch {
      Alert.alert('Falha ao restaurar', 'Não foi possível ler ou validar o arquivo JSON.');
    }
  };

  const exportCsv = async () => {
    const escapeCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
    const csvRows = [
      ['Data', 'Faturamento bruto (R$)', 'KM rodados', 'DAS pago'],
      ...entries.map((entry) => [entry.date, entry.grossValue, entry.kmDriven, entry.meiPaid ? 'Sim' : 'Não']),
    ];
    try {
      await shareTextFile(
        `factorpay-lancamentos-${getLocalDateString()}.csv`,
        `\uFEFF${csvRows.map((row) => row.map(escapeCell).join(';')).join('\r\n')}`,
        'text/csv'
      );
    } catch {
      Alert.alert('Falha ao exportar', 'Não foi possível gerar o relatório CSV.');
    }
  };

  const handleAddPrices = () => {
    const gas = parseFloat(gasStr.replace(',', '.'));
    const alc = parseFloat(alcStr.replace(',', '.'));
    const oil = parseFloat(oilStr.replace(',', '.'));
    const filter = parseFloat(filterStr.replace(',', '.'));

    if (isNaN(gas) && isNaN(alc) && isNaN(oil) && isNaN(filter)) {
      Alert.alert('Nada preenchido', 'Digite pelo menos um preço que mudou no posto ou oficina.');
      return;
    }

    addPriceRecord({
      date: getLocalDateString(),
      gasolinePrice: isNaN(gas) ? undefined : gas,
      ethanolPrice: isNaN(alc) ? undefined : alc,
      oilPrice: isNaN(oil) ? undefined : oil,
      filterPrice: isNaN(filter) ? undefined : filter,
    });
    setGasStr('');
    setAlcStr('');
    setOilStr('');
    setFilterStr('');
    Alert.alert('Atualizado!', 'Os custos por km e a calculadora foram recalculados.');
  };

  useEffect(() => {
    if (Platform.OS !== 'android' || !FactorpayOverlay) return;

    const refreshPermissions = async () => {
      const status = getOverlayPermissionStatus(FactorpayOverlay);
      setBatteryPermission(status.batteryOptimized);
      setAccessibilityPermission(status.accessibility);
      FactorpayOverlay?.syncConfig(
        settings.metaKm,
        Math.min(kmCosts.totalKmGas, kmCosts.totalKmAlc),
        settings.overlayVibrate
      );
      FactorpayOverlay?.refreshMonitoringNotification();
      const notificationsAllowed = Number(Platform.Version) < 33 || await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );
      setNotificationPermission(notificationsAllowed);
    };

    void refreshPermissions();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshPermissions();
    });

    return () => subscription.remove();
  }, [kmCosts.totalKmAlc, kmCosts.totalKmGas, settings.metaKm, settings.overlayVibrate]);

  const requestNotificationPermission = async () => {
    if (Number(Platform.Version) < 33) {
      setNotificationPermission(true);
      return;
    }

    try {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
        {
          title: 'Notificação do FactorPay',
          message: 'A notificação fixa mostra quando o monitoramento de corridas está ativo.',
          buttonPositive: 'Permitir',
          buttonNegative: 'Agora não',
        }
      );
      const granted = result === PermissionsAndroid.RESULTS.GRANTED;
      setNotificationPermission(granted);
      if (granted) FactorpayOverlay?.refreshMonitoringNotification();
    } catch {
      Alert.alert('Permissão necessária', 'Ative as notificações do FactorPay nas configurações do Android.');
    }
  };

  const handleTestOverlay = async () => {
    try {
      const displayed = await FactorpayOverlay?.showTestOverlay();
      if (!displayed) {
        Alert.alert(
          'Pop-up não exibido',
          'Ative o leitor do FactorPay nos ajustes de acessibilidade do Android e tente novamente.'
        );
      }
    } catch {
      Alert.alert('Não foi possível testar', 'Feche e abra o aplicativo novamente e tente outra vez.');
    }
  };

  const handleMonitoringToggle = (enabled: boolean) => {
    if (enabled) {
      FactorpayOverlay?.openAccessibilitySettings();
      return;
    }

    if (FactorpayOverlay?.disableMonitoringService()) {
      setAccessibilityPermission(false);
      return;
    }

    Alert.alert('Leitor já está desligado', 'Ative o leitor nos ajustes de acessibilidade do Android.');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Comparativo Flex */}
      <View style={styles.card}>
        <Text style={styles.title}>Gasolina × Álcool (Factor 150 Flex)</Text>
        <View style={styles.compareRow}>
          <View style={styles.compareCol}>
            <Text style={styles.label}>GASOLINA ({settings.autonomyGas} km/L)</Text>
            <Text style={styles.bigVal}>{formatBRL(prices.gasoline)}/L</Text>
            <Text style={styles.muted}>Comb.: {formatBRL(kmCosts.fuelKmGas)}/km</Text>
            <Text style={styles.muted}>Total: {formatBRL(kmCosts.totalKmGas)}/km</Text>
          </View>
          <View style={styles.compareCol}>
            <Text style={styles.label}>ÁLCOOL ({settings.autonomyAlc} km/L)</Text>
            <Text style={styles.bigVal}>{formatBRL(prices.ethanol)}/L</Text>
            <Text style={styles.muted}>Comb.: {formatBRL(kmCosts.fuelKmAlc)}/km</Text>
            <Text style={styles.muted}>Total: {formatBRL(kmCosts.totalKmAlc)}/km</Text>
          </View>
        </View>
        <View style={styles.winnerBox}>
          <Text style={styles.winnerText}>
            ✔ {kmCosts.cheapestFuel.toUpperCase()} compensa mais hoje (álcool vale até{' '}
            {formatBRL(kmCosts.ethanolBreakEven)}/L)
          </Text>
        </View>
      </View>

      {/* Atualizar Preços */}
      <View style={styles.card}>
        <Text style={styles.title}>Atualizar Preços (preencha só o que mudou)</Text>
        <View style={styles.compareRow}>
          <TextInput
            style={styles.input}
            keyboardType="decimal-pad"
            placeholder={`Gas (${prices.gasoline})`}
            placeholderTextColor={colors.textMuted}
            value={gasStr}
            onChangeText={setGasStr}
          />
          <TextInput
            style={styles.input}
            keyboardType="decimal-pad"
            placeholder={`Álc (${prices.ethanol})`}
            placeholderTextColor={colors.textMuted}
            value={alcStr}
            onChangeText={setAlcStr}
          />
        </View>
        <View style={styles.compareRow}>
          <TextInput
            style={styles.input}
            keyboardType="decimal-pad"
            placeholder={`Óleo (${prices.oil})`}
            placeholderTextColor={colors.textMuted}
            value={oilStr}
            onChangeText={setOilStr}
          />
          <TextInput
            style={styles.input}
            keyboardType="decimal-pad"
            placeholder={`Filtro (${prices.filter})`}
            placeholderTextColor={colors.textMuted}
            value={filterStr}
            onChangeText={setFilterStr}
          />
        </View>
        <TouchableOpacity style={styles.primaryBtn} onPress={handleAddPrices}>
          <Text style={styles.primaryBtnText}>Salvar Novos Preços</Text>
        </TouchableOpacity>
      </View>

      {/* Parâmetros & Metas */}
      <View style={styles.card}>
        <Text style={styles.title}>Parâmetros & Metas</Text>
        <View style={styles.paramRow}>
          <Text style={styles.muted}>Nome da moto</Text>
          <TextInput
            style={styles.vehicleInput}
            defaultValue={vehicleName}
            onEndEditing={(event) => setVehicleName(event.nativeEvent.text.trim() || 'Minha moto')}
          />
        </View>
        <View style={styles.paramRow}>
          <Text style={styles.muted}>Meta mínima por km (R$)</Text>
          <TextInput
            style={styles.smallInput}
            keyboardType="decimal-pad"
            defaultValue={String(settings.metaKm)}
            onEndEditing={(e) => {
              const v = parseFloat(e.nativeEvent.text.replace(',', '.'));
              if (!isNaN(v) && v > 0) updateSettings({ metaKm: v });
            }}
          />
        </View>
        <View style={styles.paramRow}>
          <Text style={styles.muted}>Meta DAS MEI (R$)</Text>
          <TextInput
            style={styles.smallInput}
            keyboardType="decimal-pad"
            defaultValue={String(settings.dasMeta)}
            onEndEditing={(e) => {
              const v = parseFloat(e.nativeEvent.text.replace(',', '.'));
              if (!isNaN(v) && v > 0) updateSettings({ dasMeta: v });
            }}
          />
        </View>
        <View style={styles.paramRow}>
          <Text style={styles.muted}>Intervalo troca de óleo (km)</Text>
          <TextInput
            style={styles.smallInput}
            keyboardType="number-pad"
            defaultValue={String(settings.oilIntervalKm)}
            onEndEditing={(e) => {
              const v = parseInt(e.nativeEvent.text, 10);
              if (!isNaN(v) && v > 0) updateSettings({ oilIntervalKm: v });
            }}
          />
        </View>
        <View style={styles.paramRow}>
          <Text style={styles.muted}>Hodômetro inicial (km)</Text>
          <TextInput
            style={styles.smallInput}
            keyboardType="number-pad"
            defaultValue={String(settings.initialOdometer)}
            onEndEditing={(e) => {
              const v = parseInt(e.nativeEvent.text, 10);
              if (!isNaN(v) && v >= 0) updateSettings({ initialOdometer: v });
            }}
          />
        </View>
        <View style={styles.paramRow}>
          <Text style={styles.muted}>Meta bruta diária (R$)</Text>
          <TextInput
            style={styles.smallInput}
            keyboardType="decimal-pad"
            defaultValue={String(settings.dailyGoal)}
            onEndEditing={(e) => {
              const value = Number(e.nativeEvent.text.replace(',', '.'));
              if (Number.isFinite(value) && value >= 0) updateSettings({ dailyGoal: value });
            }}
          />
        </View>
        <View style={styles.paramRow}>
          <Text style={styles.muted}>Vibrar em novas corridas</Text>
          <Switch value={settings.overlayVibrate} onValueChange={(overlayVibrate) => updateSettings({ overlayVibrate })} />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Minha Moto & Manutenção</Text>
        <Text style={styles.muted}>{vehicleName} • Hodômetro estimado: {estimatedOdometer.toFixed(0)} km</Text>
        {maintenanceStatus.map((item) => (
          <View key={item.id} style={styles.maintenanceItem}>
            <View style={styles.maintenanceHeader}>
              <Text style={styles.maintenanceName}>{item.name}</Text>
              <TouchableOpacity onPress={() => Alert.alert('Excluir item?', `Remover ${item.name} da manutenção?`, [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Excluir', style: 'destructive', onPress: () => deleteMaintenanceItem(item.id) },
              ])}>
                <Text style={styles.deleteText}>Excluir</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.maintenanceFields}>
              <TextInput
                style={styles.itemInput}
                defaultValue={String(item.intervalKm)}
                keyboardType="number-pad"
                accessibilityLabel={`Intervalo em km: ${item.name}`}
                onEndEditing={(event) => {
                  const intervalKm = Number(event.nativeEvent.text.replace(',', '.'));
                  if (intervalKm > 0) updateMaintenanceItem(item.id, { intervalKm });
                }}
              />
              <TextInput
                style={styles.itemInput}
                defaultValue={String(item.cost)}
                keyboardType="decimal-pad"
                accessibilityLabel={`Custo em reais: ${item.name}`}
                onEndEditing={(event) => {
                  const cost = Number(event.nativeEvent.text.replace(',', '.'));
                  if (cost >= 0) updateMaintenanceItem(item.id, { cost });
                }}
              />
              <Text style={styles.maintenanceStatus}>{item.status.toUpperCase()}</Text>
            </View>
            <Text style={styles.muted}>{formatBRL(item.cost)} a cada {item.intervalKm} km • {item.kmRemaining.toFixed(0)} km restantes</Text>
            <TouchableOpacity style={styles.secondaryBtn} onPress={() => confirmMaintenanceChange(item)}>
              <Text style={styles.secondaryBtnText}>Registrar troca</Text>
            </TouchableOpacity>
          </View>
        ))}
        <Text style={styles.formLabel}>Novo item</Text>
        <TextInput style={styles.input} placeholder="Nome da peça" placeholderTextColor={colors.textMuted} value={maintenanceName} onChangeText={setMaintenanceName} />
        <View style={styles.compareRow}>
          <TextInput style={styles.input} keyboardType="number-pad" placeholder="Intervalo (km)" placeholderTextColor={colors.textMuted} value={maintenanceInterval} onChangeText={setMaintenanceInterval} />
          <TextInput style={styles.input} keyboardType="decimal-pad" placeholder="Custo (R$)" placeholderTextColor={colors.textMuted} value={maintenanceCost} onChangeText={setMaintenanceCost} />
        </View>
        <TouchableOpacity style={styles.primaryBtn} onPress={handleSaveMaintenance}>
          <Text style={styles.primaryBtnText}>Adicionar manutenção</Text>
        </TouchableOpacity>
        <Text style={styles.muted}>Custo real de manutenção: {formatBRL(kmCosts.manutKm)}/km</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Abastecimento & Autonomia Real</Text>
        <View style={styles.toggleRow}>
          {(['Gasolina', 'Álcool'] as FuelType[]).map((fuel) => (
            <TouchableOpacity key={fuel} style={[styles.fuelToggle, fuelType === fuel && styles.fuelToggleActive]} onPress={() => setFuelType(fuel)}>
              <Text style={[styles.fuelToggleText, fuelType === fuel && styles.fuelToggleTextActive]}>{fuel}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.compareRow}>
          <TextInput style={styles.input} keyboardType="decimal-pad" placeholder="Litros" placeholderTextColor={colors.textMuted} value={fuelLiters} onChangeText={setFuelLiters} />
          <TextInput style={styles.input} keyboardType="decimal-pad" placeholder="Total pago (R$)" placeholderTextColor={colors.textMuted} value={fuelPaid} onChangeText={setFuelPaid} />
        </View>
        <TextInput style={styles.input} keyboardType="decimal-pad" placeholder="Trip 1: KM desde o último tanque" placeholderTextColor={colors.textMuted} value={fuelTrip} onChangeText={setFuelTrip} />
        <View style={styles.compareRow}>
          <TouchableOpacity style={styles.secondaryBtn} onPress={() => handleFuelRecord(false)}>
            <Text style={styles.secondaryBtnText}>Salvar abastecimento</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => handleFuelRecord(true)}>
            <Text style={styles.primaryBtnText}>Salvar e atualizar média</Text>
          </TouchableOpacity>
        </View>
        {fuelRecords.slice(0, 3).map((record) => (
          <Text key={record.id} style={styles.muted}>
            {record.date} • {record.fuelType}: {record.realAutonomy.toFixed(1)} km/L • {formatBRL(record.pricePerLiter)}/L
          </Text>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Dados & Backup</Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => void exportBackup()}>
          <Text style={styles.primaryBtnText}>Exportar Backup (JSON)</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => void restoreBackupFromFile()}>
          <Text style={styles.secondaryBtnText}>Restaurar Backup (JSON)</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => void exportCsv()}>
          <Text style={styles.secondaryBtnText}>Exportar Relatório (CSV)</Text>
        </TouchableOpacity>
      </View>

      {/* Permissões do Leitor de Corridas */}
      {Platform.OS === 'android' && FactorpayOverlay && (
        <View style={styles.card}>
          <Text style={styles.title}>Leitor de Corridas no Android</Text>
          <Text style={styles.overlayHint}>Ative o leitor de acessibilidade para mostrar o veredito sobre as ofertas do iFood e Keeta.</Text>

          {Number(Platform.Version) >= 33 && (
            <View style={styles.permissionRow}>
              <Text style={styles.muted}>Notificações: {notificationPermission ? 'Ativas' : 'Pendentes'}</Text>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={requestNotificationPermission}
              >
                <Text style={styles.secondaryBtnText}>Permitir notificações</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.permissionRow}>
            <Text style={styles.muted}>Monitor: {accessibilityPermission ? 'Ligado' : 'Desligado'}</Text>
            <Switch value={accessibilityPermission} onValueChange={handleMonitoringToggle} />
          </View>

          <View style={styles.permissionRow}>
            <Text style={styles.muted}>Otimização de Bateria: {batteryPermission ? 'Ativa' : 'Pendente'}</Text>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => FactorpayOverlay?.requestIgnoreBatteryOptimizations()}
            >
              <Text style={styles.secondaryBtnText}>Permitir segundo plano</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.primaryBtn} onPress={handleTestOverlay}>
            <Text style={styles.primaryBtnText}>Testar Pop-up Flutuante</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: 40 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  compareRow: { flexDirection: 'row', gap: spacing.sm },
  toggleRow: { flexDirection: 'row', gap: spacing.sm },
  fuelToggle: { flex: 1, height: 42, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  fuelToggleActive: { backgroundColor: colors.primary },
  fuelToggleText: { color: colors.textSecondary, fontWeight: '700' },
  fuelToggleTextActive: { color: '#fff' },
  compareCol: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    padding: 12,
    borderRadius: radius.sm,
    gap: 3,
  },
  label: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' },
  bigVal: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 13 },
  winnerBox: { backgroundColor: colors.successBg, padding: 10, borderRadius: radius.sm },
  winnerText: { color: colors.success, fontWeight: '700', fontSize: 12, textAlign: 'center' },
  input: {
    flex: 1,
    backgroundColor: colors.bg,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    height: 46,
    fontSize: 15,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    height: 48,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  paramRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  vehicleInput: {
    width: 180, maxWidth: '60%', backgroundColor: colors.bg, color: colors.textPrimary,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: 10, height: 40,
  },
  maintenanceItem: { backgroundColor: colors.surfaceAlt, padding: 10, borderRadius: radius.sm, gap: 8 },
  maintenanceHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  maintenanceName: { flex: 1, color: colors.textPrimary, fontWeight: '700' },
  deleteText: { color: colors.danger, fontWeight: '700', paddingHorizontal: 6 },
  maintenanceFields: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  itemInput: {
    flex: 1, minWidth: 0, backgroundColor: colors.bg, color: colors.textPrimary,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, height: 38, paddingHorizontal: 8, textAlign: 'center',
  },
  maintenanceStatus: { width: 84, color: colors.warning, fontSize: 10, fontWeight: '800', textAlign: 'right' },
  formLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  smallInput: {
    width: 96,
    backgroundColor: colors.bg,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    textAlign: 'center',
    height: 40,
    fontWeight: '700',
  },
  overlayHint: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
  permissionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  secondaryBtn: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { color: colors.primary, fontWeight: '700', fontSize: 12 },
});
// FIM DO ARQUIVO
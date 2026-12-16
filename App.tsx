import React, { useEffect, useRef } from 'react';
import { Alert, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LayoutDashboard, CalendarPlus, Calculator, Gauge } from 'lucide-react-native';

import { DashboardScreen } from './src/screens/DashboardScreen';
import { DailyLogsScreen } from './src/screens/DailyLogsScreen';
import { CalculatorScreen } from './src/screens/CalculatorScreen';
import { PricesScreen } from './src/screens/PricesScreen';
import { colors } from './src/theme/tokens';
import FactorpayOverlay from './modules/factorpay-overlay/src';
import { useDeliveryStore } from './src/store/useDeliveryStore';
import { calculateCostPerKm, resolveCurrentPrices } from './src/domain/calculations';
import { getOverlayPermissionStatus } from './src/utils/overlayPermissions';
import { getLocalDateString } from './src/domain/date';

const Tab = createBottomTabNavigator();

function AppTabs() {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.textPrimary,
        headerTitleStyle: { fontWeight: '800' },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 60 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 10),
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tab.Screen
        name="Painel"
        component={DashboardScreen}
        options={{
          title: 'FactorPay • Painel',
          tabBarLabel: 'Painel',
          tabBarIcon: ({ color, size }) => <LayoutDashboard color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Diário"
        component={DailyLogsScreen}
        options={{
          title: 'Lançamentos Diários',
          tabBarLabel: 'Diário',
          tabBarIcon: ({ color, size }) => <CalendarPlus color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Calculadora"
        component={CalculatorScreen}
        options={{
          title: 'Calculadora de Corrida',
          tabBarLabel: 'Corrida',
          tabBarIcon: ({ color, size }) => <Calculator color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Preços"
        component={PricesScreen}
        options={{
          title: 'Moto & Preços',
          tabBarLabel: 'Moto',
          tabBarIcon: ({ color, size }) => <Gauge color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  const { entries, priceHistory, settings, maintenanceItems } = useDeliveryStore();
  const permissionPromptShown = useRef(false);

  useEffect(() => {
    if (!FactorpayOverlay) return;

    const prices = resolveCurrentPrices(priceHistory, settings);
    const kmCosts = calculateCostPerKm(prices, settings, maintenanceItems);
    const cheapestTotalCostPerKm = Math.min(kmCosts.totalKmGas, kmCosts.totalKmAlc);

    FactorpayOverlay.syncConfig(settings.metaKm, cheapestTotalCostPerKm, settings.overlayVibrate);
    const todayGross = entries
      .filter((entry) => entry.date === getLocalDateString())
      .reduce((sum, entry) => sum + entry.grossValue, 0);
    FactorpayOverlay.syncDailyProgress(todayGross, settings.dailyGoal);
  }, [entries, priceHistory, settings, maintenanceItems]);

  useEffect(() => {
    if (Platform.OS !== 'android' || !FactorpayOverlay || permissionPromptShown.current) return;

    const status = getOverlayPermissionStatus(FactorpayOverlay);
    if (status.batteryOptimized && status.accessibility) return;

    permissionPromptShown.current = true;

    if (!status.batteryOptimized) {
      Alert.alert(
        'Rodar em segundo plano',
        'Permita que o FactorPay ignore a otimização de bateria para monitorar corridas enquanto o iFood ou Keeta estiver aberto.',
        [
          { text: 'Depois', style: 'cancel' },
          { text: 'Ativar', onPress: () => FactorpayOverlay?.requestIgnoreBatteryOptimizations() },
        ],
      );
      return;
    }

    if (!status.accessibility) {
      Alert.alert(
        'Ativar leitor de corridas',
        'Ative o serviço de acessibilidade do FactorPay para ler corridas do iFood e Keeta em segundo plano.',
        [
          { text: 'Depois', style: 'cancel' },
          { text: 'Ativar leitor', onPress: () => FactorpayOverlay?.openAccessibilitySettings() },
        ],
      );
    }
  }, []);

  return (
    <SafeAreaProvider>
      <NavigationContainer
        theme={{
          ...DarkTheme,
          colors: {
            ...DarkTheme.colors,
            background: colors.bg,
            card: colors.surface,
            border: colors.border,
          },
        }}
      >
        <StatusBar style="light" />
        <AppTabs />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
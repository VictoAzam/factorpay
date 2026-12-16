import { Platform } from 'react-native';
import { requireNativeModule } from 'expo-modules-core';

export interface FactorpayOverlayModule {
  syncConfig(metaKm: number, custoTotalKm: number, overlayVibrate: boolean): void;
  syncDailyProgress(todayGross: number, dailyGoal: number): void;
  isAccessibilityEnabled(): boolean;
  isIgnoringBatteryOptimizations(): boolean;
  requestIgnoreBatteryOptimizations(): void;
  openAccessibilitySettings(): void;
  disableMonitoringService(): boolean;
  showTestOverlay(): Promise<boolean>;
  refreshMonitoringNotification(): void;
}

let FactorpayOverlay: FactorpayOverlayModule | null = null;

if (Platform.OS === 'android') {
  try {
    FactorpayOverlay = requireNativeModule<FactorpayOverlayModule>('FactorpayOverlay');
  } catch {
    console.warn('FactorpayOverlay unavailable: rebuild the development client to enable this native module.');
  }
}

export default FactorpayOverlay;

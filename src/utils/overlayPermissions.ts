import { Platform } from 'react-native';
import FactorpayOverlay, {
  FactorpayOverlayModule,
} from '../../modules/factorpay-overlay/src';

export interface OverlayPermissionStatus {
  batteryOptimized: boolean;
  accessibility: boolean;
}

export function getOverlayPermissionStatus(
  module: FactorpayOverlayModule | null = FactorpayOverlay,
): OverlayPermissionStatus {
  if (Platform.OS !== 'android' || !module) {
    return {
      batteryOptimized: false,
      accessibility: false,
    };
  }

  return {
    batteryOptimized: module.isIgnoringBatteryOptimizations(),
    accessibility: module.isAccessibilityEnabled(),
  };
}

export function requestMissingOverlayPermission(
  status: OverlayPermissionStatus,
  module: FactorpayOverlayModule | null = FactorpayOverlay,
): 'battery' | 'accessibility' | null {
  if (!module) return null;

  if (!status.batteryOptimized) {
    module.requestIgnoreBatteryOptimizations();
    return 'battery';
  }
  if (!status.accessibility) {
    module.openAccessibilitySettings();
    return 'accessibility';
  }
  return null;
}

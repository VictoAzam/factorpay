package expo.modules.factorpayoverlay

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FactorpayOverlayModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("React context indisponível")

  override fun definition() = ModuleDefinition {
    Name("FactorpayOverlay")

    Function("syncConfig") { metaKm: Double, custoTotalKm: Double, overlayVibrate: Boolean ->
      val prefs = context.getSharedPreferences("factorpay_prefs", Context.MODE_PRIVATE)
      prefs.edit()
        .putFloat("meta_km", metaKm.toFloat())
        .putFloat("custo_km", custoTotalKm.toFloat())
        .putBoolean("overlay_vibrate", overlayVibrate)
        .apply()
    }

    Function("syncDailyProgress") { todayGross: Double, dailyGoal: Double ->
      val prefs = context.getSharedPreferences("factorpay_prefs", Context.MODE_PRIVATE)
      prefs.edit()
        .putFloat("daily_gross", todayGross.toFloat())
        .putFloat("daily_goal", dailyGoal.toFloat())
        .apply()
      IfoodAccessibilityService.syncDailyProgress(todayGross, dailyGoal)
    }

    AsyncFunction("showTestOverlay") {
      IfoodAccessibilityService.showTestOverlay()
    }.runOnQueue(Queues.MAIN)

    Function("refreshMonitoringNotification") {
      IfoodAccessibilityService.refreshMonitoringNotification()
    }

    Function("isAccessibilityEnabled") {
      val componentName = ComponentName(context, IfoodAccessibilityService::class.java)
        .flattenToString()
      val enabledServices = Settings.Secure.getString(
        context.contentResolver,
        Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
      ) ?: ""
      val enabled = Settings.Secure.getInt(
        context.contentResolver,
        Settings.Secure.ACCESSIBILITY_ENABLED,
        0
      ) == 1

      enabled && enabledServices.split(':').any { it.equals(componentName, ignoreCase = true) }
    }

    Function("openAccessibilitySettings") {
      val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
    }

    Function("disableMonitoringService") {
      IfoodAccessibilityService.disableMonitoringService()
    }

    Function("isIgnoringBatteryOptimizations") {
      val powerManager = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      powerManager.isIgnoringBatteryOptimizations(context.packageName)
    }

    Function("requestIgnoreBatteryOptimizations") {
      val intent = Intent(
        Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
        Uri.parse("package:${context.packageName}")
      ).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
    }
  }
}

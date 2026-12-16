package expo.modules.factorpayoverlay

import android.accessibilityservice.AccessibilityService
import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.Log
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import java.text.NumberFormat
import java.util.Locale

class IfoodAccessibilityService : AccessibilityService() {
  private val handler = Handler(Looper.getMainLooper())
  private var currentOfferKey: String? = null

  private val regexValor = Regex("""R\$\s*(\d+[.,]\d{2})""")
  private val regexDistancia = Regex(
    """(?<![\d.,])(\d+(?:[.,]\d+)?)\s*(km|m)\b""",
    RegexOption.IGNORE_CASE
  )

  override fun onServiceConnected() {
    super.onServiceConnected()
    connectedService = this
    criarCanalNotificacao()
    exibirNotificacaoPersistente()
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    event ?: return
    val packageName = event.packageName?.toString()?.lowercase().orEmpty()
    if (packageName == this.packageName.lowercase()) return

    if (!isTargetPackage(packageName)) {
      if (event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED && packageName.isNotBlank()) {
        FactorpayOverlayWindow.remove()
        currentOfferKey = null
      }
      return
    }

    val textos = coletarTextosDaTela(packageName)
    val textoCompleto = textos.joinToString(" | ")
    Log.d("FactorPay", "Pacote=$packageName; textos=$textoCompleto")

    val valorMatch = regexValor.find(textoCompleto)
    val distanciaMatches = regexDistancia.findAll(textoCompleto)
      .distinctBy { "${it.groupValues[1].replace(',', '.')}:${it.groupValues[2].lowercase()}" }
      .toList()
    if (valorMatch == null || distanciaMatches.isEmpty()) return

    val valor = parseNumber(valorMatch.groupValues[1]) ?: return
    val km = distanciaMatches.sumOf { match ->
      val distance = parseNumber(match.groupValues[1]) ?: 0.0
      if (match.groupValues[2].equals("m", ignoreCase = true)) distance / 1000.0 else distance
    }
    if (km <= 0.0) return

    avaliarEExibir(valor, km)
  }

  @Suppress("DEPRECATION")
  private fun coletarTextosDaTela(eventPackage: String): List<String> {
    val textos = linkedSetOf<String>()
    rootInActiveWindow?.let { root ->
      try {
        val packageName = root.packageName?.toString()?.lowercase().orEmpty().ifBlank { eventPackage }
        if (isTargetPackage(packageName)) coletarTextos(root, textos)
      } finally {
        root.recycle()
      }
    }

    windows.forEach { window ->
      val root = window.root ?: return@forEach
      try {
        val packageName = root.packageName?.toString()?.lowercase().orEmpty().ifBlank { eventPackage }
        if (isTargetPackage(packageName)) coletarTextos(root, textos)
      } finally {
        root.recycle()
        window.recycle()
      }
    }
    return textos.toList()
  }

  @Suppress("DEPRECATION")
  private fun coletarTextos(node: AccessibilityNodeInfo, lista: MutableSet<String>) {
    node.text?.toString()?.trim()?.takeIf { it.isNotEmpty() }?.let(lista::add)
    node.contentDescription?.toString()?.trim()?.takeIf { it.isNotEmpty() }?.let(lista::add)

    for (i in 0 until node.childCount) {
      val child = node.getChild(i) ?: continue
      try {
        coletarTextos(child, lista)
      } finally {
        child.recycle()
      }
    }
  }

  private fun avaliarEExibir(valor: Double, km: Double) {
    val prefs = getSharedPreferences("factorpay_prefs", Context.MODE_PRIVATE)
    val metaKm = prefs.getFloat("meta_km", 1.5f).toDouble()
    val custoKm = prefs.getFloat("custo_km", 0.30f).toDouble()

    val valorPorKm = valor / km
    val lucro = valor - (km * custoKm)

    val (veredito, corHex) = when {
      valorPorKm >= metaKm -> "ACEITA • VALE A PENA" to "#16A34A"
      valorPorKm >= custoKm -> "NA MÉDIA • COBRE CUSTO" to "#CA8A04"
      else -> "RECUSA • PREJUÍZO" to "#DC2626"
    }

    val offerKey = "${valor}_${km}"
    if (FactorpayOverlayWindow.isShowing() && offerKey == currentOfferKey) return
    currentOfferKey = offerKey

    handler.post {
      val shown = FactorpayOverlayWindow.show(
        this,
        veredito,
        valorPorKm,
        km,
        lucro,
        corHex,
        overlayDurationSec
      )
      if (shown) {
        if (prefs.getBoolean("overlay_vibrate", false)) vibrateForVerdict(veredito)
      } else if (currentOfferKey == offerKey) {
        currentOfferKey = null
      }
    }
  }

  @Suppress("DEPRECATION")
  private fun vibrateForVerdict(verdict: String) {
    val pattern = when {
      verdict.startsWith("ACEITA") -> longArrayOf(0, 100, 120, 100)
      verdict.startsWith("RECUSA") -> longArrayOf(0, 500)
      else -> return
    }
    val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1))
    } else {
      vibrator.vibrate(pattern, -1)
    }
  }

  private val overlayDurationSec = 15L

  private fun criarCanalNotificacao() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val channel = NotificationChannel(
      CHANNEL_ID,
      "Monitoramento FactorPay",
      NotificationManager.IMPORTANCE_LOW
    )
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    manager.createNotificationChannel(channel)
  }

  private fun exibirNotificacaoPersistente() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) return

    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }
    val notification = builder
      .setSmallIcon(android.R.drawable.ic_dialog_info)
      .setContentTitle("Monitoramento FactorPay")
      .setContentText(formatDailyProgress())
      .setCategory(Notification.CATEGORY_SERVICE)
      .setOngoing(true)
      .build()
    (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager)
      .notify(NOTIFICATION_ID, notification)
  }

  private fun removerNotificacaoPersistente() {
    (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(NOTIFICATION_ID)
  }

  override fun onInterrupt() {
    FactorpayOverlayWindow.remove()
  }

  override fun onUnbind(intent: Intent?): Boolean {
    removerNotificacaoPersistente()
    if (connectedService === this) connectedService = null
    return super.onUnbind(intent)
  }

  override fun onDestroy() {
    FactorpayOverlayWindow.remove()
    removerNotificacaoPersistente()
    if (connectedService === this) connectedService = null
    super.onDestroy()
  }

  companion object {
    private const val CHANNEL_ID = "factorpay_monitoring"
    private const val NOTIFICATION_ID = 5801

    @Volatile
    private var connectedService: IfoodAccessibilityService? = null

    fun refreshMonitoringNotification() {
      connectedService?.exibirNotificacaoPersistente()
    }

    fun disableMonitoringService(): Boolean {
      val service = connectedService ?: return false
      service.handler.post { service.disableSelf() }
      return true
    }

    fun showTestOverlay(): Boolean {
      val service = connectedService ?: return false
      return FactorpayOverlayWindow.show(
        service,
        "ACEITA • VALE A PENA",
        3.0,
        5.0,
        13.5,
        "#16A34A"
      )
    }

    fun syncDailyProgress(todayGross: Double, dailyGoal: Double) {
      connectedService?.getSharedPreferences("factorpay_prefs", Context.MODE_PRIVATE)?.edit()
        ?.putFloat("daily_gross", todayGross.toFloat())
        ?.putFloat("daily_goal", dailyGoal.toFloat())
        ?.apply()
      connectedService?.exibirNotificacaoPersistente()
    }
  }

  private fun formatDailyProgress(): String {
    val prefs = getSharedPreferences("factorpay_prefs", Context.MODE_PRIVATE)
    val gross = prefs.getFloat("daily_gross", 0f).toDouble()
    val goal = prefs.getFloat("daily_goal", 0f).toDouble()
    if (goal <= 0.0) return "FactorPay ativo • Monitorando iFood e Keeta"
    val currency = NumberFormat.getCurrencyInstance(Locale("pt", "BR"))
    return "FactorPay ativo • Hoje: ${currency.format(gross)} / ${currency.format(goal)}"
  }

  private fun isTargetPackage(packageName: String): Boolean =
    packageName.contains("ifood") || packageName.contains("keeta") || packageName.contains("meituan")

  private fun parseNumber(value: String): Double? = value.replace(',', '.').toDoubleOrNull()
}

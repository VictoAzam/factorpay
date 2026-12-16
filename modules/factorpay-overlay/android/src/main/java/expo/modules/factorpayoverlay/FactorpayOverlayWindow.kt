package expo.modules.factorpayoverlay

import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import java.util.Locale

object FactorpayOverlayWindow {
  private val handler = Handler(Looper.getMainLooper())
  private var windowManager: WindowManager? = null
  private var overlayView: View? = null
  private var hideRunnable: Runnable? = null

  fun show(
    context: Context,
    verdict: String,
    valuePerKm: Double,
    distanceKm: Double,
    estimatedProfit: Double,
    verdictColor: String,
    overlayDurationSec: Long = DEFAULT_OVERLAY_DURATION_SEC
  ): Boolean {
    if (Looper.myLooper() != Looper.getMainLooper()) {
      Log.e(TAG, "show() precisa ser chamado na thread principal")
      return false
    }

    remove()

    val appContext = context.applicationContext
    val manager = appContext.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    val card = createCard(appContext, verdict, valuePerKm, distanceKm, estimatedProfit, verdictColor)
    val container = FrameLayout(appContext).apply {
      setPadding(dp(appContext, 12), dp(appContext, 12), dp(appContext, 12), 0)
      addView(card, FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.WRAP_CONTENT
      ))
    }
    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
        WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
        WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.TOP
      y = dp(appContext, 24)
    }

    windowManager = manager
    overlayView = container
    return try {
      manager.addView(container, params)
      hideRunnable = Runnable { remove() }.also { runnable ->
        handler.postDelayed(runnable, overlayDurationSec * 1000L)
      }
      true
    } catch (error: WindowManager.BadTokenException) {
      Log.e(TAG, "Android recusou a janela overlay", error)
      overlayView = null
      windowManager = null
      false
    } catch (error: SecurityException) {
      Log.e(TAG, "Permissão de sobreposição recusada ao anexar janela", error)
      overlayView = null
      windowManager = null
      false
    } catch (error: IllegalStateException) {
      Log.e(TAG, "Estado inválido ao anexar janela overlay", error)
      overlayView = null
      windowManager = null
      false
    }
  }

  fun remove() {
    hideRunnable?.let(handler::removeCallbacks)
    hideRunnable = null
    overlayView?.let { view ->
      try {
        windowManager?.removeView(view)
      } catch (_: IllegalArgumentException) {
      } catch (_: SecurityException) {
      }
    }
    overlayView = null
    windowManager = null
  }

  fun isShowing(): Boolean = overlayView != null

  private fun createCard(
    context: Context,
    verdict: String,
    valuePerKm: Double,
    distanceKm: Double,
    estimatedProfit: Double,
    verdictColor: String
  ): View {
    val accent = Color.parseColor(verdictColor)
    val card = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(context, 16), dp(context, 12), dp(context, 12), dp(context, 14))
      background = GradientDrawable().apply {
        setColor(Color.parseColor("#111827"))
        cornerRadius = dp(context, 14).toFloat()
        setStroke(dp(context, 2), accent)
      }
    }

    val verdictText = TextView(context).apply {
      text = verdict
      setTextColor(accent)
      textSize = 15f
      typeface = Typeface.DEFAULT_BOLD
      maxLines = 2
    }
    card.addView(verdictText)

    addMetric(card, context, "R$ ${format(valuePerKm)} por km", Color.WHITE, true)
    addMetric(card, context, "Distância: ${format(distanceKm)} km", Color.WHITE)
    addMetric(card, context, "Lucro estimado: R$ ${format(estimatedProfit)}", Color.WHITE)
    return card
  }

  private fun addMetric(parent: LinearLayout, context: Context, text: String, color: Int, bold: Boolean = false) {
    parent.addView(TextView(context).apply {
      this.text = text
      setTextColor(color)
      textSize = 14f
      if (bold) typeface = Typeface.DEFAULT_BOLD
    })
  }

  private fun format(value: Double): String = String.format(Locale.forLanguageTag("pt-BR"), "%.2f", value)

  private fun dp(context: Context, value: Int): Int =
    (value * context.resources.displayMetrics.density).toInt()

  private const val TAG = "FactorPay"
  private const val DEFAULT_OVERLAY_DURATION_SEC = 15L
}
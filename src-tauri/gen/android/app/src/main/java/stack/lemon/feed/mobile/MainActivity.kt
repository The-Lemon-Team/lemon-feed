package stack.lemon.feed.mobile

import android.content.Intent
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import org.json.JSONObject

class MainActivity : TauriActivity() {
  private var appWebView: WebView? = null
  private val shareLock = Any()

  @Volatile
  private var pendingShareJson: String? = null

  inner class LemonShareBridge {
    @JavascriptInterface
    fun consumePendingShare(): String? {
      synchronized(shareLock) {
        val value = pendingShareJson
        pendingShareJson = null
        return value
      }
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    captureShareIntent(intent, dispatchImmediately = false)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    captureShareIntent(intent, dispatchImmediately = true)
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    appWebView = webView
    webView.addJavascriptInterface(LemonShareBridge(), "LemonShareBridge")
  }

  private fun captureShareIntent(intent: Intent?, dispatchImmediately: Boolean) {
    if (intent == null) return
    if (intent.action != Intent.ACTION_SEND) return
    val mimeType = intent.type ?: ""
    if (!mimeType.startsWith("text/")) return

    val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT)?.trim()
    val sharedSubject = intent.getStringExtra(Intent.EXTRA_SUBJECT)?.trim()
    if (sharedText.isNullOrEmpty() && sharedSubject.isNullOrEmpty()) return

    val payload = JSONObject().apply {
      put("text", sharedText ?: "")
      if (!sharedSubject.isNullOrEmpty()) {
        put("subject", sharedSubject)
      }
      put("receivedAt", System.currentTimeMillis())
    }.toString()

    synchronized(shareLock) {
      pendingShareJson = payload
    }

    // Prevent re-processing on activity recreation
    intent.removeExtra(Intent.EXTRA_TEXT)
    intent.removeExtra(Intent.EXTRA_SUBJECT)
    intent.action = Intent.ACTION_MAIN

    if (dispatchImmediately) {
      val wv = appWebView ?: return
      wv.post {
        wv.evaluateJavascript(
          """
          (function() {
            if (window.__LEMON_SHARE_READY__ && window.LemonShareBridge && typeof window.LemonShareBridge.consumePendingShare === 'function') {
              var raw = window.LemonShareBridge.consumePendingShare();
              if (raw) {
                window.dispatchEvent(new CustomEvent('lemon-share-intent', { detail: raw }));
              }
            }
          })();
          """.trimIndent(),
          null
        )
      }
    }
  }
}

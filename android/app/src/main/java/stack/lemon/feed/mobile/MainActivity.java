package stack.lemon.feed.mobile;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import org.json.JSONException;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private final Object shareLock = new Object();
    private volatile String pendingShareJson = null;

    public class LemonShareBridge {
        @JavascriptInterface
        public String consumePendingShare() {
            synchronized (shareLock) {
                String value = pendingShareJson;
                pendingShareJson = null;
                return value;
            }
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(new LemonShareBridge(), "LemonShareBridge");
        }
        captureShareIntent(getIntent(), false);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureShareIntent(intent, true);
    }

    private void captureShareIntent(Intent intent, boolean dispatchImmediately) {
        if (intent == null) return;
        if (!Intent.ACTION_SEND.equals(intent.getAction())) return;

        String mimeType = intent.getType();
        if (mimeType == null || !mimeType.startsWith("text/")) return;

        String rawText = intent.getStringExtra(Intent.EXTRA_TEXT);
        String rawSubject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        String sharedText = rawText != null ? rawText.trim() : "";
        String sharedSubject = rawSubject != null ? rawSubject.trim() : "";
        if (sharedText.isEmpty() && sharedSubject.isEmpty()) return;

        JSONObject payload = new JSONObject();
        try {
            payload.put("text", sharedText);
            if (!sharedSubject.isEmpty()) {
                payload.put("subject", sharedSubject);
            }
            payload.put("receivedAt", System.currentTimeMillis());
        } catch (JSONException ignored) {
            return;
        }

        synchronized (shareLock) {
            pendingShareJson = payload.toString();
        }

        // Prevent re-processing on activity recreation
        intent.removeExtra(Intent.EXTRA_TEXT);
        intent.removeExtra(Intent.EXTRA_SUBJECT);
        intent.setAction(Intent.ACTION_MAIN);

        if (dispatchImmediately && this.bridge != null && this.bridge.getWebView() != null) {
            final WebView wv = this.bridge.getWebView();
            wv.post(() -> wv.evaluateJavascript(
                "(function(){" +
                "if(window.__LEMON_SHARE_READY__ && window.LemonShareBridge && typeof window.LemonShareBridge.consumePendingShare==='function'){" +
                "var raw=window.LemonShareBridge.consumePendingShare();" +
                "if(raw){window.dispatchEvent(new CustomEvent('lemon-share-intent',{detail:raw}));}" +
                "}})();",
                null
            ));
        }
    }
}

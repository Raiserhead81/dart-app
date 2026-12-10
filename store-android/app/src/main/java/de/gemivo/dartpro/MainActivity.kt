package de.gemivo.dartpro

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.preference.PreferenceManager
import android.view.View
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import org.json.JSONObject

/**
 * DartPro (Play Store): WebView auf die Store-Website (hinter dem Cookie-Tor) plus
 * Google-Play-Billing. Die Seite spricht ueber window.DartProNative mit uns:
 *   getState()  -> {"premium":bool,"trial":bool,"trialEndsAt":ms,"price":"4,99 €"}
 *   purchase()  -> Play-Dialog fuer den Einmalkauf dartpro_premium
 *   restore()   -> Kauf wiederherstellen
 * und wir schicken jeden neuen Stand per window.__dartproLicense("<json>").
 * Lizenz: 7 Tage Testwoche ab erstem Start, danach freigeschaltet nur mit Kauf.
 */
class MainActivity : AppCompatActivity() {
    private lateinit var web: WebView
    private lateinit var billing: Billing
    private lateinit var prefs: android.content.SharedPreferences

    private val host: String get() = BuildConfig.STORE_HOST
    private val startUrl: String get() = "https://$host/?src=app"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = PreferenceManager.getDefaultSharedPreferences(this)
        if (!prefs.contains(KEY_FIRST_LAUNCH)) {
            // Testwoche beginnt mit der Installation (pro Geraet einmal, Kauf bleibt an das Play-Konto gebunden)
            val first = try { packageManager.getPackageInfo(packageName, 0).firstInstallTime } catch (e: Exception) { System.currentTimeMillis() }
            prefs.edit().putLong(KEY_FIRST_LAUNCH, first).apply()
        }

        // Tor-Cookie: nur die App kennt das Geheimnis (in der APK, nicht auf dem Server-Web)
        val cm = CookieManager.getInstance()
        cm.setAcceptCookie(true)
        cm.setCookie("https://$host", "dartpro_app=${BuildConfig.STORE_SECRET}; Path=/; Secure; Max-Age=315360000; SameSite=Lax")

        web = WebView(this)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_DEFAULT
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportMultipleWindows(false)
        }
        web.setBackgroundColor(0xFF0C1712.toInt())
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.isVerticalScrollBarEnabled = false
        web.isHorizontalScrollBarEnabled = false
        web.addJavascriptInterface(Bridge(), "DartProNative")
        web.webViewClient = object : WebViewClient() {
            // Alles auf unserem Host bleibt in der App, alles andere (Impressum, Play) in den Browser.
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                val u = req.url
                if (u.scheme == "https" && u.host == host) return false
                if (u.scheme == "about" && u.host == null && u.path == "blank") return false
                try { startActivity(Intent(Intent.ACTION_VIEW, u)); } catch (e: Exception) { }
                return true
            }

            override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? {
                // Blockschutz: kein Request raus ausser zu unserem Host (kein Tracker, keine Werbung)
                val u = req.url
                if (u.scheme == "https" && u.host == host) return null
                if (u.scheme == "data" || u.scheme == "blob" || u.scheme == "about") return null
                return WebResourceResponse("text/plain", "utf-8", 403, "Blocked", emptyMap(), java.io.ByteArrayInputStream(ByteArray(0)))
            }

            override fun onReceivedError(view: WebView, req: WebResourceRequest, err: android.webkit.WebResourceError) {
                if (req.isForMainFrame) showOffline()
            }

            override fun onReceivedHttpError(view: WebView, req: WebResourceRequest, resp: WebResourceResponse) {
                if (req.isForMainFrame && resp.statusCode >= 500) showOffline()
            }
        }

        setContentView(web)
        billing = Billing(this)
        if (savedInstanceState == null) web.loadUrl(startUrl) else web.restoreState(savedInstanceState)
    }

    /** Kein Netz: eigener Hinweis, keine Browser-Fehlerseite. Ein Tipp startet neu. */
    private fun showOffline() {
        val html = """<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport"content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>body{margin:0;min-height:100vh;background:#0c1712;color:#f3ecd9;font:17px/1.5 -apple-system,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:32px}
div{max-width:340px}h1{font-size:26px;margin:0 0 12px}p{color:#b9b2a0;margin:0 0 24px}button{min-height:48px;padding:0 28px;border:0;border-radius:12px;background:#c9ab72;color:#1c1a12;font:600 17px system-ui}</style></head>
<body><div><h1>Keine Verbindung</h1><p>DartPro braucht beim Start eine Internetverbindung.</p><button onclick="location.replace('$startUrl')">Erneut versuchen</button></div></body></html>"""
        web.loadDataWithBaseURL("https://$host/offline", html, "text/html", "utf-8", null)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onStart() {
        super.onStart()
        billing.connect()
    }

    override fun onResume() {
        super.onResume()
        billing.refresh()
    }

    override fun onDestroy() {
        billing.close()
        super.onDestroy()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        // Die Seite regelt "Zurueck" selbst (Routing/Navi); siehe shouldBack().
        // Die Seite antwortet mit "true" (JSON-Boolean), wenn sie sich selbst zurueck geblättert hat
        // (StartLeiste bleibt sichtbar, Spiel -> Start). Auf dem Start: App beenden. Den Webview-Verlauf
        // bewusst NICHT nutzen, sonst springt Zurueck auf dem Start in alte Tabs zurueck.
        web.evaluateJavascript("(function(){try{return !!window.__dartproBack?!!window.__dartproBack():false}catch(e){return false}})()") { r ->
            when {
                r == "true" -> Unit
                else -> super.onBackPressed()
            }
        }
    }

    // ---------------------------------------------------------------- Lizenz

    private fun stateJson(): String {
        val first = prefs.getLong(KEY_FIRST_LAUNCH, System.currentTimeMillis())
        val ends = first + TRIAL_DAYS * 86400000L
        val premium = prefs.getBoolean(KEY_PREMIUM, false)
        val trial = System.currentTimeMillis() < ends
        return JSONObject()
            .put("premium", premium)
            .put("trial", trial)
            .put("trialEndsAt", ends)
            .put("price", prefs.getString(KEY_PRICE, null) ?: JSONObject.NULL)
            .toString()
    }

    private fun pushState() {
        if (!::web.isInitialized || web.parent == null) return
        // JSONObject.quote liefert ein JS-Zeichenfolgen-Literal (escapte JSON als Text)
        web.evaluateJavascript("window.__dartproLicense&&window.__dartproLicense(${JSONObject.quote(stateJson())})", null)
    }

    inner class Bridge {
        @JavascriptInterface
        fun getState(): String = stateJson()

        @JavascriptInterface
        fun purchase() {
            runOnUiThread { billing.purchase() }
        }

        @JavascriptInterface
        fun restore() {
            runOnUiThread { billing.restore() }
        }

        @JavascriptInterface
        fun openUrl(url: String) {
            try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (e: Exception) { }
        }
    }

    // -------------------------------------------------------------- Billing

    inner class Billing(private val act: MainActivity) : PurchasesUpdatedListener {
        private var client: BillingClient? = null
        private var product: ProductDetails? = null
        private var pending = false

        fun connect() {
            if (client != null) return
            val c = BillingClient.newBuilder(act).setListener(this).enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()).build()
            client = c
            c.startConnection(object : BillingClientStateListener {
                override fun onBillingSetupFinished(r: BillingResult) {
                    if (r.responseCode != BillingClient.BillingResponseCode.OK) return
                    queryProduct()
                    refresh()
                }
                override fun onBillingServiceDisconnected() { }
            })
        }

        private fun queryProduct() {
            val c = client ?: return
            c.queryProductDetailsAsync(
                QueryProductDetailsParams.newBuilder().setProductList(listOf(QueryProductDetailsParams.Product.newBuilder().setProductId(BuildConfig.PREMIUM_PRODUCT).setProductType(BillingClient.ProductType.INAPP).build())).build()
            ) { r, list ->
                if (r.responseCode != BillingClient.BillingResponseCode.OK || list.isNullOrEmpty()) return@queryProductDetailsAsync
                product = list[0]
                act.prefs.edit().putString(KEY_PRICE, list[0].oneTimePurchaseOfferDetails?.formattedPrice).apply()
                act.runOnUiThread { act.pushState() }
            }
        }

        /** Kaufstand pruefen (Start, Resume, nach Kauf): der Play-Konto-Stand ist die Wahrheit. */
        fun refresh() {
            val c = client ?: return
            if (!c.isReady) return
            c.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build()) { r, purchases ->
                if (r.responseCode != BillingClient.BillingResponseCode.OK) return@queryPurchasesAsync
                val owned = purchases.any { p -> p.purchaseState == Purchase.PurchaseState.PURCHASED && p.products.contains(BuildConfig.PREMIUM_PRODUCT) }
                // nicht abgeschlossene Kaufs sofort fertigstellen
                for (p in purchases) {
                    if (p.purchaseState == Purchase.PurchaseState.PURCHASED && !p.isAcknowledged) {
                        c.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.purchaseToken).build()) { }
                    }
                }
                val changed = owned != act.prefs.getBoolean(KEY_PREMIUM, false)
                if (owned && changed) act.prefs.edit().putBoolean(KEY_PREMIUM, true).apply()
                if (act.prefs.getBoolean(KEY_PREMIUM, false) && !owned) {
                    // Kauf zurueckerstattet/entfernt: Sperre wieder aktiv
                    act.prefs.edit().putBoolean(KEY_PREMIUM, false).apply()
                }
                act.runOnUiThread { act.pushState() }
            }
        }

        fun purchase() {
            val p = product ?: run { act.toast("Google Play ist gerade nicht erreichbar. Bitte spaeter noch einmal."); return }
            if (pending) return
            pending = true
            val res = client?.launchBillingFlow(act, BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(p).build())).build())
            if (res == null || res.responseCode != BillingClient.BillingResponseCode.OK) {
                // kein Rueckruf vom Play-Dialog -> Sperre wieder loesen, sonst bleibt der Knopf tot
                pending = false
                act.toast("Kauf nicht moeglich (Google Play). Bitte spaeter noch einmal.")
            }
        }

        fun restore() {
            refresh()
            act.toast("Kauf wird wiederhergestellt ...")
        }

        override fun onPurchasesUpdated(r: BillingResult, purchases: MutableList<Purchase>?) {
            pending = false
            if (r.responseCode == BillingClient.BillingResponseCode.OK && !purchases.isNullOrEmpty()) {
                refresh()
            } else if (r.responseCode == BillingClient.BillingResponseCode.USER_CANCELED) {
                act.toast("Kein Kauf abgeschlossen.")
            } else if (r.responseCode != BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED && r.responseCode != BillingClient.BillingResponseCode.SERVICE_DISCONNECTED && r.responseCode != BillingClient.BillingResponseCode.NETWORK_ERROR) {
                act.toast("Kauf nicht moeglich (Google Play). Bitte spaeter noch einmal.")
            }
        }

        fun close() {
            try { client?.endConnection() } catch (e: Exception) { }
            client = null
        }
    }

    private fun toast(msg: String) {
        runOnUiThread { android.widget.Toast.makeText(this, msg, android.widget.Toast.LENGTH_SHORT).show() }
    }

    companion object {
        private const val TRIAL_DAYS = 7
        private const val KEY_FIRST_LAUNCH = "first_launch"
        private const val KEY_PREMIUM = "premium_owned"
        private const val KEY_PRICE = "price_label"
    }
}

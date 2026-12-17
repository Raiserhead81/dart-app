package de.gemivo.dartpro

import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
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
import com.google.android.play.core.review.ReviewManagerFactory
import org.json.JSONObject

/**
 * DartPro (Play Store): WebView auf die Store-Website (hinter dem Cookie-Tor) plus
 * Google-Play-Billing. Die Seite spricht ueber window.DartProNative mit uns:
 *   getState()      -> {"premium":bool,"trial":bool,"trialEndsAt":ms,"price":"4,99 €"}
 *   purchase()      -> Play-Dialog fuer den Einmalkauf dartpro_premium (nur in der Gratis-Variante APP_IS_PAID=false)
 *   restore()       -> Kauf wiederherstellen
 *   setTheme(mode)  -> "light" | "dark" fuer Systemleisten & Hintergrund
 *   matchFinished() -> Spiel beendet: sporessamer Play-Review-Prompt (native entscheidet)
 * und wir schicken jeden neuen Stand per window.__dartproLicense("<json>").
 * Lizenz: 7 Tage Testwoche ab erstem Start, danach freigeschaltet nur mit Kauf.
 */
class MainActivity : AppCompatActivity() {
    private lateinit var root: FrameLayout
    private lateinit var web: WebView
    private lateinit var billing: Billing
    private lateinit var prefs: SharedPreferences

    private val host: String get() = BuildConfig.STORE_HOST
    private val startUrl: String get() = "https://$host/?src=app"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = getSharedPreferences("${packageName}_preferences", MODE_PRIVATE)
        if (!prefs.contains(KEY_FIRST_LAUNCH)) {
            // Testwoche beginnt mit der Installation (pro Geraet einmal, Kauf bleibt an das Play-Konto gebunden)
            val first = try { packageManager.getPackageInfo(packageName, 0).firstInstallTime } catch (e: Exception) { System.currentTimeMillis() }
            prefs.edit().putLong(KEY_FIRST_LAUNCH, first).apply()
        }

        // Edge-to-Edge fuer Android 15/16 (targetSdk 36) sauber mit Display-Cutout & System-Insets
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }

        // Tor-Cookie: nur die App kennt das Geheimnis (in der APK, nicht auf dem Server-Web)
        val cm = CookieManager.getInstance()
        cm.setAcceptCookie(true)
        cm.setCookie("https://$host", "dartpro_app=${BuildConfig.STORE_SECRET}; Path=/; Secure; Max-Age=315360000; SameSite=Lax")
        cm.flush()

        root = FrameLayout(this)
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
                try { startActivity(Intent(Intent.ACTION_VIEW, u)) } catch (e: Exception) { }
                return true
            }

            override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? {
                // Blockschutz: kein Request raus ausser zu unserem Host (kein Tracker, keine Werbung)
                val u = req.url
                if (u.scheme == "https" && u.host == host) return fromAssets(u)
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

        // KAY 17.12.: 100 % OFFLINE - die komplette App (inkl. Caller-Clips) steckt in der APK.
        // Ein evtl. alter Service Worker bekommt dieselben Dateien.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            android.webkit.ServiceWorkerController.getInstance().setServiceWorkerClient(object : android.webkit.ServiceWorkerClient() {
                override fun shouldInterceptRequest(req: WebResourceRequest): WebResourceResponse? {
                    val u = req.url
                    return if (u.scheme == "https" && u.host == host) fromAssets(u) else null
                }
            })
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        root.addView(web, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }

        setContentView(root)
        applyTheme(prefs.getString(KEY_THEME, "dark") == "light")
        ViewCompat.requestApplyInsets(root)

        // Moderne Zurueck-Steuerung (Android 16 / targetSdk 36): erst Web-Routing fragen, sonst App schliessen
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("(function(){try{return !!window.__dartproBack?!!window.__dartproBack():false}catch(e){return false}})()") { r ->
                    if (r != "true") {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                        isEnabled = true
                    }
                }
            }
        })

        billing = Billing(this)
        if (savedInstanceState == null) web.loadUrl(startUrl) else web.restoreState(savedInstanceState)
    }

    /** Liefert https://<host>/<pfad> aus assets/www (offline). Unbekannte Pfade ohne Endung = App-Route. */
    private fun fromAssets(u: Uri): WebResourceResponse {
        var p = u.path ?: "/"
        if (p.isEmpty() || p == "/") p = "/index.html"
        val headers = mapOf("Cache-Control" to "no-cache")
        if (p.contains("..")) return notFound()
        return try {
            WebResourceResponse(mimeOf(p), if (isText(p)) "utf-8" else null, 200, "OK", headers, assets.open("www$p"))
        } catch (e: java.io.IOException) {
            if (!p.substringAfterLast('/').contains('.')) {
                try { return WebResourceResponse("text/html", "utf-8", 200, "OK", headers, assets.open("www/index.html")) } catch (e2: java.io.IOException) { }
            }
            notFound()
        }
    }

    private fun notFound() = WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), java.io.ByteArrayInputStream(ByteArray(0)))

    private fun isText(p: String) = mimeOf(p).let { it.startsWith("text/") || it == "application/json" }

    private fun mimeOf(p: String): String = when (p.substringAfterLast('.', "").lowercase()) {
        "html" -> "text/html"; "js", "mjs" -> "text/javascript"; "css" -> "text/css"
        "json" -> "application/json"; "webmanifest" -> "application/manifest+json"
        "mp3" -> "audio/mpeg"; "wav" -> "audio/wav"; "ogg" -> "audio/ogg"; "m4a" -> "audio/mp4"
        "png" -> "image/png"; "jpg", "jpeg" -> "image/jpeg"; "svg" -> "image/svg+xml"; "webp" -> "image/webp"; "ico" -> "image/x-icon"
        "woff2" -> "font/woff2"; "woff" -> "font/woff"
        else -> "text/plain"
    }

    private fun applyTheme(light: Boolean) {
        val bg = if (light) COLOR_LIGHT_BG else COLOR_DARK_BG
        root.setBackgroundColor(bg)
        web.setBackgroundColor(bg)
        @Suppress("DEPRECATION")
        window.statusBarColor = bg
        @Suppress("DEPRECATION")
        window.navigationBarColor = bg
        val ctl = WindowInsetsControllerCompat(window, root)
        ctl.isAppearanceLightStatusBars = light
        ctl.isAppearanceLightNavigationBars = light
    }

    private fun isDe(): Boolean = java.util.Locale.getDefault().language.equals("de", ignoreCase = true)

    private fun t(de: String, en: String): String = if (isDe()) de else en

    /** Kein Netz: eigener Hinweis, keine Browser-Fehlerseite. Ein Tipp startet neu. */
    private fun showOffline() {
        val lang = if (isDe()) "de" else "en"
        val title = t("Fehler beim Start", "Startup error")
        val body = t("DartPro konnte nicht starten. Bitte erneut versuchen.", "DartPro could not start. Please try again.")
        val retry = t("Erneut versuchen", "Try again")
        val html = """<!doctype html><html lang="$lang"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>body{margin:0;min-height:100vh;background:#141719;color:#f4f4f2;font:17px/1.5 -apple-system,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:32px}
div{max-width:340px}h1{font-size:26px;margin:0 0 12px}p{color:#a5aaae;margin:0 0 24px}button{min-height:48px;padding:0 28px;border:0;border-radius:12px;background:#f4f4f2;color:#141719;font:600 17px system-ui}</style></head>
<body><div><h1>$title</h1><p>$body</p><button onclick="location.replace('$startUrl')">$retry</button></div></body></html>"""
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

    // ---------------------------------------------------------------- Lizenz

    private fun stateJson(): String {
        val first = prefs.getLong(KEY_FIRST_LAUNCH, System.currentTimeMillis())
        val ends = first + TRIAL_DAYS * 86400000L
        // Kostenpflichtige Play-App: alles dauerhaft frei, keine Testwoche, kein In-App-Kauf.
        val premium = BuildConfig.APP_IS_PAID || prefs.getBoolean(KEY_PREMIUM, false)
        val trial = BuildConfig.APP_IS_PAID || System.currentTimeMillis() < ends
        return JSONObject()
            .put("premium", premium)
            .put("trial", trial)
            .put("trialEndsAt", ends)
            .put("price", prefs.getString(KEY_PRICE, null) ?: JSONObject.NULL)
            .toString()
    }

    private fun pushState() {
        if (!::web.isInitialized || web.parent == null) return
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
        fun setTheme(mode: String) {
            val light = mode == "light"
            prefs.edit().putString(KEY_THEME, if (light) "light" else "dark").apply()
            runOnUiThread { applyTheme(light) }
        }

        @JavascriptInterface
        fun matchFinished() {
            runOnUiThread { maybeAskForReview() }
        }

        @JavascriptInterface
        fun openUrl(url: String) {
            try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (e: Exception) { }
        }
    }

    // ------------------------------------------------------ Play-Review-Prompt
    // Nur nach dem 2., 6. und 15. beendeten Spiel und fruehestens 90 Tage nach der letzten Frage.
    // Google drosselt zusaetzlich selbst (etwa 1x pro 120 Tage je Konto).
    private fun maybeAskForReview() {
        val played = prefs.getInt(KEY_MATCHES, 0) + 1
        prefs.edit().putInt(KEY_MATCHES, played).apply()
        val last = prefs.getLong(KEY_REVIEW_ASKED, 0L)
        if (played !in REVIEW_AT || System.currentTimeMillis() - last < REVIEW_COOLDOWN_MS) return
        val manager = ReviewManagerFactory.create(this)
        manager.requestReviewFlow().addOnCompleteListener { task ->
            if (!task.isSuccessful) return@addOnCompleteListener
            prefs.edit().putLong(KEY_REVIEW_ASKED, System.currentTimeMillis()).apply()
            runOnUiThread {
                try { manager.launchReviewFlow(this@MainActivity, task.result) } catch (e: Exception) { /* egal */ }
            }
        }
    }

    // -------------------------------------------------------------- Billing

    inner class Billing(private val act: MainActivity) : PurchasesUpdatedListener {
        private var client: BillingClient? = null
        private var product: ProductDetails? = null
        private var pending = false
        private var connecting = false

        fun connect(onReady: (() -> Unit)? = null) {
            val existing = client
            if (existing != null && existing.isReady) {
                onReady?.invoke()
                return
            }
            if (connecting) return
            connecting = true
            val c = existing ?: BillingClient.newBuilder(act)
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .enableAutoServiceReconnection()
                .build()
            client = c
            c.startConnection(object : BillingClientStateListener {
                override fun onBillingSetupFinished(r: BillingResult) {
                    connecting = false
                    if (r.responseCode != BillingClient.BillingResponseCode.OK) return
                    queryProduct()
                    refresh()
                    onReady?.invoke()
                }
                override fun onBillingServiceDisconnected() {
                    connecting = false
                }
            })
        }

        private fun queryProduct() {
            val c = client ?: return
            if (!c.isReady) return
            c.queryProductDetailsAsync(
                QueryProductDetailsParams.newBuilder().setProductList(
                    listOf(
                        QueryProductDetailsParams.Product.newBuilder()
                            .setProductId(BuildConfig.PREMIUM_PRODUCT)
                            .setProductType(BillingClient.ProductType.INAPP)
                            .build()
                    )
                ).build()
            ) { r, res ->
                val list = res.productDetailsList
                if (r.responseCode != BillingClient.BillingResponseCode.OK || list.isNullOrEmpty()) return@queryProductDetailsAsync
                product = list[0]
                act.prefs.edit().putString(KEY_PRICE, list[0].oneTimePurchaseOfferDetails?.formattedPrice).apply()
                act.runOnUiThread { act.pushState() }
            }
        }

        /** Kaufstand pruefen (Start, Resume, nach Kauf): der Play-Konto-Stand ist die Wahrheit. */
        fun refresh() {
            val c = client
            if (c == null || !c.isReady) {
                connect()
                return
            }
            c.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build()) { r, purchases ->
                if (r.responseCode != BillingClient.BillingResponseCode.OK) return@queryPurchasesAsync
                val owned = purchases.any { p -> p.purchaseState == Purchase.PurchaseState.PURCHASED && p.products.contains(BuildConfig.PREMIUM_PRODUCT) }
                for (p in purchases) {
                    if (p.purchaseState == Purchase.PurchaseState.PURCHASED && !p.isAcknowledged) {
                        c.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.purchaseToken).build()) { }
                    }
                }
                val changed = owned != act.prefs.getBoolean(KEY_PREMIUM, false)
                if (owned && changed) act.prefs.edit().putBoolean(KEY_PREMIUM, true).apply()
                if (act.prefs.getBoolean(KEY_PREMIUM, false) && !owned) {
                    act.prefs.edit().putBoolean(KEY_PREMIUM, false).apply()
                }
                act.runOnUiThread { act.pushState() }
            }
        }

        fun purchase() {
            val c = client
            if (c == null || !c.isReady) {
                connect()
                act.toast(act.t("Google Play wird verbunden. Bitte gleich noch einmal tippen.", "Connecting to Google Play. Please tap again in a moment."))
                return
            }
            val p = product ?: run {
                queryProduct()
                act.toast(act.t("Google Play ist gerade nicht erreichbar. Bitte später noch einmal.", "Google Play is currently unavailable. Please try again later."))
                return
            }
            if (pending) return
            pending = true
            val res = c.launchBillingFlow(
                act,
                BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(
                        listOf(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(p).build())
                    ).build()
            )
            if (res.responseCode != BillingClient.BillingResponseCode.OK) {
                pending = false
                act.toast(act.t("Kauf nicht möglich (Google Play). Bitte später noch einmal.", "Purchase unavailable (Google Play). Please try again later."))
            }
        }

        fun restore() {
            refresh()
            act.toast(act.t("Kauf wird wiederhergestellt ...", "Restoring purchase ..."))
        }

        override fun onPurchasesUpdated(r: BillingResult, purchases: MutableList<Purchase>?) {
            pending = false
            if (r.responseCode == BillingClient.BillingResponseCode.OK && !purchases.isNullOrEmpty()) {
                refresh()
            } else if (r.responseCode == BillingClient.BillingResponseCode.USER_CANCELED) {
                act.toast(act.t("Kein Kauf abgeschlossen.", "Purchase canceled."))
            } else if (r.responseCode != BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED && r.responseCode != BillingClient.BillingResponseCode.SERVICE_DISCONNECTED && r.responseCode != BillingClient.BillingResponseCode.NETWORK_ERROR) {
                act.toast(act.t("Kauf nicht möglich (Google Play). Bitte später noch einmal.", "Purchase unavailable (Google Play). Please try again later."))
            }
        }

        fun close() {
            try { client?.endConnection() } catch (e: Exception) { }
            client = null
            connecting = false
        }
    }

    private fun toast(msg: String) {
        runOnUiThread { android.widget.Toast.makeText(this, msg, android.widget.Toast.LENGTH_SHORT).show() }
    }

    companion object {
        private const val TRIAL_DAYS = 7
        private const val KEY_MATCHES = "matches_finished"
        private const val KEY_REVIEW_ASKED = "review_asked_at"
        private val REVIEW_AT = setOf(2, 6, 15)
        private const val REVIEW_COOLDOWN_MS = 90L * 86400000L
        private const val KEY_FIRST_LAUNCH = "first_launch"
        private const val KEY_PREMIUM = "premium_owned"
        private const val KEY_PRICE = "price_label"
        private const val KEY_THEME = "ui_theme"
        private const val COLOR_DARK_BG = 0xFF141719.toInt()
        private const val COLOR_LIGHT_BG = 0xFFF6F1E4.toInt()
    }
}

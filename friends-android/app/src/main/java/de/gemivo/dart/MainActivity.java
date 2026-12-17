package de.gemivo.dart;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    static { android.webkit.WebView.setWebContentsDebuggingEnabled(true); } // KAY: Diagnose via adb
    private WebView web;
    private android.widget.FrameLayout root;
    static final int DUNKEL = 0xFF141719, HELL = 0xFFF5F7FA; // KAY 12.12.: Navy-Design (vorher Gruen/Creme)

    // KAY 05.12.: Hell/Dunkel aus der Web-App -> Rand, Aussparung, Leisten mitfaerben (wird gemerkt)
    private int themeFarbe() {
        return "light".equals(getSharedPreferences("dartpro", MODE_PRIVATE).getString("theme", "dark")) ? HELL : DUNKEL;
    }
    private void faerben(int c) {
        if (root != null) root.setBackgroundColor(c);
        if (web != null) web.setBackgroundColor(c);
        getWindow().getDecorView().setBackgroundColor(c);
        if (android.os.Build.VERSION.SDK_INT >= 21) {
            getWindow().setStatusBarColor(c);
            getWindow().setNavigationBarColor(c);
        }
        // Helle Leiste -> dunkle Symbole, dunkle Leiste -> helle Symbole
        if (android.os.Build.VERSION.SDK_INT >= 23) {
            android.view.View d = getWindow().getDecorView();
            int f = d.getSystemUiVisibility();
            int light = android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (android.os.Build.VERSION.SDK_INT >= 26 ? android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
            d.setSystemUiVisibility(c == HELL ? (f | light) : (f & ~light));
        }
    }
    public class Bruecke {
        @android.webkit.JavascriptInterface
        public void setTheme(String t) {
            getSharedPreferences("dartpro", MODE_PRIVATE).edit().putString("theme", "light".equals(t) ? "light" : "dark").apply();
            runOnUiThread(() -> faerben(themeFarbe()));
        }
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        // KAY 17.12.: 100 % OFFLINE. Alles unter https://dart.gemivo.de kommt aus der APK (assets/www),
        // nur /api/ (Sync/Online) geht ins Netz. Gleiche Adresse -> Statistik/laufendes Spiel bleiben erhalten.
        web.setWebViewClient(new WebViewClient() {
            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(WebView v, android.webkit.WebResourceRequest r) {
                return ausApp(r.getUrl());
            }
        });
        if (android.os.Build.VERSION.SDK_INT >= 24) {
            android.webkit.ServiceWorkerController.getInstance().setServiceWorkerClient(new android.webkit.ServiceWorkerClient() {
                @Override
                public android.webkit.WebResourceResponse shouldInterceptRequest(android.webkit.WebResourceRequest r) {
                    return ausApp(r.getUrl());
                }
            });
        }
        web.addJavascriptInterface(new Bruecke(), "DartProNative");
        web.setWebChromeClient(new android.webkit.WebChromeClient() {
            @Override
            public boolean onJsConfirm(android.webkit.WebView view, String url, String message, final android.webkit.JsResult result) {
                new android.app.AlertDialog.Builder(MainActivity.this)
                    .setMessage(message)
                    .setPositiveButton("Ja", (d, w) -> result.confirm())
                    .setNegativeButton("Nein", (d, w) -> result.cancel())
                    .setOnCancelListener(d -> result.cancel())
                    .show();
                return true;
            }

            @Override
            public void onPermissionRequest(final android.webkit.PermissionRequest request) {
                // Kamera fuer den DartPro-Kamera-Assistenten freigeben (dauerhaft)
                runOnUiThread(() -> request.grant(request.getResources()));
            }
        });
        if (b != null) web.restoreState(b);
        else { web.clearCache(true); web.loadUrl("https://dart.gemivo.de/"); } // kommt aus der APK, nicht vom Server
        web.setBackgroundColor(0xFF141719); // KAY 05.12.: App-Gruen statt Weiss/Schwarz beim Laden
        // KAY 05.12.: bis in die Kamera-Aussparung zeichnen; Aussparung = gruenes Polster statt schwarzem Streifen
        root = new android.widget.FrameLayout(this);
        root.setBackgroundColor(0xFF141719);
        root.addView(web, new android.widget.FrameLayout.LayoutParams(-1, -1));
        if (android.os.Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.view.DisplayCutout dc = insets.getDisplayCutout();
                int top = dc != null ? dc.getSafeInsetTop() : 0;
                v.setPadding(0, top, 0, 0);
                return insets;
            });
        }
        setContentView(root);
        // KAY 05.12.: Kamera-Notch/Statusleisten-Bereich in App-Gruen statt schwarzem Streifen
        getWindow().getDecorView().setBackgroundColor(0xFF141719);
        if (android.os.Build.VERSION.SDK_INT >= 21) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            getWindow().setStatusBarColor(0xFF141719);
            getWindow().setNavigationBarColor(0xFF141719);
        }
        faerben(themeFarbe());
        // KAY: Kamera-Laufzeitberechtigung fuer den Kamera-Assistenten anfragen
        if (checkSelfPermission(android.Manifest.permission.CAMERA) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{android.Manifest.permission.CAMERA}, 1);
        }
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN, WindowManager.LayoutParams.FLAG_FULLSCREEN);
    }

    static final String HOST = "dart.gemivo.de";
    private android.webkit.WebResourceResponse ausApp(android.net.Uri u) {
        if (u == null || !"https".equals(u.getScheme()) || !HOST.equals(u.getHost())) return null;
        String p = u.getPath();
        if (p == null || p.isEmpty() || p.equals("/")) p = "/index.html";
        if (p.startsWith("/api/") || p.startsWith("/download/")) return null; // Netz (nur Sync/Online)
        if (p.contains("..")) return leer(404);
        java.util.Map<String, String> h = new java.util.HashMap<>();
        h.put("Cache-Control", "no-cache");
        h.put("Access-Control-Allow-Origin", "*");
        try {
            java.io.InputStream in = getAssets().open("www" + p);
            return new android.webkit.WebResourceResponse(mime(p), mime(p).startsWith("text") || p.endsWith(".js") || p.endsWith(".json") ? "utf-8" : null, 200, "OK", h, in);
        } catch (java.io.IOException e) {
            // Unbekannter Pfad ohne Endung = App-Route -> index.html
            if (!p.substring(p.lastIndexOf('/') + 1).contains(".")) {
                try { return new android.webkit.WebResourceResponse("text/html", "utf-8", 200, "OK", h, getAssets().open("www/index.html")); } catch (java.io.IOException e2) { }
            }
            return leer(404);
        }
    }
    private static android.webkit.WebResourceResponse leer(int code) {
        return new android.webkit.WebResourceResponse("text/plain", "utf-8", code, "Not Found", new java.util.HashMap<>(), new java.io.ByteArrayInputStream(new byte[0]));
    }
    private static String mime(String p) {
        String x = p.substring(p.lastIndexOf('.') + 1).toLowerCase();
        switch (x) {
            case "html": return "text/html"; case "js": case "mjs": return "text/javascript"; case "css": return "text/css";
            case "json": return "application/json"; case "webmanifest": return "application/manifest+json";
            case "mp3": return "audio/mpeg"; case "wav": return "audio/wav"; case "ogg": return "audio/ogg"; case "m4a": return "audio/mp4";
            case "png": return "image/png"; case "jpg": case "jpeg": return "image/jpeg"; case "svg": return "image/svg+xml"; case "webp": return "image/webp"; case "ico": return "image/x-icon";
            case "woff2": return "font/woff2"; case "woff": return "font/woff"; case "txt": case "": return "text/plain";
            default: return p.endsWith("/VERSION") ? "text/plain" : "application/octet-stream";
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    private void hideSystemUi() {
        web.setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    public void onBackPressed() {
        if (web != null) {
            web.evaluateJavascript("window.__dartproBack ? window.__dartproBack() : false", v -> {
                if (!"true".equals(v)) runOnUiThread(() -> MainActivity.super.onBackPressed());
            });
        } else {
            super.onBackPressed();
        }
    }
}

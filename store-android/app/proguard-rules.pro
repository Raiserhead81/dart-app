# DartPro R8/ProGuard-Regeln: WebView-Bridge (@JavascriptInterface) schuetzen
-keepattributes *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class de.gemivo.dartpro.MainActivity$Bridge { *; }

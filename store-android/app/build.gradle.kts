plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// DartPro PLAY-STORE-App: WebView auf dart-store.gemivo.de + Play-Billing (Einmalkauf
// dartpro_premium) + 7 Tage Testwoche. Geheimnisse (Signatur, Cookie) liegen in
// dartpro-store.jks/.pass und config.json - beide in .gitignore NICHT im Repo.
val keystoreFile = rootProject.file("dartpro-store.jks")
val passFile = rootProject.file("dartpro-store.pass")
val keystorePass: String = if (passFile.exists()) passFile.readText().trim() else ""
val cookieSecret: String = Regex("\"cookieSecret\"\\s*:\\s*\"([^\"]+)\"").find(rootProject.file("config.json").readText())!!.groupValues[1]

android {
    namespace = "de.gemivo.dartpro"
    compileSdk = 36
    buildFeatures { buildConfig = true }

    defaultConfig {
        applicationId = "de.gemivo.dartpro"
        minSdk = 26
        targetSdk = 36
        versionCode = 10
        versionName = "1.3.3"
        buildConfigField("String", "STORE_HOST", "\"dart-store.gemivo.de\"")
        buildConfigField("String", "STORE_SECRET", "\"" + cookieSecret + "\"")
        buildConfigField("String", "PREMIUM_PRODUCT", "\"dartpro_premium\"")
        // true = kostenpflichtige App im Play Store: kein Trial, kein In-App-Kauf
        buildConfigField("boolean", "APP_IS_PAID", "true")
    }

    signingConfigs {
        if (keystoreFile.exists() && keystorePass.isNotEmpty()) {
            create("release") {
                storeFile = keystoreFile
                storePassword = keystorePass
                keyAlias = "dartpro"
                keyPassword = keystorePass
            }
        }
    }

    // KAY 17.12.: Offline-Web (bin/build-store.mjs + bin/build-app.mjs store) liegt als assets/www in der APK
    sourceSets { getByName("main") { assets.srcDirs("../../build/store/www-assets") } }
    androidResources { noCompress += listOf("mp3") }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            if (keystoreFile.exists() && keystorePass.isNotEmpty()) signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.android.billingclient:billing-ktx:8.3.0")
    implementation("com.google.android.play:review-ktx:2.0.2")
}

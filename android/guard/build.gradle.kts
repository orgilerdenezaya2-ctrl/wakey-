plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
// Wakey Guard: small add-on app. Holds the Accessibility part (blocks the power menu while a Wakey alarm rings),
// kept separate so the main app never gets blocked by Play Protect.
android {
    namespace = "app.wakey.guard"
    compileSdk = 34
    defaultConfig {
        applicationId = "app.wakey.guard"
        minSdk = 26
        targetSdk = 34
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
    }
    signingConfigs {
        create("wakey") {
            storeFile = file("../wakey.jks")
            storePassword = "wakeywakey"
            keyAlias = "wakey"
            keyPassword = "wakeywakey"
        }
    }
    buildTypes { release { isMinifyEnabled = false; signingConfig = signingConfigs.getByName("wakey") } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}

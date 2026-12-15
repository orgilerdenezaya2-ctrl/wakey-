plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
android {
    namespace = "app.wakey"
    compileSdk = 34
    defaultConfig {
        applicationId = "app.wakey"
        minSdk = 26
        targetSdk = 34
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
        // Fingerprint of the native (Kotlin/Android) part: web-only updates are applied only when it matches.
        buildConfigField("String", "NATIVE_HASH", "\"" + (System.getenv("NATIVE_HASH") ?: "dev") + "\"")
    }
    signingConfigs {
        create("wakey") {
            storeFile = file("../wakey.jks")
            storePassword = "wakeywakey"
            keyAlias = "wakey"
            keyPassword = "wakeywakey"
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("wakey")
        }
    }
    buildFeatures { buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
    androidResources { noCompress += listOf("task", "wasm", "bin", "json", "mjs") }
}
dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.webkit:webkit:1.11.0")
}

plugins {
    id("com.android.application")
}

// The screen and the scoring come from the shared code in /src, so all versions of Bad Day agree.
val sharedCode = tasks.register<Sync>("sharedCode") {
    from(rootDir.resolve("../src")) {
        include("address.js", "conditions.js", "local.js", "page.js", "phone.js", "report.js", "score.js", "spoil.js", "ui.js")
    }
    into(layout.buildDirectory.dir("shared/src"))
}

android {
    namespace = "com.techwithhanish.badday"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.techwithhanish.badday"
        minSdk = 29
        targetSdk = 36
        versionCode = 300
        versionName = "0.3.0"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("shared"))
}

tasks.named("preBuild") { dependsOn(sharedCode) }

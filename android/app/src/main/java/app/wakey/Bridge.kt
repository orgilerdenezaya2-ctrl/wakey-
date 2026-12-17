package app.wakey

import android.app.AlarmManager
import android.app.NotificationManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.webkit.JavascriptInterface
import org.json.JSONObject

/** Methods the web app calls as window.WakeyNative.* */
class Bridge(private val a: MainActivity) {
    private val c get() = a.applicationContext

    @JavascriptInterface fun isNative() = true
    /** The web app started fine (an update that never says this is rolled back). */
    @JavascriptInterface fun ready() { a.jsReady = true; a.hideSplash() }
    @JavascriptInterface fun appVersion(): String = JSONObject().put("app", BuildConfig.VERSION_CODE).put("web", Updater.webBuild(c)).put("name", BuildConfig.VERSION_NAME).toString()
    @JavascriptInterface fun checkUpdate(force: Boolean) = Updater.check(c, force) { a.toJs("window.wakeyUpdate && window.wakeyUpdate($it)") }
    @JavascriptInterface fun installApk() = Updater.installApk(a) { a.toJs("window.wakeyApk && window.wakeyApk(${JSONObject.quote(it)})") }
    @JavascriptInterface fun reloadApp() { a.runOnUiThread { a.web.reload() } }
    @JavascriptInterface fun videoBegin(name: String, mime: String) = Videos.begin(c, name, mime)
    @JavascriptInterface fun videoChunk(b64: String) = Videos.chunk(b64)
    @JavascriptInterface fun videoEnd(): String = Videos.end(c)
    @JavascriptInterface fun setAlarms(json: String) = Alarms.save(c, json)
    @JavascriptInterface fun setChecks(json: String) = Alarms.saveChecks(c, json)
    @JavascriptInterface fun setSettings(json: String) { Alarms.prefs(c).edit().putString("settings", json).apply() }
    @JavascriptInterface fun updateWidgets(json: String) { Alarms.prefs(c).edit().putString("widget", json).apply(); Widgets.updateAll(c) }
    @JavascriptInterface fun ringStart(sound: String, quick: Boolean) { RingService.start(c, sound, quick, "") }
    @JavascriptInterface fun ringMute(on: Boolean) = RingService.send(c, "mute", on)
    @JavascriptInterface fun ringStop() = RingService.send(c, "stop")
    @JavascriptInterface fun isRinging() = RingService.ringing
    @JavascriptInterface fun setLock(on: Boolean) {
        // Remembered on disk: if the phone is switched off during an alarm, it rings again after restart.
        val p = Alarms.prefs(c); if (on != p.getBoolean("sessionActive", false)) p.edit().putBoolean("sessionActive", on).putLong("sessionSince", System.currentTimeMillis()).apply()
        GuardLink.tell(c, on)
        a.setLocked(on)
    }
    /** true once after the phone restarted (or the power menu was used) during an alarm. */
    @JavascriptInterface fun takeEscape(): String {
        val p = Alarms.prefs(c); val r = when { p.getBoolean("rebooted", false) -> "reboot"; p.getBoolean("triedPowerOff", false) -> "power"; else -> "" }
        if (r.isNotEmpty()) p.edit().remove("rebooted").remove("triedPowerOff").apply()
        return r
    }

    /** The alarm that opened the app ("" if none). Only counts if it fired in the last 30 minutes. */
    @JavascriptInterface fun takeLaunchAlarm(): String {
        val p = Alarms.prefs(c); val id = p.getString("launchAlarm", "") ?: ""
        val at = p.getLong("launchAt", 0)
        p.edit().remove("launchAlarm").apply()
        return if (id.isNotEmpty() && System.currentTimeMillis() - at < 30 * 60 * 1000) id else ""
    }

    @JavascriptInterface fun setupStatus(): String {
        val nm = c.getSystemService(NotificationManager::class.java)
        val pm = c.getSystemService(PowerManager::class.java)
        return JSONObject()
            .put("notifications", nm.areNotificationsEnabled())
            .put("exact", Alarms.canExact(c))
            .put("fullscreen", if (Build.VERSION.SDK_INT >= 34) nm.canUseFullScreenIntent() else true)
            .put("battery", pm.isIgnoringBatteryOptimizations(c.packageName))
            .put("guard", GuardLink.installed(c) && GuardLink.enabled(c))
            .put("guardInstalled", GuardLink.installed(c))
            .toString()
    }

    @JavascriptInterface fun openSetup(what: String) {
        val pkg = Uri.parse("package:" + c.packageName)
        val i = when (what) {
            "exact" -> if (Build.VERSION.SDK_INT >= 31) Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkg) else null
            "fullscreen" -> if (Build.VERSION.SDK_INT >= 34) Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, pkg) else null
            "battery" -> Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, pkg)
            "guard" -> if (GuardLink.installed(c)) Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
                else Intent(Intent.ACTION_VIEW, Uri.parse("https://github.com/orgilerdenezaya2-ctrl/wakey-/releases/latest/download/wakey-guard.apk"))
            else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg)
        } ?: Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg)
        try { a.startActivity(i) } catch (e: Exception) { try { a.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg)) } catch (e2: Exception) { } }
    }
}

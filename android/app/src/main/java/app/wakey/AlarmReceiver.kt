package app.wakey

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import org.json.JSONArray

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, intent: Intent) {
        val kind = intent.getStringExtra("kind") ?: "alarm"
        val pr = Alarms.prefs(c)
        when (kind) {
            "alarm" -> {
                val id = intent.getStringExtra("id") ?: ""
                var sound = ""
                // one-time alarms switch themselves off after ringing
                try {
                    val arr = JSONArray(pr.getString("alarms", "[]"))
                    for (i in 0 until arr.length()) {
                        val a = arr.getJSONObject(i)
                        if (a.optString("id") == id) { sound = a.optString("sound"); if ((a.optJSONArray("days")?.length() ?: 0) == 0) a.put("enabled", false) }
                    }
                    pr.edit().putString("alarms", arr.toString()).apply()
                } catch (e: Exception) { }
                pr.edit().putString("launchAlarm", id).putLong("launchAt", System.currentTimeMillis()).apply()
                RingService.start(c, sound, false, id)
                Alarms.scheduleAll(c)
            }
            "deadline" -> {
                pr.edit().putString("launchAlarm", "check").putLong("launchAt", System.currentTimeMillis()).apply()
                RingService.start(c, "", true, "check")
            }
            "check" -> showCheck(c)
            "prewarm" -> try { android.webkit.WebSettings.getDefaultUserAgent(c) } catch (e: Exception) { }
        }
    }

    private fun showCheck(c: Context) {
        val nm = c.getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(NotificationChannel("checks", "Awake checks", NotificationManager.IMPORTANCE_HIGH))
        val open = Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        val pi = PendingIntent.getActivity(c, 7, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = NotificationCompat.Builder(c, "checks").setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("Are you awake?").setContentText("Answer the awake check now, or the alarm rings again!")
            .setPriority(NotificationCompat.PRIORITY_MAX).setCategory(NotificationCompat.CATEGORY_ALARM)
            .setFullScreenIntent(pi, true).setContentIntent(pi).setAutoCancel(true).setDefaults(NotificationCompat.DEFAULT_ALL).build()
        try { nm.notify(3, n) } catch (e: SecurityException) { }
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, intent: Intent) {
        Alarms.scheduleAll(c)
        // The phone was turned off (or restarted) while an alarm was still running: ring again right away.
        val pr = Alarms.prefs(c)
        val boot = intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == "android.intent.action.QUICKBOOT_POWERON"
        if (boot && pr.getBoolean("sessionActive", false) && System.currentTimeMillis() - pr.getLong("sessionSince", 0) < 4 * 3600 * 1000L) {
            pr.edit().putBoolean("rebooted", true).putString("launchAlarm", "resume").putLong("launchAt", System.currentTimeMillis()).apply()
            RingService.start(c, pr.getString("lastSound", "") ?: "", false, "resume")
        }
    }
}

/** Wakey Guard saw the power menu open during an alarm. */
class EscapeReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, intent: Intent) { Alarms.prefs(c).edit().putBoolean("triedPowerOff", true).apply() }
}

/** The Wakey Guard add-on (separate app, holds the Accessibility part). */
object GuardLink {
    const val PKG = "app.wakey.guard"
    fun installed(c: Context) = try { c.packageManager.getPackageInfo(PKG, 0); true } catch (e: Exception) { false }
    fun enabled(c: Context): Boolean {
        val list = android.provider.Settings.Secure.getString(c.contentResolver, android.provider.Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
        return list.split(':').any { it.startsWith("$PKG/") }
    }
    fun tell(c: Context, active: Boolean) {
        try { c.sendBroadcast(Intent("app.wakey.guard.STATE").setClassName(PKG, "$PKG.StateReceiver").putExtra("active", active).addFlags(Intent.FLAG_INCLUDE_STOPPED_PACKAGES)) } catch (e: Exception) { }
    }
}

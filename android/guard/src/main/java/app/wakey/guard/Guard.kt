package app.wakey.guard

import android.accessibilityservice.AccessibilityService
import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.widget.Toast

private fun prefs(c: Context) = c.getSharedPreferences("guard", Context.MODE_PRIVATE)

/** An alarm is ringing or its challenges are open (told by Wakey; forgotten after 3 hours just in case). */
fun guardActive(c: Context): Boolean {
    val p = prefs(c)
    return p.getBoolean("active", false) && System.currentTimeMillis() - p.getLong("since", 0) < 3 * 3600 * 1000L
}

class StateReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        prefs(c).edit().putBoolean("active", i.getBooleanExtra("active", false)).putLong("since", System.currentTimeMillis()).apply()
    }
}

class SetupActivity : Activity() {
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        Toast.makeText(this, "Turn on: Installed apps > Wakey Guard", Toast.LENGTH_LONG).show()
        try { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) } catch (e: Exception) { }
        finish()
    }
}

/**
 * Only while a Wakey alarm is active: when the power menu or the quick panel opens, close it and bring Wakey back.
 * Does nothing at any other time.
 */
class GuardService : AccessibilityService() {
    private val h = Handler(Looper.getMainLooper())
    private var lastKick = 0L

    override fun onAccessibilityEvent(e: AccessibilityEvent) {
        if (!guardActive(this)) return
        val pkg = e.packageName?.toString() ?: return
        if (pkg == "app.wakey" || pkg == packageName) return
        val cls = e.className?.toString() ?: ""
        val text = e.text.joinToString(" ").lowercase()
        val sysui = pkg == "com.android.systemui" || pkg == "android" || pkg.startsWith("com.samsung.android.globalactions")
        if (!sysui) return
        if (cls.contains("keyguard", true) || cls.contains("bouncer", true)) return
        val power = cls.contains("globalactions", true) || cls.contains("poweroff", true) ||
            text.contains("power off") || text.contains("restart") || text.contains("emergency mode")
        val now = System.currentTimeMillis(); if (now - lastKick < 300) return; lastKick = now
        performGlobalAction(GLOBAL_ACTION_BACK)
        if (Build.VERSION.SDK_INT >= 31) performGlobalAction(GLOBAL_ACTION_DISMISS_NOTIFICATION_SHADE)
        if (power) try {
            sendBroadcast(Intent("app.wakey.ESCAPE").setClassName("app.wakey", "app.wakey.EscapeReceiver").addFlags(Intent.FLAG_INCLUDE_STOPPED_PACKAGES))
        } catch (ex: Exception) { }
        h.postDelayed({
            try { startActivity(Intent().setClassName("app.wakey", "app.wakey.MainActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)) } catch (ex: Exception) { }
        }, 150)
    }

    override fun onInterrupt() {}
}

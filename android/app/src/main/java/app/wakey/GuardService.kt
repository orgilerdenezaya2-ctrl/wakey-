package app.wakey

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent

/**
 * "Block power off" (Accessibility). Only while an alarm is ringing or its challenges are open:
 * when the power menu or the quick-settings panel opens, it is closed at once and Wakey comes back to the front.
 * At all other times it does nothing.
 */
class GuardService : AccessibilityService() {
    private val h = Handler(Looper.getMainLooper())
    private var lastKick = 0L

    override fun onAccessibilityEvent(e: AccessibilityEvent) {
        if (!active(this)) return
        val pkg = e.packageName?.toString() ?: return
        if (pkg == packageName) return
        val cls = e.className?.toString() ?: ""
        val text = e.text.joinToString(" ").lowercase()
        val sysui = pkg == "com.android.systemui" || pkg == "android" || pkg.startsWith("com.samsung.android.globalactions")
        if (!sysui) return
        if (cls.contains("keyguard", true) || cls.contains("bouncer", true)) return // lock screen: leave it alone
        val powerMenu = cls.contains("globalactions", true) || cls.contains("poweroff", true) ||
            text.contains("power off") || text.contains("restart") || text.contains("emergency mode")
        kick(powerMenu)
    }

    /** Close the menu/panel and bring Wakey back. */
    private fun kick(power: Boolean) {
        val now = System.currentTimeMillis(); if (now - lastKick < 300) return; lastKick = now
        performGlobalAction(GLOBAL_ACTION_BACK)
        if (Build.VERSION.SDK_INT >= 31) performGlobalAction(GLOBAL_ACTION_DISMISS_NOTIFICATION_SHADE)
        if (power) Alarms.prefs(this).edit().putBoolean("triedPowerOff", true).apply()
        h.postDelayed({
            try { startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)) } catch (ex: Exception) { }
        }, 150)
    }

    override fun onInterrupt() {}

    companion object {
        /** An alarm is ringing, or its challenges are still open. */
        fun active(c: Context) = RingService.ringing || Alarms.prefs(c).getBoolean("sessionActive", false)
        fun enabled(c: Context): Boolean {
            val list = Settings.Secure.getString(c.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
            return list.split(':').any { it.startsWith(c.packageName + "/") }
        }
    }
}

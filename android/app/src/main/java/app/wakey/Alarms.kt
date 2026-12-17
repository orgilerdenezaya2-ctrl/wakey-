package app.wakey

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import java.util.Calendar

/** Stores alarms sent from the web app and schedules them with AlarmManager so they ring even when Wakey is closed. */
object Alarms {
    fun prefs(c: Context) = c.getSharedPreferences("wakey", Context.MODE_PRIVATE)

    fun nextFire(time: String, days: List<Int>, from: Long = System.currentTimeMillis()): Long? {
        val p = time.split(":"); if (p.size != 2) return null
        val h = p[0].toIntOrNull() ?: return null; val m = p[1].toIntOrNull() ?: return null
        for (i in 0..7) {
            val cal = Calendar.getInstance().apply { timeInMillis = from; add(Calendar.DAY_OF_YEAR, i); set(Calendar.HOUR_OF_DAY, h); set(Calendar.MINUTE, m); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0) }
            if (cal.timeInMillis <= from + 1000) continue
            val dow = cal.get(Calendar.DAY_OF_WEEK) - 1 // Sunday = 0, like JavaScript
            if (days.isEmpty() || days.contains(dow)) return cal.timeInMillis
        }
        return null
    }

    private fun alarmPi(c: Context, rc: Int, extras: Intent.() -> Unit): PendingIntent {
        val i = Intent(c, AlarmReceiver::class.java).apply(extras)
        return PendingIntent.getBroadcast(c, rc, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun showPi(c: Context) = PendingIntent.getActivity(c, 1, Intent(c, MainActivity::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    fun canExact(c: Context): Boolean {
        val am = c.getSystemService(AlarmManager::class.java)
        return Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()
    }

    private fun setAt(c: Context, t: Long, pi: PendingIntent) {
        val am = c.getSystemService(AlarmManager::class.java)
        try {
            if (canExact(c)) am.setAlarmClock(AlarmManager.AlarmClockInfo(t, showPi(c)), pi)
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi)
        } catch (e: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi)
        }
    }

    fun save(c: Context, json: String) { prefs(c).edit().putString("alarms", json).apply(); scheduleAll(c) }

    fun scheduleAll(c: Context) {
        val am = c.getSystemService(AlarmManager::class.java)
        val pr = prefs(c)
        val arr = try { JSONArray(pr.getString("alarms", "[]")) } catch (e: Exception) { JSONArray() }
        val old = pr.getStringSet("scheduled", emptySet()) ?: emptySet()
        val now = mutableSetOf<String>()
        for (i in 0 until arr.length()) {
            val a = arr.getJSONObject(i); val id = a.optString("id"); now.add(id)
            val pi = alarmPi(c, id.hashCode()) { putExtra("kind", "alarm"); putExtra("id", id) }
            am.cancel(pi)
            if (!a.optBoolean("enabled")) continue
            val d = a.optJSONArray("days") ?: JSONArray()
            val days = (0 until d.length()).map { d.getInt(it) }
            val t = nextFire(a.optString("time"), days) ?: continue
            setAt(c, t, pi)
            // Warm up 2 minutes early: load the web engine so the ring screen opens fast.
            val warm = alarmPi(c, id.hashCode() xor 0x5A5A) { putExtra("kind", "prewarm") }
            am.cancel(warm)
            if (t - System.currentTimeMillis() > 150000) try {
                if (canExact(c)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t - 120000, warm) else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t - 120000, warm)
            } catch (e: SecurityException) { }
        }
        for (id in old) if (id !in now) am.cancel(alarmPi(c, id.hashCode()) { putExtra("kind", "alarm"); putExtra("id", id) })
        pr.edit().putStringSet("scheduled", now).apply()
        scheduleChecks(c)
        Widgets.updateAll(c)
    }

    /** Awake checks: a reminder at each check time, and a deadline that rings the alarm if the check is not answered. */
    fun saveChecks(c: Context, json: String) { prefs(c).edit().putString("checks", json).apply(); scheduleChecks(c) }

    fun scheduleChecks(c: Context) {
        val am = c.getSystemService(AlarmManager::class.java)
        for (k in 0 until 10) { am.cancel(alarmPi(c, 9000 + k) { putExtra("kind", "check") }); am.cancel(alarmPi(c, 9100 + k) { putExtra("kind", "deadline") }) }
        val o = try { org.json.JSONObject(prefs(c).getString("checks", "{}")) } catch (e: Exception) { return }
        val times = o.optJSONArray("times") ?: return
        val ans = o.optLong("answer", 60) * 1000
        val nowT = System.currentTimeMillis()
        for (k in 0 until minOf(10, times.length())) {
            val t = times.getLong(k)
            if (t > nowT) setAt(c, t, alarmPi(c, 9000 + k) { putExtra("kind", "check") })
            if (t + ans > nowT) setAt(c, t + ans + 1500, alarmPi(c, 9100 + k) { putExtra("kind", "deadline") })
        }
    }
}

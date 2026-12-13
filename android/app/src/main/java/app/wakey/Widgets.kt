package app.wakey

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject

object Widgets {
    private fun open(c: Context) = PendingIntent.getActivity(c, 2, Intent(c, MainActivity::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    fun nextText(c: Context): Pair<String, String> {
        val arr = try { JSONArray(Alarms.prefs(c).getString("alarms", "[]")) } catch (e: Exception) { JSONArray() }
        var best: Long? = null; var bestTime = ""
        for (i in 0 until arr.length()) {
            val a = arr.getJSONObject(i); if (!a.optBoolean("enabled")) continue
            val d = a.optJSONArray("days") ?: JSONArray()
            val t = Alarms.nextFire(a.optString("time"), (0 until d.length()).map { d.getInt(it) }) ?: continue
            if (best == null || t < best) { best = t; bestTime = a.optString("time") }
        }
        if (best == null) return "--:--" to "No alarm on"
        val mins = ((best - System.currentTimeMillis()) / 60000).toInt()
        return bestTime to (if (mins >= 60) "in ${mins / 60} h ${mins % 60} min" else "in $mins min")
    }

    fun updateAll(c: Context) {
        val m = AppWidgetManager.getInstance(c)
        val w = try { JSONObject(Alarms.prefs(c).getString("widget", "{}")) } catch (e: Exception) { JSONObject() }
        val (t, sub) = nextText(c)
        val nv = RemoteViews(c.packageName, R.layout.widget_next).apply { setTextViewText(R.id.time, t); setTextViewText(R.id.sub, sub); setOnClickPendingIntent(R.id.root, open(c)) }
        m.updateAppWidget(ComponentName(c, NextAlarmWidget::class.java), nv)
        val sv = RemoteViews(c.packageName, R.layout.widget_streak).apply {
            setTextViewText(R.id.count, w.optInt("streak", 0).toString())
            setTextViewText(R.id.mood, w.optString("line", "day streak"))
            setOnClickPendingIntent(R.id.root, open(c))
        }
        m.updateAppWidget(ComponentName(c, StreakWidget::class.java), sv)
    }
}

class NextAlarmWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = Widgets.updateAll(c)
}

class StreakWidget : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = Widgets.updateAll(c)
}

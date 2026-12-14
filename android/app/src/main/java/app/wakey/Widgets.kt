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

    /** Picture of the chosen cat in a mood, e.g. cat_noir_happy (falls back to Noir). */
    private fun catRes(c: Context, cat: String, mood: String): Int {
        val id = c.resources.getIdentifier("cat_${cat}_${mood}", "drawable", c.packageName)
        return if (id != 0) id else c.resources.getIdentifier("cat_noir_$mood", "drawable", c.packageName).takeIf { it != 0 } ?: R.drawable.cat_noir_sleepy
    }

    fun updateAll(c: Context) {
        val m = AppWidgetManager.getInstance(c)
        val w = try { JSONObject(Alarms.prefs(c).getString("widget", "{}")) } catch (e: Exception) { JSONObject() }
        val (t, sub) = nextText(c)
        val cat = w.optString("cat", "noir").ifEmpty { "noir" }
        val nv = RemoteViews(c.packageName, R.layout.widget_next).apply {
            setTextViewText(R.id.time, t); setTextViewText(R.id.sub, sub)
            setImageViewResource(R.id.cat, catRes(c, cat, "sleepy"))
            setOnClickPendingIntent(R.id.root, open(c))
        }
        m.updateAppWidget(ComponentName(c, NextAlarmWidget::class.java), nv)
        val sv = RemoteViews(c.packageName, R.layout.widget_streak).apply {
            val n = w.optInt("streak", 0)
            setTextViewText(R.id.count, "$n day streak")
            setImageViewResource(R.id.cat, catRes(c, cat, w.optString("mood", "sleepy")))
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

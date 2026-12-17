package app.wakey

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.*
import androidx.core.app.NotificationCompat
import org.json.JSONObject
import kotlin.math.pow
import kotlin.math.roundToInt

/** Plays the alarm sound with a volume ramp, vibrates, and keeps pushing the alarm volume back up. */
class RingService : Service() {
    companion object {
        @Volatile var ringing = false
        fun start(c: Context, sound: String, quick: Boolean, alarmId: String) {
            if (sound.isNotEmpty()) Alarms.prefs(c).edit().putString("lastSound", sound).apply()
            val i = Intent(c, RingService::class.java).setAction("start").putExtra("sound", sound).putExtra("quick", quick).putExtra("alarmId", alarmId)
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i) else c.startService(i)
        }
        fun send(c: Context, action: String, extra: Boolean = false) {
            if (!ringing && action != "start") return
            try { c.startService(Intent(c, RingService::class.java).setAction(action).putExtra("on", extra)) } catch (e: Exception) { }
        }
    }

    private var player: MediaPlayer? = null
    private var vib: Vibrator? = null
    private var wake: PowerManager.WakeLock? = null
    private val h = Handler(Looper.getMainLooper())
    private var startT = 0L
    private var muted = false
    private var quick = false
    private var maxVol = 1.0
    private var ramp = 30.0
    private var vibrate = true

    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        when (i?.action) {
            "start" -> begin(i)
            "mute" -> setMuted(i.getBooleanExtra("on", false))
            "stop" -> { end(); stopSelf() }
        }
        return START_NOT_STICKY
    }

    private fun notification(alarmId: String): Notification {
        val nm = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(NotificationChannel("ring", "Alarm ringing", NotificationManager.IMPORTANCE_HIGH).apply { setSound(null, null); enableVibration(false) })
        val open = Intent(this, MainActivity::class.java).putExtra("alarmId", alarmId).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val pi = PendingIntent.getActivity(this, 5, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        return NotificationCompat.Builder(this, "ring").setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("Wake up!").setContentText("Open Wakey and finish your challenges")
            .setPriority(NotificationCompat.PRIORITY_MAX).setCategory(NotificationCompat.CATEGORY_ALARM)
            .setOngoing(true).setFullScreenIntent(pi, true).setContentIntent(pi).build()
    }

    private fun begin(i: Intent) {
        val alarmId = i.getStringExtra("alarmId") ?: ""
        val n = notification(alarmId)
        if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK) else startForeground(1, n)
        // try to open the app directly too (works when Android allows it)
        try { startActivity(Intent(this, MainActivity::class.java).putExtra("alarmId", alarmId).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)) } catch (e: Exception) { }
        if (ringing && player != null) { if (i.getBooleanExtra("quick", false)) { quick = true }; setMuted(false); return }
        val s = try { JSONObject(Alarms.prefs(this).getString("settings", "{}")) } catch (e: Exception) { JSONObject() }
        maxVol = s.optDouble("maxVol", 100.0) / 100.0
        ramp = s.optDouble("ramp", 30.0).coerceAtLeast(1.0)
        vibrate = s.optBoolean("vibrate", true)
        quick = i.getBooleanExtra("quick", false)
        val name = (i.getStringExtra("sound")?.takeIf { it.isNotEmpty() } ?: s.optString("sound", "smoke"))
        val res = resources.getIdentifier("ring_$name", "raw", packageName).takeIf { it != 0 } ?: R.raw.ring_smoke
        ringing = true; muted = false; startT = SystemClock.elapsedRealtime()
        GuardLink.tell(this, true)
        wake = (getSystemService(POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "wakey:ring").apply { acquire(60 * 60 * 1000L) }
        // Light up the screen right away, even if Android delays the full-screen alarm.
        @Suppress("DEPRECATION") try { (getSystemService(POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.FULL_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP or PowerManager.ON_AFTER_RELEASE, "wakey:screen").acquire(15000) } catch (e: Exception) { }
        player = MediaPlayer().apply {
            setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            val afd = resources.openRawResourceFd(res); setDataSource(afd.fileDescriptor, afd.startOffset, afd.length); afd.close()
            isLooping = true; setVolume(0.003f, 0.003f); prepare(); start()
        }
        startVibrate()
        h.post(loop)
    }

    private val loop = object : Runnable {
        override fun run() {
            if (!ringing) return
            val am = getSystemService(AUDIO_SERVICE) as AudioManager
            // fight the volume buttons: keep the alarm stream at the chosen max
            val max = am.getStreamMaxVolume(AudioManager.STREAM_ALARM)
            val target = (max * maxVol).roundToInt().coerceIn(1, max)
            try { if (am.getStreamVolume(AudioManager.STREAM_ALARM) < target) am.setStreamVolume(AudioManager.STREAM_ALARM, target, 0) } catch (e: Exception) { }
            val p = if (quick) 1.0 else ((SystemClock.elapsedRealtime() - startT) / 1000.0 / ramp).coerceIn(0.0, 1.0)
            val v = if (muted) 0f else (0.003 + (1 - 0.003) * p.pow(2.2)).toFloat()
            try { player?.setVolume(v, v) } catch (e: Exception) { }
            h.postDelayed(this, 250)
        }
    }

    private fun startVibrate() {
        if (!vibrate) return
        vib = if (Build.VERSION.SDK_INT >= 31) (getSystemService(VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator else @Suppress("DEPRECATION") (getSystemService(VIBRATOR_SERVICE) as Vibrator)
        try { vib?.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 800, 400, 800, 400), 0), AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()) } catch (e: Exception) { }
    }

    private fun setMuted(m: Boolean) {
        if (muted == m) return
        muted = m
        if (m) vib?.cancel() else startVibrate()
    }

    private fun end() {
        ringing = false; h.removeCallbacksAndMessages(null)
        try { player?.stop(); player?.release() } catch (e: Exception) { }
        player = null; vib?.cancel(); vib = null
        try { wake?.release() } catch (e: Exception) { }
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE) else @Suppress("DEPRECATION") stopForeground(true)
    }

    override fun onDestroy() { if (ringing) end(); super.onDestroy() }
}

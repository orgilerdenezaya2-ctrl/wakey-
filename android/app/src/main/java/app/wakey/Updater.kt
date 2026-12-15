package app.wakey

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.zip.ZipInputStream

/**
 * Self-updates.
 * - Web part (screens, cats, challenges): every build publishes web.zip. If the native part is the same as this
 *   app's, the zip is downloaded into filesDir/webupd/live and served instead of the bundled copy. Applied when no
 *   alarm is running. If an update fails to start, it is thrown away and the bundled copy is used.
 * - Native part changed: the app offers "Install update", which downloads the new APK and opens the installer.
 */
object Updater {
    private const val BASE = "https://github.com/orgilerdenezaya2-ctrl/wakey-/releases/latest/download/"
    private fun p(c: Context) = Alarms.prefs(c)
    fun liveDir(c: Context) = File(c.filesDir, "webupd/live")

    /** Build number of the web files in use: a downloaded update if newer than this APK, else the APK's own. */
    fun webBuild(c: Context): Int {
        val b = p(c).getInt("webBuild", 0)
        return if (b > BuildConfig.VERSION_CODE && File(liveDir(c), "web/index.html").exists()) b else BuildConfig.VERSION_CODE
    }
    fun usingUpdate(c: Context) = webBuild(c) > BuildConfig.VERSION_CODE

    /** A file of the downloaded update, or null to use the bundled one. */
    fun override(c: Context, path: String): File? {
        if (!usingUpdate(c) || path.contains("..")) return null
        val f = File(liveDir(c), path); return if (f.isFile) f else null
    }

    /** The update did not start: forget it and never try that build again. */
    fun markBad(c: Context) {
        p(c).edit().putInt("badBuild", p(c).getInt("webBuild", 0)).putInt("webBuild", 0).apply()
        liveDir(c).deleteRecursively()
    }

    @Volatile var status = JSONObject()
    @Volatile private var busy = false
    private var lastCheck = 0L

    private fun get(url: String): HttpURLConnection {
        var u = url
        repeat(5) {
            val k = URL(u).openConnection() as HttpURLConnection
            k.connectTimeout = 15000; k.readTimeout = 30000; k.instanceFollowRedirects = false
            k.setRequestProperty("Cache-Control", "no-cache")
            val code = k.responseCode
            if (code in 300..399) { u = URL(URL(u), k.getHeaderField("Location")).toString(); k.disconnect() } else if (code == 200) return k else { k.disconnect(); throw Exception("HTTP $code") }
        }
        throw Exception("too many redirects")
    }

    /** Check for updates in the background; done(statusJson) runs on a background thread. */
    fun check(c: Context, force: Boolean, done: (String) -> Unit) {
        if (busy || (!force && System.currentTimeMillis() - lastCheck < 10 * 60 * 1000)) { done(status.toString()); return }
        busy = true; lastCheck = System.currentTimeMillis()
        Thread {
            val st = JSONObject().put("app", BuildConfig.VERSION_CODE).put("web", webBuild(c))
            try {
                val j = JSONObject(get(BASE + "webver.json").inputStream.bufferedReader().readText())
                val latest = j.getInt("build"); st.put("latest", latest)
                if (latest > webBuild(c) && latest != p(c).getInt("badBuild", -1)) {
                    if (j.optString("nativeHash") == BuildConfig.NATIVE_HASH) {
                        downloadWeb(c, latest); st.put("web", latest).put("webReady", true)
                    } else if (latest > BuildConfig.VERSION_CODE) st.put("apkNeeded", true)
                }
            } catch (e: Exception) { st.put("error", e.message ?: e.javaClass.simpleName) }
            status = st; busy = false
            done(st.toString())
        }.start()
    }

    private fun downloadWeb(c: Context, build: Int) {
        val root = File(c.filesDir, "webupd"); val next = File(root, "next")
        next.deleteRecursively(); next.mkdirs()
        ZipInputStream(get(BASE + "web.zip").inputStream.buffered()).use { z ->
            while (true) {
                val e = z.nextEntry ?: break
                if (e.name.contains("..") || !e.name.startsWith("web/")) continue
                val f = File(next, e.name)
                if (e.isDirectory) { f.mkdirs(); continue }
                f.parentFile?.mkdirs(); f.outputStream().use { z.copyTo(it) }
            }
        }
        for (need in listOf("web/index.html", "web/app.js")) if (!File(next, need).isFile) throw Exception("update incomplete")
        val live = liveDir(c); live.deleteRecursively()
        if (!next.renameTo(live)) throw Exception("could not apply update")
        p(c).edit().putInt("webBuild", build).apply()
    }

    /** Download the newest APK and open Android's installer. progress(text) reports to the app. */
    fun installApk(a: Activity, progress: (String) -> Unit) {
        if (Build.VERSION.SDK_INT >= 26 && !a.packageManager.canRequestPackageInstalls()) {
            progress("allow")
            a.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.packageName)))
            return
        }
        Thread {
            try {
                val dir = File(a.cacheDir, "apk").apply { mkdirs() }; val f = File(dir, "wakey.apk"); f.delete()
                val k = get(BASE + "wakey.apk"); val total = k.contentLengthLong
                k.inputStream.use { i -> f.outputStream().use { o ->
                    val buf = ByteArray(64 * 1024); var n: Int; var got = 0L; var lastPct = -1
                    while (i.read(buf).also { n = it } > 0) {
                        o.write(buf, 0, n); got += n
                        val pct = if (total > 0) (got * 100 / total).toInt() else -1
                        if (pct != lastPct && pct % 5 == 0) { lastPct = pct; progress("$pct") }
                    }
                } }
                progress("install")
                val uri = FileProvider.getUriForFile(a, a.packageName + ".files", f)
                a.runOnUiThread {
                    a.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            } catch (e: Exception) { progress("error:" + (e.message ?: e.javaClass.simpleName)) }
        }.start()
    }
}

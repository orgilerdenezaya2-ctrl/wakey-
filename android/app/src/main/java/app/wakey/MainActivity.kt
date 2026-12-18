package app.wakey

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.*
import androidx.webkit.WebViewAssetLoader
import java.io.InputStream

class MainActivity : Activity() {
    lateinit var web: WebView
    @Volatile var jsReady = false
    private var fileCb: ValueCallback<Array<Uri>>? = null
    private var photoUri: Uri? = null

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(rc: Int, res: Int, data: Intent?) {
        @Suppress("DEPRECATION") super.onActivityResult(rc, res, data)
        if (rc != 21) return
        val cb = fileCb ?: return; fileCb = null
        if (res != RESULT_OK) { cb.onReceiveValue(null); return }
        val picked = data?.data
        cb.onReceiveValue(arrayOf(picked ?: photoUri ?: run { cb.onReceiveValue(null); return }))
    }
    private var splash: android.view.View? = null
    /** Native "Wake up!" screen shown at once, before the web part has started (no black screen). */
    private fun buildSplash(): android.view.View {
        val box = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL; gravity = android.view.Gravity.CENTER
            setBackgroundColor(0xFF4A1838.toInt()); isClickable = true
        }
        val ring = RingService.ringing || intent?.hasExtra("alarmId") == true
        box.addView(android.widget.ImageView(this).apply { setImageResource(if (ring) R.drawable.cat_noir_excited else R.drawable.cat_noir_sleepy) }, android.widget.LinearLayout.LayoutParams((resources.displayMetrics.density * 200).toInt(), (resources.displayMetrics.density * 200).toInt()))
        box.addView(android.widget.TextView(this).apply { text = if (ring) "Wake up!" else "Wakey"; textSize = 40f; setTextColor(0xFFFFFFFF.toInt()); typeface = android.graphics.Typeface.DEFAULT_BOLD; gravity = android.view.Gravity.CENTER })
        box.addView(android.widget.TextView(this).apply { text = if (ring) "Getting your challenges ready…" else ""; textSize = 16f; setTextColor(0xFFF4B8CC.toInt()); gravity = android.view.Gravity.CENTER })
        return box
    }
    fun hideSplash() = runOnUiThread { splash?.let { v -> v.animate().alpha(0f).setDuration(150).withEndAction { (v.parent as? android.view.ViewGroup)?.removeView(v) }.start() }; splash = null }
    fun toJs(code: String) = runOnUiThread { if (loaded) web.evaluateJavascript(code, null) }
    @Volatile var lock = false
    private var pendingPerm: PermissionRequest? = null
    private var loaded = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true) }
        window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        val loader = WebViewAssetLoader.Builder().addPathHandler("/assets/", AssetHandler()).build()
        web = WebView(this)
        web.setBackgroundColor(0xFF4A1838.toInt())
        with(web.settings) {
            javaScriptEnabled = true; domStorageEnabled = true; databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false; allowContentAccess = false
        }
        web.addJavascriptInterface(Bridge(this), "WakeyNative")
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? = loader.shouldInterceptRequest(r.url)
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                if (r.url.host == "appassets.androidplatform.net") return false
                try { startActivity(Intent(Intent.ACTION_VIEW, r.url)) } catch (e: Exception) { }
                return true
            }
            override fun onPageStarted(v: WebView, url: String, fav: android.graphics.Bitmap?) { jsReady = false }
            override fun onPageFinished(v: WebView, url: String) {
                loaded = true; deliverAlarm()
                // A downloaded update that does not start within 12 s is removed and the built-in copy is used.
                if (Updater.usingUpdate(this@MainActivity)) {
                    web.postDelayed({ if (!jsReady && Updater.usingUpdate(this@MainActivity)) { Updater.markBad(this@MainActivity); web.reload() } }, 12000)
                }
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            // "Take photo" buttons: open the phone camera and hand the picture back to the page.
            override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                fileCb?.onReceiveValue(null); fileCb = cb
                return try {
                    val dir = java.io.File(cacheDir, "photos").apply { mkdirs() }
                    val f = java.io.File(dir, "shot.jpg").apply { delete() }
                    photoUri = androidx.core.content.FileProvider.getUriForFile(this@MainActivity, "$packageName.files", f)
                    val cam = Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE).putExtra(android.provider.MediaStore.EXTRA_OUTPUT, photoUri)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    if (p.isCaptureEnabled) startActivityForResult(cam, 21)
                    else startActivityForResult(Intent.createChooser(Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE), "Photo").putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(cam)), 21)
                    true
                } catch (e: Exception) { fileCb = null; cb.onReceiveValue(null); false }
            }
            override fun onPermissionRequest(req: PermissionRequest) {
                runOnUiThread {
                    val need = needed(req)
                    if (need.isEmpty()) grantAllowed(req) else { pendingPerm = req; requestPermissions(need.toTypedArray(), 11) }
                }
            }
        }
        val root = android.widget.FrameLayout(this)
        root.addView(web); splash = buildSplash().also { root.addView(it) }
        setContentView(root)
        web.postDelayed({ hideSplash() }, 15000) // never cover the app for long
        web.loadUrl("https://appassets.androidplatform.net/assets/web/index.html")
        val want = mutableListOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO)
        if (Build.VERSION.SDK_INT >= 33) want.add(Manifest.permission.POST_NOTIFICATIONS)
        val missing = want.filter { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        if (missing.isNotEmpty()) requestPermissions(missing.toTypedArray(), 10)
        stashAlarm(intent)
    }

    /** Android permissions a web camera/mic request still needs. */
    private fun needed(req: PermissionRequest): List<String> {
        val out = mutableListOf<String>()
        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE in req.resources && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) out.add(Manifest.permission.CAMERA)
        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE in req.resources && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) out.add(Manifest.permission.RECORD_AUDIO)
        return out
    }
    /** Grant what Android allows (camera without mic is fine: the video just has no sound). */
    private fun grantAllowed(req: PermissionRequest) {
        val ok = req.resources.filter {
            (it == PermissionRequest.RESOURCE_VIDEO_CAPTURE && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) ||
            (it == PermissionRequest.RESOURCE_AUDIO_CAPTURE && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED)
        }
        if (ok.isEmpty()) req.deny() else req.grant(ok.toTypedArray())
    }

    override fun onRequestPermissionsResult(rc: Int, perms: Array<out String>, res: IntArray) {
        super.onRequestPermissionsResult(rc, perms, res)
        pendingPerm?.let { grantAllowed(it) }
        pendingPerm = null
    }

    override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); stashAlarm(i); deliverAlarm() }

    private fun stashAlarm(i: Intent?) {
        val id = i?.getStringExtra("alarmId") ?: return
        if (id.isNotEmpty()) Alarms.prefs(this).edit().putString("launchAlarm", id).putLong("launchAt", System.currentTimeMillis()).apply()
    }

    fun deliverAlarm() { if (loaded) web.evaluateJavascript("window.wakeyNativeRing && window.wakeyNativeRing()", null) }

    fun setLocked(on: Boolean) = runOnUiThread {
        lock = on
        if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    // While an alarm is running, the volume buttons do nothing and Back does not leave.
    override fun dispatchKeyEvent(e: KeyEvent): Boolean {
        if ((lock || RingService.ringing) && e.keyCode in listOf(KeyEvent.KEYCODE_VOLUME_DOWN, KeyEvent.KEYCODE_VOLUME_UP, KeyEvent.KEYCODE_VOLUME_MUTE)) return true
        return super.dispatchKeyEvent(e)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (lock || RingService.ringing) return
        if (web.canGoBack()) web.goBack() else @Suppress("DEPRECATION") super.onBackPressed()
    }

    /** Serves the bundled web app with the right file types (module scripts, wasm, models). */
    inner class AssetHandler : WebViewAssetLoader.PathHandler {
        private val types = mapOf("html" to "text/html", "js" to "text/javascript", "mjs" to "text/javascript", "css" to "text/css", "json" to "application/json",
            "wasm" to "application/wasm", "svg" to "image/svg+xml", "png" to "image/png", "task" to "application/octet-stream", "wav" to "audio/wav", "woff2" to "font/woff2")
        override fun handle(path: String): WebResourceResponse? {
            val clean = path.substringBefore("?")
            return try {
                val upd = Updater.override(this@MainActivity, clean)
                val s: InputStream = if (upd != null) upd.inputStream() else assets.open(clean)
                val ext = clean.substringAfterLast('.', "")
                WebResourceResponse(types[ext] ?: "application/octet-stream", if (ext in listOf("html", "js", "mjs", "css", "json", "svg")) "utf-8" else null, s)
            } catch (e: Exception) { null }
        }
    }
}

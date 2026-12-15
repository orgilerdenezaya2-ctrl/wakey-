package app.wakey

import android.content.ContentValues
import android.content.Context
import android.media.MediaScannerConnection
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import java.io.File

/** Wake-up videos: the web app streams base64 chunks here, then the file is saved to DCIM/Wakey. */
object Videos {
    private var tmp: File? = null
    private var name = ""
    private var mime = ""
    private var err = ""

    @Synchronized fun begin(c: Context, fileName: String, type: String): Boolean {
        tmp = File(c.cacheDir, "wakeup_clip.tmp").also { it.delete() }
        err = ""; name = fileName.replace(Regex("[^A-Za-z0-9_.-]"), "_"); mime = type.ifEmpty { "video/webm" }
        return true
    }

    @Synchronized fun chunk(b64: String) {
        val f = tmp ?: return
        try { f.appendBytes(Base64.decode(b64, Base64.DEFAULT)) } catch (e: Exception) { err = "${e.javaClass.simpleName}: ${e.message}" }
    }

    /** Returns where it was saved ("DCIM/Wakey/…"), or "" if nothing was saved. */
    @Synchronized fun end(c: Context): String {
        val f = tmp ?: return "ERR the recording never started"; tmp = null
        try {
            if (err.isNotEmpty() && f.length() < 1000) return "ERR $err"
            if (!f.exists() || f.length() < 1000) return "ERR the video was empty (${if (f.exists()) f.length() else 0} bytes)"
            if (Build.VERSION.SDK_INT >= 29) {
                val v = ContentValues().apply {
                    put(MediaStore.Video.Media.DISPLAY_NAME, name)
                    put(MediaStore.Video.Media.MIME_TYPE, mime)
                    put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_DCIM + "/Wakey")
                    put(MediaStore.Video.Media.IS_PENDING, 1)
                }
                val cr = c.contentResolver
                val uri = cr.insert(MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v) ?: return "ERR the Gallery refused the file"
                cr.openOutputStream(uri)?.use { out -> f.inputStream().use { it.copyTo(out) } }
                v.clear(); v.put(MediaStore.Video.Media.IS_PENDING, 0); cr.update(uri, v, null, null)
            } else {
                val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DCIM), "Wakey").apply { mkdirs() }
                val out = File(dir, name); f.copyTo(out, true)
                MediaScannerConnection.scanFile(c, arrayOf(out.absolutePath), arrayOf(mime), null)
            }
            return "DCIM/Wakey/$name"
        } catch (e: Exception) {
            return "ERR ${e.javaClass.simpleName}: ${e.message}"
        } finally { f.delete() }
    }
}

package app.wakey

import android.content.ContentValues
import android.content.Context
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import android.media.MediaScannerConnection
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import java.io.File
import java.nio.ByteBuffer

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

    /** The browser recorder writes a "streaming" file with no total length, so players can't seek or show the end.
     *  Copy the same audio/video samples into a normal file (no re-encoding, takes a moment). */
    private fun remux(src: File, dst: File, webm: Boolean): Boolean {
        var ex: MediaExtractor? = null; var mux: MediaMuxer? = null
        return try {
            ex = MediaExtractor().apply { setDataSource(src.absolutePath) }
            mux = MediaMuxer(dst.absolutePath, if (webm) MediaMuxer.OutputFormat.MUXER_OUTPUT_WEBM else MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
            val map = HashMap<Int, Int>()
            for (i in 0 until ex.trackCount) {
                val f = ex.getTrackFormat(i); val m = f.getString(MediaFormat.KEY_MIME) ?: continue
                if (m.startsWith("video/") || m.startsWith("audio/")) { ex.selectTrack(i); map[i] = mux.addTrack(f) }
            }
            if (map.isEmpty()) return false
            mux.start()
            val buf = ByteBuffer.allocate(8 shl 20); val info = MediaCodec.BufferInfo()
            while (true) {
                val n = ex.readSampleData(buf, 0); if (n < 0) break
                val out = map[ex.sampleTrackIndex]
                if (out != null) {
                    val key = (ex.sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC) != 0
                    info.set(0, n, maxOf(0L, ex.sampleTime), if (key) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0)
                    mux.writeSampleData(out, buf, info)
                }
                ex.advance()
            }
            mux.stop()
            dst.length() > 1000
        } catch (e: Exception) {
            false
        } finally {
            try { mux?.release() } catch (e: Exception) { }
            try { ex?.release() } catch (e: Exception) { }
        }
    }

    /** Returns where it was saved ("DCIM/Wakey/…"), or "" if nothing was saved. */
    @Synchronized fun end(c: Context): String {
        val f = tmp ?: return "ERR the recording never started"; tmp = null
        try {
            if (err.isNotEmpty() && f.length() < 1000) return "ERR $err"
            if (!f.exists() || f.length() < 1000) return "ERR the video was empty (${if (f.exists()) f.length() else 0} bytes)"
            val fixed = File(f.parentFile, "wakeup_clip_fixed.tmp").also { it.delete() }
            val src = if (remux(f, fixed, mime.contains("webm"))) fixed else f
            if (Build.VERSION.SDK_INT >= 29) {
                val v = ContentValues().apply {
                    put(MediaStore.Video.Media.DISPLAY_NAME, name)
                    put(MediaStore.Video.Media.MIME_TYPE, mime)
                    put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_DCIM + "/Wakey")
                    put(MediaStore.Video.Media.IS_PENDING, 1)
                }
                val cr = c.contentResolver
                val uri = cr.insert(MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v) ?: return "ERR the Gallery refused the file"
                cr.openOutputStream(uri)?.use { out -> src.inputStream().use { it.copyTo(out) } }
                v.clear(); v.put(MediaStore.Video.Media.IS_PENDING, 0); cr.update(uri, v, null, null)
            } else {
                val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DCIM), "Wakey").apply { mkdirs() }
                val out = File(dir, name); src.copyTo(out, true)
                MediaScannerConnection.scanFile(c, arrayOf(out.absolutePath), arrayOf(mime), null)
            }
            return "DCIM/Wakey/$name"
        } catch (e: Exception) {
            return "ERR ${e.javaClass.simpleName}: ${e.message}"
        } finally { f.delete(); File(f.parentFile, "wakeup_clip_fixed.tmp").delete() }
    }
}

package com.codebytushu.chronabook

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class InAppUpdateModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val executor = Executors.newSingleThreadExecutor()

    override fun getName(): String = "InAppUpdate"

    private fun emitProgress(progress: Int, downloadedBytes: Long, totalBytes: Long) {
        val params = Arguments.createMap().apply {
            putInt("progress", progress)
            putDouble("downloadedBytes", downloadedBytes.toDouble())
            putDouble("totalBytes", totalBytes.toDouble())
        }
        reactApplicationContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("InAppUpdateProgress", params)
    }

    private fun openUrlWithRedirects(initialUrl: String): HttpURLConnection {
        var currentUrl = initialUrl
        var redirects = 0
        while (redirects < 6) {
            val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = 15000
                readTimeout = 30000
                setRequestProperty("User-Agent", "ChronaBook-Android-Updater")
                setRequestProperty("Accept", "*/*")
            }
            val code = conn.responseCode
            if (code in 300..399) {
                val nextLocation = conn.getHeaderField("Location")
                conn.disconnect()
                if (nextLocation.isNullOrBlank()) {
                    throw IllegalStateException("Redirect location missing (HTTP $code)")
                }
                currentUrl = URL(URL(currentUrl), nextLocation).toString()
                redirects++
            } else {
                return conn
            }
        }
        throw IllegalStateException("Too many redirects while downloading update.")
    }

    private fun getCachedApkFile(): File {
        val updatesDir = File(reactApplicationContext.cacheDir, "updates")
        if (!updatesDir.exists()) {
            updatesDir.mkdirs()
        }
        return File(updatesDir, "ChronaBook-update.apk")
    }

    private fun launchApkInstaller(apkFile: File) {
        val ctx = reactApplicationContext
        val apkUri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.updateprovider", apkFile)
        val installIntent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(apkUri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        ctx.startActivity(installIntent)
    }

    @ReactMethod
    fun addListener(eventName: String) {
        // Required for RN NativeEventEmitter
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required for RN NativeEventEmitter
    }

    @ReactMethod
    fun installCachedUpdate(promise: Promise) {
        try {
            val apkFile = getCachedApkFile()
            if (!apkFile.exists() || apkFile.length() < 1024L) {
                promise.reject("NO_CACHED_APK", "Update APK not downloaded yet.")
                return
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                !reactApplicationContext.packageManager.canRequestPackageInstalls()
            ) {
                val permIntent = Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:${reactApplicationContext.packageName}")
                ).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactApplicationContext.startActivity(permIntent)
                promise.reject(
                    "PERMISSION_REQUIRED",
                    "Please enable 'Allow from this source' for ChronaBook, then tap Install Update."
                )
                return
            }
            launchApkInstaller(apkFile)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("INSTALL_ERROR", e.localizedMessage ?: "Failed to launch installer.")
        }
    }

    @ReactMethod
    fun downloadAndInstallUpdate(downloadUrl: String, promise: Promise) {
        if (downloadUrl.isBlank()) {
            promise.reject("INVALID_URL", "Download URL is empty.")
            return
        }

        executor.execute {
            var connection: HttpURLConnection? = null
            try {
                emitProgress(0, 0L, 0L)
                connection = openUrlWithRedirects(downloadUrl)
                val status = connection.responseCode
                if (status !in 200..299) {
                    throw IllegalStateException("Download failed with HTTP $status")
                }

                val totalBytes = connection.contentLengthLong
                val apkFile = getCachedApkFile()
                val tempFile = File(apkFile.parentFile, "ChronaBook-update.apk.part")
                if (tempFile.exists()) tempFile.delete()

                connection.inputStream.use { input ->
                    FileOutputStream(tempFile).use { output ->
                        val buffer = ByteArray(16 * 1024)
                        var downloaded = 0L
                        var lastEmittedPct = -1
                        while (true) {
                            val read = input.read(buffer)
                            if (read == -1) break
                            output.write(buffer, 0, read)
                            downloaded += read
                            if (totalBytes > 0) {
                                val pct = ((downloaded * 100L) / totalBytes).toInt().coerceIn(0, 100)
                                if (pct != lastEmittedPct) {
                                    lastEmittedPct = pct
                                    emitProgress(pct, downloaded, totalBytes)
                                }
                            }
                        }
                        output.flush()
                    }
                }

                if (apkFile.exists()) apkFile.delete()
                if (!tempFile.renameTo(apkFile)) {
                    tempFile.copyTo(apkFile, overwrite = true)
                    tempFile.delete()
                }

                emitProgress(100, apkFile.length(), apkFile.length())

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                    !reactApplicationContext.packageManager.canRequestPackageInstalls()
                ) {
                    val permIntent = Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:${reactApplicationContext.packageName}")
                    ).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    reactApplicationContext.startActivity(permIntent)
                    promise.reject(
                        "PERMISSION_REQUIRED",
                        "Download complete! Enable 'Allow from this source' for ChronaBook, then tap Install Update."
                    )
                    return@execute
                }

                launchApkInstaller(apkFile)
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject(
                    "DOWNLOAD_ERROR",
                    e.localizedMessage ?: "Unable to download update inside the app."
                )
            } finally {
                try {
                    connection?.disconnect()
                } catch (_: Exception) {
                }
            }
        }
    }
}

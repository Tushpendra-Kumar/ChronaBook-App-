package com.codebytushu.chronabook

import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class AudioPlayerModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private var mediaPlayer: MediaPlayer? = null
  private var isPrepared = false

  override fun getName(): String = "AudioPlayerModule"

  private fun releasePlayer() {
    try {
      mediaPlayer?.let {
        if (it.isPlaying) {
          it.stop()
        }
        it.reset()
        it.release()
      }
    } catch (_: Exception) {
    } finally {
      mediaPlayer = null
      isPrepared = false
    }
  }

  private fun emitEvent(eventName: String) {
    try {
      if (reactContext.hasActiveReactInstance()) {
        reactContext
          .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit(eventName, null)
      }
    } catch (_: Exception) {
    }
  }

  @ReactMethod
  fun addListener(eventName: String) {
    // Required for NativeEventEmitter compatibility
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required for NativeEventEmitter compatibility
  }

  @ReactMethod
  fun loadAndPlay(source: String, promise: Promise) {
    try {
      releasePlayer()
      val player = MediaPlayer()
      mediaPlayer = player
      player.setAudioAttributes(
        AudioAttributes.Builder()
          .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
          .setUsage(AudioAttributes.USAGE_MEDIA)
          .build()
      )

      if (source.startsWith("http://") || source.startsWith("https://")) {
        player.setDataSource(source)
      } else {
        val uri = if (source.startsWith("file://") || source.startsWith("content://")) {
          Uri.parse(source)
        } else {
          Uri.parse("file://$source")
        }
        player.setDataSource(reactContext, uri)
      }

      var settled = false
      player.setOnPreparedListener { mp ->
        if (mediaPlayer !== mp) return@setOnPreparedListener
        isPrepared = true
        try {
          mp.start()
          if (!settled) {
            settled = true
            val result = Arguments.createMap().apply {
              putDouble("durationMs", mp.duration.toDouble())
            }
            promise.resolve(result)
          }
        } catch (e: Exception) {
          if (!settled) {
            settled = true
            promise.reject("PLAY_ERROR", e.message, e)
          }
        }
      }

      player.setOnCompletionListener { mp ->
        if (mediaPlayer !== mp) return@setOnCompletionListener
        emitEvent("AudioPlayerEnded")
      }

      player.setOnErrorListener { mp, what, extra ->
        if (mediaPlayer !== mp) return@setOnErrorListener true
        isPrepared = false
        if (!settled) {
          settled = true
          promise.reject("AUDIO_ERROR", "Playback error (what=$what, extra=$extra)")
        } else {
          emitEvent("AudioPlayerError")
        }
        true
      }

      player.prepareAsync()
    } catch (e: Exception) {
      releasePlayer()
      promise.reject("LOAD_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun pause(promise: Promise) {
    try {
      mediaPlayer?.let {
        if (isPrepared && it.isPlaying) {
          it.pause()
        }
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("PAUSE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun resume(promise: Promise) {
    try {
      mediaPlayer?.let {
        if (isPrepared && !it.isPlaying) {
          it.start()
        }
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("RESUME_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun stop(promise: Promise) {
    releasePlayer()
    promise.resolve(true)
  }

  @ReactMethod
  fun seekTo(positionMs: Double, promise: Promise) {
    try {
      mediaPlayer?.let {
        if (isPrepared) {
          it.seekTo(positionMs.toInt().coerceAtLeast(0))
        }
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("SEEK_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun getStatus(promise: Promise) {
    try {
      val mp = mediaPlayer
      val map = Arguments.createMap()
      if (mp != null && isPrepared) {
        map.putBoolean("hasTrack", true)
        map.putBoolean("isPlaying", mp.isPlaying)
        map.putDouble("positionMs", mp.currentPosition.toDouble())
        map.putDouble("durationMs", mp.duration.toDouble())
      } else {
        map.putBoolean("hasTrack", false)
        map.putBoolean("isPlaying", false)
        map.putDouble("positionMs", 0.0)
        map.putDouble("durationMs", 0.0)
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("STATUS_ERROR", e.message, e)
    }
  }

  override fun invalidate() {
    releasePlayer()
    super.invalidate()
  }
}

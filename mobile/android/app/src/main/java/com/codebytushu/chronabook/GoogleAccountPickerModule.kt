package com.codebytushu.chronabook

import android.accounts.AccountManager
import android.app.Activity
import android.content.Intent
import android.os.Build
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class GoogleAccountPickerModule(
  private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

  companion object {
    private const val PICK_GOOGLE_ACCOUNT_REQUEST = 48102
  }

  private var pendingPromise: Promise? = null

  private val activityEventListener = object : BaseActivityEventListener() {
    override fun onActivityResult(
      activity: Activity,
      requestCode: Int,
      resultCode: Int,
      data: Intent?
    ) {
      if (requestCode != PICK_GOOGLE_ACCOUNT_REQUEST) return

      val promise = pendingPromise ?: return
      pendingPromise = null

      if (resultCode == Activity.RESULT_OK && data != null) {
        val email = data.getStringExtra(AccountManager.KEY_ACCOUNT_NAME)?.trim().orEmpty()
        val accountType = data.getStringExtra(AccountManager.KEY_ACCOUNT_TYPE)?.trim().orEmpty()
        if (email.isNotEmpty()) {
          val map = Arguments.createMap().apply {
            putString("email", email)
            putString("accountType", accountType)
          }
          promise.resolve(map)
        } else {
          promise.reject("NO_ACCOUNT", "No Google account email was returned.")
        }
      } else {
        promise.reject("CANCELLED", "Google account selection was cancelled.")
      }
    }
  }

  init {
    reactContext.addActivityEventListener(activityEventListener)
  }

  override fun getName(): String = "GoogleAccountPicker"

  @ReactMethod
  fun pickGoogleAccount(promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Current activity is unavailable.")
      return
    }

    if (pendingPromise != null) {
      pendingPromise?.reject("CANCELLED", "Superseded by a new Google account request.")
      pendingPromise = null
    }

    pendingPromise = promise

    try {
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        AccountManager.newChooseAccountIntent(
          null,
          null,
          arrayOf("com.google"),
          "Choose a Google account for ChronaBook",
          null,
          null,
          null
        )
      } else {
        @Suppress("DEPRECATION")
        AccountManager.newChooseAccountIntent(
          null,
          null,
          arrayOf("com.google"),
          true,
          null,
          null,
          null,
          null
        )
      }
      activity.startActivityForResult(intent, PICK_GOOGLE_ACCOUNT_REQUEST)
    } catch (e: Exception) {
      pendingPromise = null
      promise.reject("PICKER_ERROR", e.message ?: "Unable to launch Google account picker.")
    }
  }
}

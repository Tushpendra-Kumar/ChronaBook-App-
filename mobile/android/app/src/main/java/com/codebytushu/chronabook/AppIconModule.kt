package com.codebytushu.chronabook

import android.content.ComponentName
import android.content.pm.PackageManager
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class AppIconModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "AppIconModule"

  @ReactMethod
  fun setIcon(mode: String, promise: Promise) {
    try {
      val context = reactApplicationContext
      val pm = context.packageManager
      val pkg = context.packageName

      val defaultAlias = ComponentName(pkg, "$pkg.MainActivityDefault")
      val proAlias = ComponentName(pkg, "$pkg.MainActivityPro")

      val enablePro = mode.equals("pro", ignoreCase = true)

      val desiredProState = if (enablePro)
        PackageManager.COMPONENT_ENABLED_STATE_ENABLED
      else
        PackageManager.COMPONENT_ENABLED_STATE_DISABLED

      val desiredDefaultState = if (enablePro)
        PackageManager.COMPONENT_ENABLED_STATE_DISABLED
      else
        PackageManager.COMPONENT_ENABLED_STATE_ENABLED

      val currentProState = pm.getComponentEnabledSetting(proAlias)
      val currentDefaultState = pm.getComponentEnabledSetting(defaultAlias)

      if (enablePro) {
        if (currentProState != desiredProState) {
          pm.setComponentEnabledSetting(proAlias, desiredProState, PackageManager.DONT_KILL_APP)
        }
        if (currentDefaultState != desiredDefaultState) {
          pm.setComponentEnabledSetting(defaultAlias, desiredDefaultState, PackageManager.DONT_KILL_APP)
        }
      } else {
        if (currentDefaultState != desiredDefaultState) {
          pm.setComponentEnabledSetting(defaultAlias, desiredDefaultState, PackageManager.DONT_KILL_APP)
        }
        if (currentProState != desiredProState) {
          pm.setComponentEnabledSetting(proAlias, desiredProState, PackageManager.DONT_KILL_APP)
        }
      }

      promise.resolve(if (enablePro) "pro" else "default")
    } catch (e: Exception) {
      promise.reject("APP_ICON_ERROR", e.message, e)
    }
  }
}

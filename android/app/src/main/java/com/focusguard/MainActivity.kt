package com.focusguard

import android.content.Intent
import android.content.res.Configuration
import android.os.Build
import android.os.Bundle
import androidx.activity.OnBackPressedCallback
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.focusguard.monitor.MonitoringResume
import com.focusguard.permissions.NotificationPermission
import com.focusguard.react.TurboModuleEventDispatchers
import com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory

class MainActivity : ReactActivity() {

  /**
   * Predictive back is opted in, so the system no longer calls [onBackPressed].
   * React Native only bridges that on API 36, and its callback disables itself
   * before JS runs, which finishes the activity instead of popping the stack.
   * This callback stays enabled until JS asks for the default back.
   */
  private val stackBackCallback =
      object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
          if (reactActivityDelegate.onBackPressed()) {
            return
          }

          isEnabled = false
          onBackPressedDispatcher.onBackPressed()
          isEnabled = true
        }
      }

  override fun getMainComponentName(): String = "Keept"

  override fun onCreate(savedInstanceState: Bundle?) {
    installSplashScreen()
    supportFragmentManager.fragmentFactory = RNScreensFragmentFactory()
    // Screen fragments must not be restored from saved state (react-native-screens).
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      onBackPressedDispatcher.addCallback(this, stackBackCallback)
    }
    SystemBarAppearance.apply(this)
    // After update/boot, FGS may be off while MMKV still says monitoring is on.
    MonitoringResume.ensureRunning(this)
  }

  override fun invokeDefaultOnBackPressed() {
    stackBackCallback.isEnabled = false
    super.invokeDefaultOnBackPressed()
    stackBackCallback.isEnabled = true
  }

  override fun onResume() {
    super.onResume()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      stackBackCallback.isEnabled = true
    }
    // Retry if onCreate start was blocked or pending resume survived a failed attempt.
    MonitoringResume.ensureRunning(this)
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    SystemBarAppearance.apply(this)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
  }

  override fun onRequestPermissionsResult(
      requestCode: Int,
      permissions: Array<out String>,
      grantResults: IntArray,
  ) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults)

    if (requestCode == NotificationPermission.REQUEST_CODE_POST_NOTIFICATIONS) {
      TurboModuleEventDispatchers.emitPermissionsChanged(applicationContext)
    }
  }

  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName)
}

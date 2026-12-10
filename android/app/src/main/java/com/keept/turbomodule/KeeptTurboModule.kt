package com.keept.turbomodule

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.WritableMap
import android.os.Handler
import android.os.Looper
import com.focusguard.DailyUsageRepository
import com.focusguard.SettingsRepository
import com.focusguard.TrackingConfigRepository
import com.focusguard.apps.InstalledAppsRepository
import com.focusguard.monitor.MonitorPermissions
import com.focusguard.monitor.MonitorServiceHelper
import com.focusguard.monitor.NotificationPermissions
import com.focusguard.monitor.OverlayAccess
import com.focusguard.monitor.UsageAccess
import com.focusguard.permissions.BatteryOptimizationAccess
import com.focusguard.permissions.PermissionRequester
import com.focusguard.platform.AppInfo
import com.focusguard.react.TurboModuleEventDispatchers
import com.focusguard.usage.LocalDayChangeNotifier
import com.focusguard.react.ReactNativeMappers
import com.focusguard.service.FocusGuardMonitorService
import com.focusguard.storage.MmkvCryptKeyStore
import com.focusguard.storage.NativeMonitoringSnapshot
import com.focusguard.storage.NativeSettingsSnapshot
import com.focusguard.storage.NativeTrackingSnapshot
import com.focusguard.crashlytics.NativeErrorReporter
import com.focusguard.widget.WidgetUpdater
import java.util.concurrent.Executors

/** Codegen Turbo Module — thin bridge over the Keept Android domain layer. */
class KeeptTurboModule(
    reactContext: ReactApplicationContext,
) : NativeKeeptTurboModuleSpec(reactContext) {

  private val appContext = reactContext.applicationContext
  private val permissionRequester =
      PermissionRequester(appContext) { reactApplicationContext.currentActivity }
  private val installedAppsRepository = InstalledAppsRepository(appContext)
  private val dailyUsageRepository = DailyUsageRepository.getInstance(appContext)
  private val ioExecutor = Executors.newSingleThreadExecutor()
  private val mainHandler = Handler(Looper.getMainLooper())
  private val emitPermissionsChangedRunnable = Runnable { emitPermissionsChanged() }
  private val emitLocalDayChangedCallback = { dayKey: String -> emitLocalDayChanged(dayKey) }
  private val emitMonitorServiceStateCallback = { isRunning: Boolean ->
    emitMonitorServiceStateChanged(isRunning)
  }
  private val emitTrackedUsageChangedCallback: (Map<String, Long>) -> Unit = { usageByPackage ->
    emitTrackedUsageChanged(usageByPackage)
  }

  private val emitPermissionsChangedCallback = { queuePermissionsChangedEmit() }
  private val permissionsLifecycleListener =
      object : LifecycleEventListener {
        override fun onHostResume() {
          LocalDayChangeNotifier.checkAndNotify(appContext)
          TurboModuleEventDispatchers.replayPendingMonitorServiceState()
          queuePermissionsChangedEmit()
        }

        override fun onHostPause() {
          mainHandler.removeCallbacks(emitPermissionsChangedRunnable)
        }

        override fun onHostDestroy() {
          mainHandler.removeCallbacks(emitPermissionsChangedRunnable)
        }
      }

  init {
    TurboModuleEventDispatchers.registerPermissionsChanged(emitPermissionsChangedCallback)
    TurboModuleEventDispatchers.registerLocalDayChanged(emitLocalDayChangedCallback)
    TurboModuleEventDispatchers.registerMonitorServiceState(emitMonitorServiceStateCallback)
    TurboModuleEventDispatchers.registerTrackedUsageChanged(emitTrackedUsageChangedCallback)
    reactApplicationContext.addLifecycleEventListener(permissionsLifecycleListener)
  }

  override fun invalidate() {
    mainHandler.removeCallbacks(emitPermissionsChangedRunnable)
    TurboModuleEventDispatchers.unregisterPermissionsChanged(emitPermissionsChangedCallback)
    TurboModuleEventDispatchers.unregisterLocalDayChanged(emitLocalDayChangedCallback)
    TurboModuleEventDispatchers.unregisterMonitorServiceState(emitMonitorServiceStateCallback)
    TurboModuleEventDispatchers.unregisterTrackedUsageChanged(emitTrackedUsageChangedCallback)
    reactApplicationContext.removeLifecycleEventListener(permissionsLifecycleListener)
    ioExecutor.shutdown()
    super.invalidate()
  }

  override fun checkForPermission(): Boolean = UsageAccess.hasAccess(appContext)

  override fun checkForSystemAlertWindowPermission(): Boolean = OverlayAccess.hasAccess(appContext)

  override fun checkForNotificationsPermission(): Boolean =
      NotificationPermissions.hasPostNotificationsPermission(appContext)

  override fun checkForIgnoreBatteryOptimizationsPermission(): Boolean =
      BatteryOptimizationAccess.isExempt(appContext)

  override fun checkForManifestMonitorPermissions(): Boolean =
      MonitorPermissions.hasManifestMonitorPermissions(appContext)

  override fun startMonitorService(): WritableMap =
      MonitorServiceHelper.start(appContext).toWritableMap()

  override fun stopMonitorService() {
    MonitorServiceHelper.stop(appContext)
  }

  override fun isMonitorServiceRunning(): Boolean = MonitorServiceHelper.isRunning()

  override fun requestUsageStatsPermission() {
    permissionRequester.requestUsageAccess()
  }

  override fun requestSystemAlertWindowPermission() {
    permissionRequester.requestOverlayAccess()
  }

  override fun requestNotificationsPermission() {
    permissionRequester.requestNotifications()
  }

  override fun openNotificationsSettings() {
    permissionRequester.openNotificationSettings()
  }

  override fun requestIgnoreBatteryOptimizationsPermission() {
    permissionRequester.requestBatteryOptimizationExemption()
  }

  override fun getInstalledApplications(promise: Promise) {
    ioExecutor.execute {
      try {
        val apps = installedAppsRepository.getLaunchableApps()
        promise.resolve(ReactNativeMappers.toInstalledAppsArray(apps))
      } catch (error: Exception) {
        NativeErrorReporter.recordNonFatal(error, "KeeptTurboModule.getInstalledApplications")
        promise.reject("installed_apps_failed", error.message, error)
      }
    }
  }

  override fun getPackagesUsageToday(packageNames: ReadableArray, promise: Promise) {
    ioExecutor.execute {
      try {
        val requestedPackages =
            (0 until packageNames.size())
                .mapNotNull { index -> packageNames.getString(index)?.takeIf { it.isNotEmpty() } }

        val fromLive = FocusGuardMonitorService.getLiveUsageMsForPackages(requestedPackages)
        val fromRepository = dailyUsageRepository.getTodayForegroundMsForPackages(requestedPackages)
        val usageByPackage =
            if (fromLive == null) {
              fromRepository
            } else {
              requestedPackages.associateWith { packageName ->
                maxOf(fromRepository[packageName] ?: 0L, fromLive[packageName] ?: 0L)
              }
            }

        promise.resolve(ReactNativeMappers.toPackageUsageArray(usageByPackage))
      } catch (error: Exception) {
        NativeErrorReporter.recordNonFatal(error, "KeeptTurboModule.getPackagesUsageToday")
        promise.reject("usage_stats_failed", error.message, error)
      }
    }
  }

  override fun getAppDisplayName(): String = AppInfo.getDisplayName(appContext)

  override fun getAppVersion(): String = AppInfo.getVersionName()

  override fun getMmkvEncryptionKey(): String = MmkvCryptKeyStore.getOrCreate(appContext)

  override fun isMmkvEncrypted(): Boolean = MmkvCryptKeyStore.isEncrypted(appContext)

  override fun captureMmkvPlaintextBackup() {
    // Android copies the plaintext store in KeeptMmkv.prepare before reKey.
  }

  override fun markMmkvEncrypted() {
    MmkvCryptKeyStore.markEncrypted(appContext)
  }

  override fun invalidateNativeInstalledAppsCache() {
    installedAppsRepository.invalidateCache()
  }

  override fun invalidateNativeUsageCache() {
    dailyUsageRepository.invalidateCache()
  }

  override fun syncTrackingConfig(snapshotJson: String) {
    NativeTrackingSnapshot.write(snapshotJson)
    TrackingConfigRepository.invalidateCache()
    WidgetUpdater.scheduleUpdate(appContext, force = true)
  }

  override fun syncMonitoringState(snapshotJson: String) {
    NativeMonitoringSnapshot.write(snapshotJson)
    WidgetUpdater.scheduleUpdate(appContext, force = true)
  }

  override fun syncSettingsConfig(snapshotJson: String) {
    NativeSettingsSnapshot.write(snapshotJson)
    SettingsRepository.invalidateCache()
    WidgetUpdater.scheduleUpdate(appContext, force = true)
  }

  override fun requestScreenTimeAuthorization(promise: Promise) {
    promise.resolve(false)
  }

  override fun presentFamilyActivityPicker(promise: Promise) {
    promise.resolve(Arguments.createArray())
  }

  private fun queuePermissionsChangedEmit() {
    mainHandler.removeCallbacks(emitPermissionsChangedRunnable)
    mainHandler.post(emitPermissionsChangedRunnable)
  }

  private fun emitPermissionsChanged() {
    MonitorPermissions.invalidateCache()
    reactApplicationContext.runOnUiQueueThread {
      if (!reactApplicationContext.hasActiveReactInstance()) {
        return@runOnUiQueueThread
      }

      runCatching {
        emitOnPermissionsChanged(
            Arguments.createMap().apply {
              putDouble("changedAtMs", System.currentTimeMillis().toDouble())
            },
        )
      }.onFailure { error ->
        NativeErrorReporter.recordNonFatal(error, "KeeptTurboModule.emitOnPermissionsChanged")
      }
    }
  }

  private fun emitLocalDayChanged(dayKey: String) {
    reactApplicationContext.runOnUiQueueThread {
      if (!reactApplicationContext.hasActiveReactInstance()) {
        TurboModuleEventDispatchers.storePendingLocalDayChanged(dayKey)
        return@runOnUiQueueThread
      }

      runCatching {
        emitOnLocalDayChanged(
            Arguments.createMap().apply {
              putString("dayKey", dayKey)
              putDouble("changedAtMs", System.currentTimeMillis().toDouble())
            },
        )
      }.onSuccess {
        LocalDayChangeNotifier.markDayChangeNotified(dayKey)
      }.onFailure { error ->
        NativeErrorReporter.recordNonFatal(error, "KeeptTurboModule.emitOnLocalDayChanged")
      }
    }
  }

  private fun emitMonitorServiceStateChanged(isRunning: Boolean) {
    reactApplicationContext.runOnUiQueueThread {
      if (!reactApplicationContext.hasActiveReactInstance()) {
        TurboModuleEventDispatchers.storePendingMonitorServiceState(isRunning)
        return@runOnUiQueueThread
      }

      runCatching {
        emitOnMonitorServiceStateChanged(
            Arguments.createMap().apply {
              putBoolean("isRunning", isRunning)
              putDouble("changedAtMs", System.currentTimeMillis().toDouble())
            },
        )
      }.onFailure { error ->
        NativeErrorReporter.recordNonFatal(error, "KeeptTurboModule.emitOnMonitorServiceStateChanged")
      }
    }
  }

  private fun emitTrackedUsageChanged(usageByPackage: Map<String, Long>) {
    val packages = Arguments.createArray()
    for ((packageName, usageMs) in usageByPackage) {
      packages.pushMap(
          Arguments.createMap().apply {
            putString("packageName", packageName)
            putDouble("usageMs", usageMs.toDouble())
          },
      )
    }

    reactApplicationContext.runOnUiQueueThread {
      if (!reactApplicationContext.hasActiveReactInstance()) {
        return@runOnUiQueueThread
      }

      runCatching {
        emitOnTrackedUsageChanged(
            Arguments.createMap().apply {
              putDouble("changedAtMs", System.currentTimeMillis().toDouble())
              putArray("packages", packages)
            },
        )
      }.onFailure { error ->
        NativeErrorReporter.recordNonFatal(error, "KeeptTurboModule.emitOnTrackedUsageChanged")
      }
    }
  }

  companion object {
    const val NAME = NativeKeeptTurboModuleSpec.NAME
  }
}

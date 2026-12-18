package com.focusguard.apps

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import java.util.concurrent.Callable
import java.util.concurrent.Executors

/** Lists launchable apps installed on the device (excluding this app). */
internal class InstalledAppsRepository(
    context: Context,
) {
    private val appContext = context.applicationContext
    private val packageManager = appContext.packageManager
    private val iconCache = AppIconCache(appContext)
    private val ownPackage = appContext.packageName
    private val iconExecutor =
        Executors.newFixedThreadPool(Runtime.getRuntime().availableProcessors().coerceIn(2, 4))
    @Volatile
    private var cachedLaunchableApps: List<InstalledApp>? = null

    data class InstalledApp(
        val packageName: String,
        val appName: String,
        val appImage: String,
        val category: String,
    )

    fun getLaunchableApps(): List<InstalledApp> {
        cachedLaunchableApps?.let { return it }

        synchronized(this) {
            cachedLaunchableApps?.let { return it }
            return loadLaunchableApps().also { cachedLaunchableApps = it }
        }
    }

    private fun loadLaunchableApps(): List<InstalledApp> {
        val launcherIntent =
            Intent(Intent.ACTION_MAIN, null).apply { addCategory(Intent.CATEGORY_LAUNCHER) }
        val launchableApps =
            packageManager.queryIntentActivities(launcherIntent, PackageManager.MATCH_ALL)

        val seenPackages = linkedSetOf<String>()
        val pending = ArrayList<PendingApp>(launchableApps.size)

        for (resolveInfo in launchableApps) {
            val packageName = resolveInfo.activityInfo.packageName
            if (packageName == ownPackage || !seenPackages.add(packageName)) {
                continue
            }

            try {
                val appInfo = packageManager.getApplicationInfo(packageName, 0)
                pending.add(
                    PendingApp(
                        packageName = packageName,
                        appName = packageManager.getApplicationLabel(appInfo).toString(),
                        category = AppCategoryMapper.fromApplicationInfo(appInfo),
                    ),
                )
            } catch (_: PackageManager.NameNotFoundException) {
                // Package was uninstalled between query and lookup.
            }
        }

        val iconUris =
            pending.map { app ->
                iconExecutor.submit(Callable { iconCache.getUri(app.packageName) })
            }

        return pending.mapIndexed { index, app ->
            InstalledApp(
                packageName = app.packageName,
                appName = app.appName,
                appImage = iconUris[index].get(),
                category = app.category,
            )
        }
    }

    private data class PendingApp(
        val packageName: String,
        val appName: String,
        val category: String,
    )

    fun invalidateCache() {
        cachedLaunchableApps = null
    }
}

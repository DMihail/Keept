package com.focusguard

import android.app.usage.UsageEvents
import android.app.usage.UsageEventsQuery
import android.app.usage.UsageStatsManager
import android.os.Build
import androidx.annotation.RequiresApi
import com.focusguard.usage.UsageEventTypes

/** Coalesced API 35+ foreground detection shared by the monitor poll loop and [ForegroundPollWake]. */
internal object ForegroundEventsQuery {
    @Volatile
    private var cachedAtMs = 0L

    @Volatile
    private var cachedPackage: String? = null

    @RequiresApi(Build.VERSION_CODES.VANILLA_ICE_CREAM)
    fun queryLatestResumedPackage(
        usageStatsManager: UsageStatsManager,
        bypassCoalesce: Boolean = false,
    ): String? {
        val now = System.currentTimeMillis()
        val cached = cachedPackage

        if (!bypassCoalesce && cached != null && now - cachedAtMs <= COALESCE_MS) {
            return cached
        }

        val detected = queryLatestResumedPackageUncached(usageStatsManager, sinceMs = null)
        cachedPackage = detected
        cachedAtMs = now
        return detected
    }

    /**
     * Resume events in `(sinceMs, now)`. Null means the window had no foreground start,
     * which the idle wake treats as "foreground unchanged".
     */
    @RequiresApi(Build.VERSION_CODES.VANILLA_ICE_CREAM)
    fun queryLatestResumedPackageSince(
        usageStatsManager: UsageStatsManager,
        sinceMs: Long,
    ): String? = queryLatestResumedPackageUncached(usageStatsManager, sinceMs)

    @RequiresApi(Build.VERSION_CODES.VANILLA_ICE_CREAM)
    private fun queryLatestResumedPackageUncached(
        usageStatsManager: UsageStatsManager,
        sinceMs: Long?,
    ): String? {
        val endTime = System.currentTimeMillis()
        val startTime = sinceMs ?: (endTime - EVENTS_WINDOW_MS)
        if (startTime >= endTime) {
            return null
        }

        val query =
            UsageEventsQuery.Builder(startTime, endTime)
                .setEventTypes(*UsageEventTypes.FOREGROUND_START_EVENT_TYPES)
                .build()

        val events = usageStatsManager.queryEvents(query) ?: return null
        val event = UsageEvents.Event()
        var currentApp: String? = null

        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            currentApp = event.packageName
        }

        return currentApp
    }

    private val COALESCE_MS = 500L
    private val EVENTS_WINDOW_MS = 60_000L
}

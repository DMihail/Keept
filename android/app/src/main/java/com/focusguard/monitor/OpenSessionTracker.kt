package com.focusguard.monitor

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import com.focusguard.usage.UsageEventTypes

/**
 * Derives packages with an open foreground session from UsageEvents start/end pairing.
 *
 * Unlike "last resumed" heuristics, this keeps tracked apps visible in split-screen and PiP
 * until they receive ACTIVITY_PAUSED / MOVE_TO_BACKGROUND.
 *
 * A quiet window refreshes sticky timestamps so a long stay in one app stays open. The
 * [STICKY_RETAIN_MS] safety valve starts only after a later window contains some other
 * foreground event and still does not end this package (missed pause).
 */
internal object OpenSessionTracker {
    private const val WINDOW_MS = 60_000L
    /** Drop sticky opens that never re-confirm after this long (missed ACTIVITY_PAUSED). */
    internal const val STICKY_RETAIN_MS = 30L * 60L * 1_000L

    private val lock = Any()
    private val stickyOpenAtMs = mutableMapOf<String, Long>()

    fun clear() {
        synchronized(lock) {
            stickyOpenAtMs.clear()
        }
    }

    fun scanOpenPackages(
        usageStatsManager: UsageStatsManager,
        nowMs: Long = System.currentTimeMillis(),
    ): Set<String> {
        val startTime = nowMs - WINDOW_MS
        val events = usageStatsManager.queryEvents(startTime, nowMs) ?: return mergeSticky(emptySet(), emptySet(), nowMs)
        val event = UsageEvents.Event()
        val openInWindow = mutableSetOf<String>()
        val endedInWindow = mutableSetOf<String>()

        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            applyEvent(openInWindow, endedInWindow, event.packageName, event.eventType)
        }

        return mergeSticky(openInWindow, endedInWindow, nowMs)
    }

    internal fun openPackagesFromEvents(
        events: List<OpenSessionEvent>,
        nowMs: Long = System.currentTimeMillis(),
    ): Set<String> {
        val openInWindow = mutableSetOf<String>()
        val endedInWindow = mutableSetOf<String>()

        for (event in events) {
            applyEvent(openInWindow, endedInWindow, event.packageName, event.eventType)
        }

        return mergeSticky(openInWindow, endedInWindow, nowMs)
    }

    private fun mergeSticky(
        openInWindow: Set<String>,
        endedInWindow: Set<String>,
        nowMs: Long,
    ): Set<String> =
        synchronized(lock) {
            for (packageName in endedInWindow) {
                stickyOpenAtMs.remove(packageName)
            }
            for (packageName in openInWindow) {
                stickyOpenAtMs[packageName] = nowMs
            }

            val quietWindow = openInWindow.isEmpty() && endedInWindow.isEmpty()
            if (quietWindow) {
                for (packageName in stickyOpenAtMs.keys) {
                    stickyOpenAtMs[packageName] = nowMs
                }
            } else {
                val expired =
                    stickyOpenAtMs
                        .filter { (packageName, confirmedAtMs) ->
                            packageName !in openInWindow && nowMs - confirmedAtMs > STICKY_RETAIN_MS
                        }
                        .keys
                for (packageName in expired) {
                    stickyOpenAtMs.remove(packageName)
                }
            }

            stickyOpenAtMs.keys.toSet()
        }

    private fun applyEvent(
        openInWindow: MutableSet<String>,
        endedInWindow: MutableSet<String>,
        packageName: String?,
        eventType: Int,
    ) {
        val resolvedPackage = packageName?.takeIf { it.isNotEmpty() } ?: return

        when {
            UsageEventTypes.isForegroundStart(eventType) -> {
                openInWindow.add(resolvedPackage)
                endedInWindow.remove(resolvedPackage)
            }
            UsageEventTypes.isForegroundEnd(eventType) -> {
                openInWindow.remove(resolvedPackage)
                endedInWindow.add(resolvedPackage)
            }
        }
    }
}

internal data class OpenSessionEvent(
    val packageName: String,
    val eventType: Int,
)

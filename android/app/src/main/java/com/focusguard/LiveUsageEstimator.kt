package com.focusguard

/**
 * Combines persisted daily usage from [DailyUsageRepository] with open foreground
 * sessions, because [android.app.usage.UsageStatsManager] often lags by several minutes.
 *
 * Supports multiple concurrent sessions (split-screen / PiP) so each open tracked package
 * accrues wall-clock independently.
 */
class LiveUsageEstimator(
    private val dailyUsageRepository: DailyUsageRepository,
) {

    private val lock = Any()
    private val sessionStartedAtMsByPackage = mutableMapOf<String, Long>()
    private val baselineMsByPackage = mutableMapOf<String, Long>()

    fun onTrackedAppForeground(packageName: String) {
        synchronized(lock) {
        if (sessionStartedAtMsByPackage.containsKey(packageName)) {
            return
        }

        sessionStartedAtMsByPackage[packageName] = System.currentTimeMillis()
        val persistedMs = dailyUsageRepository.getTodayForegroundMs(packageName)
        val previousEstimate = baselineMsByPackage[packageName] ?: 0L
        baselineMsByPackage[packageName] = maxOf(previousEstimate, persistedMs)
        }
    }

    fun isSessionActiveFor(packageName: String): Boolean =
        synchronized(lock) { sessionStartedAtMsByPackage.containsKey(packageName) }

    /** Starts sessions for [activePackages] and flushes any package that left the set. */
    fun syncActiveSessions(activePackages: Set<String>) {
        synchronized(lock) {
        val inactive = sessionStartedAtMsByPackage.keys.filter { packageName -> packageName !in activePackages }
        for (packageName in inactive) {
            flushSession(packageName)
            sessionStartedAtMsByPackage.remove(packageName)
        }

        for (packageName in activePackages) {
            onTrackedAppForeground(packageName)
        }
        }
    }

    fun clearSession() {
        synchronized(lock) {
        flushActiveSessions()
        sessionStartedAtMsByPackage.clear()
        }
    }

    /** Clears stale per-package baselines after a local day rollover. */
    fun clearBaselinesForNewDay() {
        synchronized(lock) {
        flushActiveSessions()
        baselineMsByPackage.clear()
        sessionStartedAtMsByPackage.clear()
        }
    }

    fun getEffectiveUsageMs(packageName: String): Long =
        getEffectiveUsageMsForPackages(setOf(packageName))[packageName] ?: 0L

    /** Batches one [DailyUsageRepository] read for all non-active packages. */
    fun getEffectiveUsageMsForPackages(packageNames: Set<String>): Map<String, Long> {
        if (packageNames.isEmpty()) {
            return emptyMap()
        }

        val nowMs = System.currentTimeMillis()
        val sessions: Map<String, Long>
        val baselines: Map<String, Long>
        val inactivePackages: List<String>
        synchronized(lock) {
            sessions = sessionStartedAtMsByPackage.toMap()
            baselines = baselineMsByPackage.toMap()
            inactivePackages =
                packageNames.filter { packageName -> packageName !in sessions }
        }
        val persistedByPackage =
            if (inactivePackages.isEmpty()) {
                emptyMap()
            } else {
                dailyUsageRepository.getTodayForegroundMsForPackages(inactivePackages)
            }

        return packageNames.associateWith { packageName ->
            val sessionStartedAtMs = sessions[packageName]
            if (sessionStartedAtMs != null && sessionStartedAtMs > 0L) {
                val baselineMs = baselines[packageName] ?: 0L
                val sessionMs = (nowMs - sessionStartedAtMs).coerceAtLeast(0L)
                baselineMs + sessionMs
            } else {
                val persistedMs = persistedByPackage[packageName] ?: 0L
                maxOf(persistedMs, baselines[packageName] ?: 0L)
            }
        }
    }

    private fun flushActiveSessions() {
        val packages = sessionStartedAtMsByPackage.keys.toList()
        for (packageName in packages) {
            flushSession(packageName)
            sessionStartedAtMsByPackage.remove(packageName)
        }
    }

    private fun flushSession(packageName: String) {
        val sessionStartedAtMs = sessionStartedAtMsByPackage[packageName] ?: return

        if (sessionStartedAtMs <= 0L) {
            return
        }

        val persistedMs = dailyUsageRepository.getTodayForegroundMs(packageName)
        val baselineMs = baselineMsByPackage[packageName] ?: persistedMs
        val sessionMs = (System.currentTimeMillis() - sessionStartedAtMs).coerceAtLeast(0L)
        baselineMsByPackage[packageName] = maxOf(baselineMs + sessionMs, persistedMs)
    }
}

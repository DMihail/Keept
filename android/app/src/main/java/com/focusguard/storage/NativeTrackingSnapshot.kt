package com.focusguard.storage

import org.json.JSONObject

/** Flat tracking snapshot written via Turbo Module [syncTrackingConfig] (or JS MMKV when native is unavailable). */
internal object NativeTrackingSnapshot {

    data class Snapshot(
        val trackedApps: List<String>,
        val limitsJson: JSONObject?,
    )

    private val cache =
        JsonSnapshotCache(PersistSchema.NATIVE_TRACKING_SNAPSHOT_KEY, ::parse)

    fun read(): Snapshot? = cache.read()

    fun write(snapshotJson: String) {
        cache.write(snapshotJson)
    }

    fun invalidateCache() {
        cache.invalidate()
    }

    private fun parse(raw: String): Snapshot? =
        parseSnapshotJson(raw) { root ->
            if (!root.isWithinSnapshotVersion(PersistSchema.NATIVE_TRACKING_SNAPSHOT_VERSION)) {
                return@parseSnapshotJson null
            }

            val trackedApps =
                root.optJSONArray("trackedApps")?.let { apps ->
                    (0 until apps.length()).mapNotNull { index ->
                        apps.optString(index).takeIf { it.isNotEmpty() }
                    }
                } ?: emptyList()

            Snapshot(trackedApps = trackedApps, limitsJson = root.optJSONObject("limitsByAppKey"))
        }
}

package com.focusguard.storage

import org.json.JSONObject

/**
 * Flat monitoring snapshot written via Turbo Module [syncMonitoringState]
 * (or JS MMKV when native is unavailable).
 *
 * In-process memory cache skips MMKV [decodeString] on the FGS poll loop; writers must
 * go through [write] (or [invalidateCache]) so multi-process MMKV updates are visible.
 */
internal object NativeMonitoringSnapshot {

    data class Snapshot(val isMonitoring: Boolean)

    private val cache =
        JsonSnapshotCache(PersistSchema.NATIVE_MONITORING_SNAPSHOT_KEY, ::parse)

    fun read(): Snapshot? =
        cache.read {
            val migrated = migrateFromLegacyZustand() ?: return@read null
            buildJson(migrated.isMonitoring)
        }

    fun write(snapshotJson: String) {
        cache.write(snapshotJson)
    }

    fun invalidateCache() {
        cache.invalidate()
    }

    private fun parse(raw: String): Snapshot? =
        parseSnapshotJson(raw) { root ->
            if (!root.isWithinSnapshotVersion(PersistSchema.NATIVE_MONITORING_SNAPSHOT_VERSION)) {
                return@parseSnapshotJson null
            }

            Snapshot(isMonitoring = root.optBoolean("isMonitoring", false))
        }

    private fun migrateFromLegacyZustand(): Snapshot? {
        val raw =
            KeeptStorage.mmkv.decodeString(PersistSchema.LEGACY_MONITORING_STORAGE_KEY) ?: return null
        val state =
            ZustandPersistReader.readStateIfCompatible(
                raw,
                PersistSchema.LEGACY_MONITORING_PERSIST_VERSION,
                PersistSchema.LEGACY_MONITORING_STORAGE_KEY,
            ) ?: return null
        return Snapshot(isMonitoring = state.optBoolean("isMonitoring", false))
    }

    private fun buildJson(isMonitoring: Boolean): String =
        JSONObject()
            .put("version", PersistSchema.NATIVE_MONITORING_SNAPSHOT_VERSION)
            .put("isMonitoring", isMonitoring)
            .toString()
}

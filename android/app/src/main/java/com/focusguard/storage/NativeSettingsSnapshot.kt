package com.focusguard.storage

import org.json.JSONObject

/**
 * Flat settings snapshot written via Turbo Module [syncSettingsConfig]
 * (or JS MMKV when native is unavailable).
 *
 * In-process memory cache skips MMKV [decodeString] after the first load; writers must
 * go through [write] (or [invalidateCache]).
 */
internal object NativeSettingsSnapshot {

    data class Snapshot(
        val themePreference: String,
        val notificationsEnabled: Boolean,
    )

    private val cache =
        JsonSnapshotCache(PersistSchema.NATIVE_SETTINGS_SNAPSHOT_KEY, ::parse)

    fun read(): Snapshot? =
        cache.read {
            val migrated = migrateFromLegacyZustand() ?: return@read null
            buildJson(migrated.themePreference, migrated.notificationsEnabled)
        }

    fun write(snapshotJson: String) {
        cache.write(snapshotJson)
    }

    fun invalidateCache() {
        cache.invalidate()
    }

    private fun parse(raw: String): Snapshot? =
        parseSnapshotJson(raw) { root ->
            if (!root.isWithinSnapshotVersion(PersistSchema.NATIVE_SETTINGS_SNAPSHOT_VERSION)) {
                return@parseSnapshotJson null
            }

            Snapshot(
                themePreference = root.optString("themePreference", "system"),
                notificationsEnabled = root.optBoolean("notificationsEnabled", true),
            )
        }

    private fun migrateFromLegacyZustand(): Snapshot? {
        val raw =
            KeeptStorage.mmkv.decodeString(PersistSchema.LEGACY_SETTINGS_STORAGE_KEY) ?: return null
        val state =
            ZustandPersistReader.readStateIfCompatible(
                raw,
                PersistSchema.LEGACY_SETTINGS_PERSIST_VERSION,
                PersistSchema.LEGACY_SETTINGS_STORAGE_KEY,
            ) ?: return null
        return Snapshot(
            themePreference = state.optString("themePreference", "system"),
            notificationsEnabled = state.optBoolean("notificationsEnabled", true),
        )
    }

    private fun buildJson(themePreference: String, notificationsEnabled: Boolean): String =
        JSONObject()
            .put("version", PersistSchema.NATIVE_SETTINGS_SNAPSHOT_VERSION)
            .put("themePreference", themePreference)
            .put("notificationsEnabled", notificationsEnabled)
            .toString()
}

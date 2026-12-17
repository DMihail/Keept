package com.focusguard.storage

import org.json.JSONObject

/**
 * One in-process cache for a flat JSON snapshot stored in MMKV.
 * Writers must go through [write] so a later [read] does not decode the same string again.
 */
internal class JsonSnapshotCache<T>(
    private val storageKey: String,
    private val parse: (String) -> T?,
) {
    private var loaded = false
    private var cached: T? = null

    fun read(migrateJson: (() -> String?)? = null): T? {
        if (loaded) {
            return cached
        }

        val stored = KeeptStorage.mmkv.decodeString(storageKey)
        if (stored != null) {
            return commit(stored)
        }

        val migrated = migrateJson?.invoke()
        if (migrated != null) {
            KeeptStorage.mmkv.encode(storageKey, migrated)
            return commit(migrated)
        }

        loaded = true
        cached = null
        return null
    }

    fun write(snapshotJson: String): T? {
        KeeptStorage.mmkv.encode(storageKey, snapshotJson)
        return commit(snapshotJson)
    }

    fun invalidate() {
        loaded = false
        cached = null
    }

    private fun commit(raw: String): T? {
        val parsed = parse(raw)
        loaded = true
        cached = parsed
        return parsed
    }
}

internal fun <T> parseSnapshotJson(raw: String, read: (JSONObject) -> T?): T? =
    try {
        read(JSONObject(raw))
    } catch (_: Exception) {
        null
    }

internal fun JSONObject.isWithinSnapshotVersion(maxVersion: Int): Boolean = optInt("version", 0) <= maxVersion

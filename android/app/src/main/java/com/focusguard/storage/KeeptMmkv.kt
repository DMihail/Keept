package com.focusguard.storage

import android.content.Context
import com.tencent.mmkv.MMKV

/** Shared MMKV instance for JS Zustand persistence and native monitor reads. */
internal object KeeptMmkv {
    @Volatile
    private var cryptKey: String? = null

    /**
     * Encrypts an existing plaintext store once, then keeps later opens on the device-bound key.
     * Call from [android.app.Application.onCreate] immediately after [MMKV.initialize] and before
     * any other `keept-storage` read.
     */
    fun prepare(context: Context) {
        val key = MmkvCryptKeyStore.getOrCreate(context)
        cryptKey = key

        if (MmkvCryptKeyStore.isEncrypted(context)) {
            return
        }

        val plain = MMKV.mmkvWithID(PersistSchema.MMKV_INSTANCE_ID, MMKV.MULTI_PROCESS_MODE)
        check(plain.reKey(key)) { "Failed to encrypt keept-storage" }
        plain.close()
        MmkvCryptKeyStore.markEncrypted(context)
    }

    val instance: MMKV by lazy {
        val key = cryptKey ?: error("KeeptMmkv.prepare() was not called — MMKV crypt key is missing")
        // AES-128, matching reKey(key) and the 16-byte key used by JS recrypt.
        MMKV.mmkvWithID(PersistSchema.MMKV_INSTANCE_ID, MMKV.MULTI_PROCESS_MODE, key)
    }
}

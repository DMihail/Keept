package com.focusguard.storage

import android.content.Context
import com.tencent.mmkv.MMKV
import java.io.File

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
            deletePlaintextBackup(context)
            return
        }

        // A crash after reKey used to leave an encrypted file with no marker. The next launch
        // then opened it without the key. Restore the plaintext copy and encrypt again.
        if (plaintextBackupExists(context)) {
            restorePlaintextBackup(context)
        }
        capturePlaintextBackup(context)

        val plain = MMKV.mmkvWithID(PersistSchema.MMKV_INSTANCE_ID, MMKV.MULTI_PROCESS_MODE)
        val encrypted = plain.reKey(key)
        plain.close()
        check(encrypted) { "Failed to encrypt keept-storage" }
        MmkvCryptKeyStore.markEncrypted(context)
        deletePlaintextBackup(context)
    }

    private fun mmkvDirectory(context: Context): File = File(context.filesDir, "mmkv")

    private fun backupDirectory(context: Context): File = File(context.noBackupFilesDir, "keept-mmkv-plain-backup")

    private fun storeFiles(): List<String> =
        listOf(PersistSchema.MMKV_INSTANCE_ID, "${PersistSchema.MMKV_INSTANCE_ID}.crc")

    private fun plaintextBackupExists(context: Context): Boolean =
        storeFiles().any { name -> File(backupDirectory(context), name).isFile }

    private fun capturePlaintextBackup(context: Context) {
        val destination = backupDirectory(context)
        destination.mkdirs()
        for (name in storeFiles()) {
            val source = File(mmkvDirectory(context), name)
            val backup = File(destination, name)
            if (source.isFile) {
                source.copyTo(backup, overwrite = true)
            } else if (backup.exists()) {
                backup.delete()
            }
        }
    }

    private fun restorePlaintextBackup(context: Context) {
        val destination = mmkvDirectory(context)
        destination.mkdirs()
        for (name in storeFiles()) {
            val backup = File(backupDirectory(context), name)
            val live = File(destination, name)
            if (backup.isFile) {
                backup.copyTo(live, overwrite = true)
            } else if (live.exists()) {
                live.delete()
            }
        }
    }

    private fun deletePlaintextBackup(context: Context) {
        backupDirectory(context).deleteRecursively()
    }

    val instance: MMKV by lazy {
        val key = cryptKey ?: error("KeeptMmkv.prepare() was not called — MMKV crypt key is missing")
        // AES-128, matching reKey(key) and the 16-byte key used by JS recrypt.
        MMKV.mmkvWithID(PersistSchema.MMKV_INSTANCE_ID, MMKV.MULTI_PROCESS_MODE, key)
    }
}

package com.focusguard.storage

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Device-bound AES-128 key for the shared `keept-storage` MMKV file.
 * The raw key is wrapped by an Android Keystore key and is never written in plaintext.
 */
internal object MmkvCryptKeyStore {
    const val KEY_LENGTH = 16

    private const val ANDROID_KEYSTORE = "AndroidKeyStore"
    private const val WRAP_ALIAS = "keept-mmkv-wrap"
    private const val KEY_FILE = "mmkv-crypt-key.bin"
    private const val MARKER_FILE = "keept-mmkv-encrypted"
    private const val GCM_TAG_BITS = 128
    private const val GCM_IV_LENGTH = 12
    private const val CIPHER = "AES/GCM/NoPadding"
    private const val ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"

    private val lock = Any()

    fun getOrCreate(context: Context): String =
        synchronized(lock) {
            val file = keyFile(context)
            if (file.isFile) {
                val existing = file.readBytes()
                if (existing.size <= GCM_IV_LENGTH) {
                    check(!isEncrypted(context)) { "keept-storage is encrypted but the device key is missing" }
                } else {
                    return@synchronized unwrap(existing)
                }
            } else {
                check(!isEncrypted(context)) { "keept-storage is encrypted but the device key is missing" }
            }

            val key = generateKey()
            file.parentFile?.mkdirs()
            file.writeBytes(wrap(key))
            key
        }

    fun isEncrypted(context: Context): Boolean {
        val marker = markerFile(context)
        return marker.isFile && marker.length() > 0
    }

    fun markEncrypted(context: Context) {
        val marker = markerFile(context)
        if (marker.isFile && marker.length() > 0) {
            return
        }

        marker.parentFile?.mkdirs()
        val temporary = File(marker.parentFile, "${marker.name}.tmp")
        temporary.outputStream().use { stream ->
            stream.write(byteArrayOf(1))
            stream.fd.sync()
        }
        if (!temporary.renameTo(marker)) {
            temporary.delete()
            error("Failed to mark keept-storage as encrypted")
        }
    }

    private fun keyFile(context: Context): File = File(context.noBackupFilesDir, KEY_FILE)

    private fun markerFile(context: Context): File = File(context.filesDir, MARKER_FILE)

    private fun generateKey(): String {
        val random = java.security.SecureRandom()
        return buildString(KEY_LENGTH) {
            repeat(KEY_LENGTH) {
                append(ALPHABET[random.nextInt(ALPHABET.length)])
            }
        }
    }

    private fun wrapKey(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        val existing = keyStore.getKey(WRAP_ALIAS, null) as? SecretKey
        if (existing != null) {
            return existing
        }

        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
        val spec =
            KeyGenParameterSpec.Builder(
                WRAP_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build()
        generator.init(spec)
        return generator.generateKey()
    }

    private fun wrap(key: String): ByteArray {
        val cipher = Cipher.getInstance(CIPHER)
        cipher.init(Cipher.ENCRYPT_MODE, wrapKey())
        val iv = cipher.iv
        check(iv.size == GCM_IV_LENGTH) { "Unexpected GCM IV length ${iv.size}" }
        return iv + cipher.doFinal(key.toByteArray(Charsets.UTF_8))
    }

    private fun unwrap(payload: ByteArray): String {
        val iv = payload.copyOfRange(0, GCM_IV_LENGTH)
        val ciphertext = payload.copyOfRange(GCM_IV_LENGTH, payload.size)
        val cipher = Cipher.getInstance(CIPHER)
        cipher.init(Cipher.DECRYPT_MODE, wrapKey(), GCMParameterSpec(GCM_TAG_BITS, iv))
        val key = cipher.doFinal(ciphertext).toString(Charsets.UTF_8)
        check(key.length == KEY_LENGTH) { "MMKV crypt key has unexpected length" }
        return key
    }
}

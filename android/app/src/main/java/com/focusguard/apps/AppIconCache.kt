package com.focusguard.apps

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
import android.net.Uri
import java.io.File
import java.io.FileOutputStream

/** Caches launcher icons as PNG files under `cacheDir/app_icons/`. */
internal class AppIconCache(
    private val context: Context,
) {
    private val iconDir = File(context.cacheDir, "app_icons")

    fun getUri(packageName: String): String {
        return try {
            val iconFile = File(iconDir, "$packageName.png")
            if (iconFile.exists()) {
                return Uri.fromFile(iconFile).toString()
            }

            iconDir.mkdirs()

            val drawable = context.packageManager.getApplicationIcon(packageName)
            val bitmap = drawable.toBitmap(ICON_SIZE_PX)
            val tempFile = File(iconDir, "$packageName.png.tmp")

            FileOutputStream(tempFile).use { stream ->
                bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)
            }
            bitmap.recycle()

            if (!tempFile.renameTo(iconFile)) {
                tempFile.copyTo(iconFile, overwrite = true)
                tempFile.delete()
            }

            Uri.fromFile(iconFile).toString()
        } catch (_: Exception) {
            ""
        }
    }

    /** Draws at the dashboard icon size instead of the launcher's full intrinsic bitmap. */
    private fun Drawable.toBitmap(size: Int): Bitmap =
        Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888).also { bmp ->
            Canvas(bmp).also { canvas ->
                setBounds(0, 0, size, size)
                draw(canvas)
            }
        }

    private companion object {
        const val ICON_SIZE_PX = 96
    }
}

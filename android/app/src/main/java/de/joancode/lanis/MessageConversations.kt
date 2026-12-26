package de.joancode.lanis

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.drawable.Icon
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.Person

object MessageConversations {
    const val PENDING_CLEANUP = "conversationCleanupPending"
    private const val PREFIX = "lanis-messages-"

    fun attach(context: Context, builder: NotificationCompat.Builder, intent: Intent,
               tag: String, sender: String?, body: String) {
        if (Build.VERSION.SDK_INT < 30 || sender.isNullOrBlank()) return
        val uri = intent.data ?: return
        val thread = uri.getQueryParameter("conversation")
        if (uri.path != "/messages" || thread.isNullOrBlank() || tag != PREFIX + thread) return
        if (!body.startsWith("$sender: ")) return
        // Never allow an outstanding cleanup to revoke a successor account's shortcut.
        if (!retryCleanup(context) || AppLock.enabled(context)) return
        val subject = body.removePrefix("$sender: ").ifBlank { "Neue Nachricht" }
        val person = Person.Builder().setName(sender).build()
        // Launcher restrictions must never prevent delivery of the original alert.
        runCatching {
            val shortcut = ShortcutInfo.Builder(context, tag)
                .setShortLabel(sender)
                .setIcon(Icon.createWithResource(context, R.mipmap.ic_launcher))
                .setIntent(intent)
                .setPerson(android.app.Person.Builder().setName(sender).build())
                .setLongLived(true)
                .build()
            context.getSystemService(ShortcutManager::class.java).pushDynamicShortcut(shortcut)
            builder.setShortcutId(tag).setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setStyle(NotificationCompat.MessagingStyle(Person.Builder().setName("Ich").build())
                    .addMessage(subject, System.currentTimeMillis(), person))
        }
    }

    // Android associates dynamic shortcuts with the active MAIN/LAUNCHER alias.
    fun moveToLauncher(context: Context, launcher: ComponentName) {
        if (Build.VERSION.SDK_INT < 30) return
        synchronized(NativeStore.lock) {
            if (!retryCleanup(context) || AppLock.enabled(context)) return
            runCatching {
                val manager = context.getSystemService(ShortcutManager::class.java)
                val moves = manager.dynamicShortcuts
                    .filter { it.id.startsWith(PREFIX) && it.activity != launcher }
                    .map { ShortcutInfo.Builder(context, it.id).setActivity(launcher).build() }
                if (moves.isNotEmpty()) manager.updateShortcuts(moves)
            }
        }
    }

    private fun preferences(context: Context) =
        context.getSharedPreferences(AppLock.PREFERENCES, Context.MODE_PRIVATE)

    // Called under NativeStore.lock, before deleting the vault or changing opt-in.
    fun clear(context: Context) {
        if (Build.VERSION.SDK_INT < 30) return
        preferences(context).edit().putBoolean(PENDING_CLEANUP, true).commit()
        retryCleanup(context)
    }

    fun retryCleanup(context: Context): Boolean = synchronized(NativeStore.lock) {
        if (Build.VERSION.SDK_INT < 30) return@synchronized true
        val prefs = preferences(context)
        if (!prefs.getBoolean(PENDING_CLEANUP, false)) return@synchronized true
        val cleaned = runCatching {
            val manager = context.getSystemService(ShortcutManager::class.java)
            val flags = ShortcutManager.FLAG_MATCH_DYNAMIC or ShortcutManager.FLAG_MATCH_CACHED or
                ShortcutManager.FLAG_MATCH_PINNED
            fun conversations() = manager.getShortcuts(flags).filter { it.id.startsWith(PREFIX) }
            val shortcuts = conversations()
            if (shortcuts.isEmpty()) return@runCatching true

            // Disabled pins can remain visible. Android only updates enabled shortcuts.
            fun neutralPin(pin: ShortcutInfo) = ShortcutInfo.Builder(context, pin.id)
                    .setShortLabel("LANIS")
                    .setPerson(android.app.Person.Builder().setName("LANIS").build())
                    .setIntent(Intent(context, MainActivity::class.java).setAction(Intent.ACTION_MAIN))
                    .build()
            val pins = shortcuts.filter { it.isPinned }
            val updated = runCatching {
                // Replace disabled stale pins with safe targets before disabling again.
                pins.filter { !it.isEnabled && it.shortLabel?.toString() != "LANIS" }
                    .forEach { manager.pushDynamicShortcut(neutralPin(it)) }
                val enabled = pins.filter { it.isEnabled }.map(::neutralPin)
                enabled.isEmpty() || manager.updateShortcuts(enabled)
            }.getOrDefault(false)
            val ids = shortcuts.map { it.id }
            runCatching { manager.removeLongLivedShortcuts(ids) }
            manager.disableShortcuts(ids)
            updated && conversations().all {
                !it.isEnabled && !it.isDynamic && !it.isCached && it.shortLabel?.toString() == "LANIS"
            }
        }.getOrDefault(false)
        cleaned && prefs.edit().remove(PENDING_CLEANUP).commit()
    }
}

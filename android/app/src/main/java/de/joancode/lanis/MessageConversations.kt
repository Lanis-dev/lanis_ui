package de.joancode.lanis

import android.content.Context
import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.drawable.Icon
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.Person

object MessageConversations {
    private const val PREFIX = "lanis-messages-"

    fun attach(context: Context, builder: NotificationCompat.Builder, intent: Intent,
               tag: String, sender: String?, body: String) {
        if (Build.VERSION.SDK_INT < 30 || sender.isNullOrBlank()) return
        val uri = intent.data ?: return
        val thread = uri.getQueryParameter("conversation")
        if (uri.path != "/messages" || thread.isNullOrBlank() || tag != PREFIX + thread) return
        if (!body.startsWith("$sender: ")) return
        val subject = body.removePrefix("$sender: ").ifBlank { "Neue Nachricht" }
        val person = Person.Builder().setName(sender).build()
        // Launcher restrictions must never prevent delivery of the original alert.
        runCatching {
            val shortcut = ShortcutInfo.Builder(context, tag)
                .setShortLabel(sender)
                .setIcon(Icon.createWithResource(context, R.mipmap.ic_launcher))
                .setIntent(intent)
                .setPerson(person.toAndroidPerson())
                .setLongLived(true)
                .build()
            context.getSystemService(ShortcutManager::class.java).pushDynamicShortcut(shortcut)
            builder.setShortcutId(tag).setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setStyle(NotificationCompat.MessagingStyle(Person.Builder().setName("Ich").build())
                    .addMessage(subject, System.currentTimeMillis(), person))
        }
    }

    fun clear(context: Context) {
        if (Build.VERSION.SDK_INT < 30) return
        runCatching {
            val manager = context.getSystemService(ShortcutManager::class.java)
            val flags = ShortcutManager.FLAG_MATCH_DYNAMIC or ShortcutManager.FLAG_MATCH_CACHED or
                ShortcutManager.FLAG_MATCH_PINNED
            val ids = manager.getShortcuts(flags).map { it.id }.filter { it.startsWith(PREFIX) }
            if (ids.isNotEmpty()) {
                manager.removeLongLivedShortcuts(ids)
                manager.disableShortcuts(ids)
            }
        }
    }
}

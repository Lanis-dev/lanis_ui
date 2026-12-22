package de.joancode.lanis

import android.app.*
import android.content.*
import android.net.Uri
import android.os.Build
import android.service.notification.Condition
import android.service.notification.ZenPolicy
import androidx.annotation.RequiresApi
import com.getcapacitor.JSObject
import org.json.JSONObject
import java.time.Instant
import java.util.concurrent.Executors

class SchoolModeReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val pending = goAsync()
        executor.execute {
            try { SchoolMode.refresh(context, intent.action == Intent.ACTION_BOOT_COMPLETED) }
            finally { pending.finish() }
        }
    }
    companion object { private val executor = Executors.newSingleThreadExecutor() }
}

object SchoolMode {
    fun refresh(context: Context, boot: Boolean = false) {
        if (Build.VERSION.SDK_INT < 29) return
        if (!context.getSharedPreferences("schoolRule", Context.MODE_PRIVATE).contains("id")) return
        runCatching { reconcile(context, boot = boot) }
    }

    private fun alarm(context: Context) = PendingIntent.getBroadcast(context, 0,
        Intent(context, SchoolModeReceiver::class.java), PendingIntent.FLAG_IMMUTABLE)

    fun stop(context: Context) {
        if (Build.VERSION.SDK_INT < 29) return
        context.getSystemService(AlarmManager::class.java).cancel(alarm(context))
        val prefs = context.getSharedPreferences("schoolRule", Context.MODE_PRIVATE)
        val id = prefs.getString("id", null) ?: return
        val manager = context.getSystemService(NotificationManager::class.java)
        if (manager.isNotificationPolicyAccessGranted) {
            if (manager.getAutomaticZenRule(id) != null) check(manager.removeAutomaticZenRule(id))
            prefs.edit().clear().commit()
        }
    }

    @RequiresApi(29)
    private fun policy(config: JSONObject) = ZenPolicy.Builder()
        .allowCalls(config.optInt("calls", ZenPolicy.PEOPLE_TYPE_STARRED).coerceIn(1, 4))
        .allowMessages(config.optInt("messages", ZenPolicy.PEOPLE_TYPE_NONE).coerceIn(1, 4))
        .allowRepeatCallers(config.optBoolean("repeat", true))
        .allowAlarms(config.optBoolean("alarms", true))
        .allowMedia(config.optBoolean("media"))
        .allowReminders(config.optBoolean("reminders"))
        .allowEvents(config.optBoolean("events"))
        .allowSystem(false)
        .showPeeking(config.optBoolean("popups"))
        .showInAmbientDisplay(config.optBoolean("ambient", true))
        .showInNotificationList(true)
        .build()

    @RequiresApi(29)
    fun reconcile(context: Context, change: JSONObject? = null, boot: Boolean = false): JSObject = synchronized(NativeStore.lock) {
        val state = NativeStore.read(context)
        val config = change ?: state.optJSONObject("schoolMode") ?: JSONObject()
        val manager = context.getSystemService(NotificationManager::class.java)
        val alarms = context.getSystemService(AlarmManager::class.java)
        val access = manager.isNotificationPolicyAccessGranted
        val exact = Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()
        val result = JSObject().apply {
            put("access", access)
            put("today", java.time.LocalDate.now(WidgetModel.zone).toString())
            put("exact", exact)
            put("config", config)
        }
        val session = state.optJSONObject("session")
        val signedIn = !session?.optString("auth_refresh_token").isNullOrEmpty() &&
            session?.has("__lanis_account_deletion_recovery") != true
        if (change != null) {
            check(signedIn)
            check(access || !config.optBoolean("enabled"))
        }
        if (!signedIn || !config.optBoolean("enabled")) {
            stop(context)
        } else if (access) {
            val prefs = context.getSharedPreferences("schoolRule", Context.MODE_PRIVATE)
            val oldId = prefs.getString("id", null)
            val existing = oldId?.let { manager.getAutomaticZenRule(it) }
            val uri = Uri.parse("condition://${context.packageName}/school")
            // Recreate a deleted rule only after an explicit user action.
            if (existing == null && change == null) {
                alarms.cancel(alarm(context))
                result.put("missing", true)
                return@synchronized result
            }
            val id = if (existing == null) {
                checkNotNull(manager.addAutomaticZenRule(AutomaticZenRule("Schulmodus", null,
                    ComponentName(context, MainActivity::class.java), uri, policy(config),
                    NotificationManager.INTERRUPTION_FILTER_PRIORITY, true))).also {
                    prefs.edit().clear().putString("id", it).commit()
                }
            } else {
                if (change != null && existing.zenPolicy != policy(config)) {
                    existing.zenPolicy = policy(config)
                    check(manager.updateAutomaticZenRule(checkNotNull(oldId), existing))
                    // Android 10–14 clears the condition when updating a rule.
                    prefs.edit().remove("active").apply()
                }
                result.put("disabled", !existing.isEnabled)
                checkNotNull(oldId)
            }
            val now = Instant.now()
            val holidays = WidgetHoliday.read(state.optJSONObject("widgetPreferences"))
            val next = schoolWindows(WidgetModel.lessons(state.optJSONObject("timetable")), config, holidays)
                .firstOrNull { it.end > now }
            val active = next != null && next.start <= now
            val boundary = if (active) next?.end else next?.start
            val intent = alarm(context)
            if (boundary == null) alarms.cancel(intent) else {
                result.put("boundary", boundary.toEpochMilli())
                if (exact) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, boundary.toEpochMilli(), intent)
                else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, boundary.toEpochMilli(), intent)
            }
            // Avoid reasserting an active condition after a manual snooze.
            if (existing?.isEnabled == false) {
                prefs.edit().remove("active").apply()
            } else if (boot || !prefs.contains("active") || prefs.getBoolean("active", false) != active) {
                manager.setAutomaticZenRuleState(id, Condition(uri, "Stundenplan",
                    if (active) Condition.STATE_TRUE else Condition.STATE_FALSE))
                prefs.edit().putBoolean("active", active).commit()
            }
            result.put("scheduled", active)
        }
        if (change != null) {
            state.put("schoolMode", config)
            NativeStore.write(context, state)
        }
        result
    }
}

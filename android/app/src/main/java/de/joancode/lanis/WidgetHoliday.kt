package de.joancode.lanis

import org.json.JSONObject
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

data class WidgetHoliday(val start: LocalDate, val end: LocalDate, val name: String, val back: LocalDate, val lastSchoolDay: LocalDate? = null) {
    fun title(today: LocalDate): String = when {
        today < start -> name
        today.monthValue == 12 && today.dayOfMonth in 24..26 -> "Frohe Weihnachten!"
        today.monthValue == 12 && today.dayOfMonth == 31 -> "Guten Rutsch!"
        today.dayOfYear == 1 -> "Frohes neues Jahr!"
        else -> name
    }

    fun scene(today: LocalDate): String = when {
        today.monthValue == 12 && today.dayOfMonth in 24..26 -> "✨  🎄  🎁"
        today.dayOfYear == 1 || today.monthValue == 12 && today.dayOfMonth == 31 -> "✨  🎆  ✨"
        name == "Weihnachtsferien" -> "❄️  ⛄  ❄️"
        name == "Sommerferien" -> "🌊  🏖️  ☀️"
        name == "Osterferien" -> "🌷  🐇  🌷"
        name == "Herbstferien" -> "🍂  🦔  🍁"
        else -> "☕  🥐"
    }

    fun detail() = "Die Schule beginnt wieder am " + back.format(DateTimeFormatter.ofPattern("EEEE, d. MMMM", Locale.GERMAN)) + "."

    companion object {
        fun read(preferences: JSONObject?): List<WidgetHoliday> {
            val ranges = preferences?.optJSONArray("holidays") ?: return emptyList()
            return (0 until ranges.length()).mapNotNull { index ->
                runCatching {
                    val range = ranges.getJSONObject(index)
                    WidgetHoliday(LocalDate.parse(range.getString("start")), LocalDate.parse(range.getString("end")),
                        range.getString("name"), LocalDate.parse(range.getString("back")),
                        runCatching { LocalDate.parse(range.optString("lastSchoolDay")) }.getOrNull())
                }.getOrNull()
            }
        }
    }
}

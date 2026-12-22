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

    fun artwork() = when (name) {
        "Weihnachtsferien" -> R.drawable.break_winter
        "Sommerferien" -> R.drawable.break_summer
        "Osterferien" -> R.drawable.break_spring
        "Herbstferien" -> R.drawable.break_autumn
        else -> R.drawable.break_hills
    }

    fun started(now: java.time.Instant, lessons: List<WidgetModel.Lesson>, data: JSONObject?): Boolean {
        val today = now.atZone(WidgetModel.zone).toLocalDate()
        if (today >= start) return today <= end
        val last = lastSchoolDay ?: return false
        if (today != last) return today > last
        val days = data?.optJSONArray("days") ?: return false
        if (!data.isNull("exams_error") && data.optString("exams_error").isNotBlank()) return false
        if ((0 until days.length()).none { days.optJSONObject(it)?.optString("date") == today.toString() }) return false
        if (lessons.any { it.date == today && !it.cancelled && it.endInstant()?.isAfter(now) != false }) return false
        return true
    }

    fun detail() = "Die Schule beginnt wieder am " + back.format(DateTimeFormatter.ofPattern("EEEE, d. MMMM", Locale.GERMAN)) + "."

    companion object {
        fun read(preferences: JSONObject?): List<WidgetHoliday> {
            val ranges = preferences?.optJSONArray("holidays") ?: return emptyList()
            val parsed = (0 until ranges.length()).mapNotNull { index ->
                runCatching {
                    val range = ranges.getJSONObject(index)
                    WidgetHoliday(LocalDate.parse(range.getString("start")), LocalDate.parse(range.getString("end")),
                        range.getString("name"), LocalDate.parse(range.getString("back")),
                        runCatching { LocalDate.parse(range.optString("lastSchoolDay")) }.getOrNull())
                }.getOrNull()
            }
            // Calendars saved by older app versions did not include the last school day.
            return parsed.map { holiday ->
                if (holiday.lastSchoolDay != null || !holiday.name.endsWith("ferien")) holiday
                else {
                    var day = holiday.start.minusDays(1)
                    while (day.dayOfWeek.value > 5 || parsed.any { day in it.start..it.end }) day = day.minusDays(1)
                    holiday.copy(lastSchoolDay = day)
                }
            }
        }
    }
}

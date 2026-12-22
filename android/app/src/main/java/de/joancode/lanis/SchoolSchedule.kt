package de.joancode.lanis

import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate

internal data class SchoolWindow(val start: Instant, val end: Instant)

internal fun schoolWindows(
    lessons: List<WidgetModel.Lesson>,
    options: JSONObject,
    holidays: List<WidgetHoliday> = emptyList(),
): List<SchoolWindow> {
    fun isHoliday(date: LocalDate) = holidays.any { date in it.start..it.end }
    val days = options.optInt("days", 127)
    val gap = options.optInt("gap", -1)
    val before = options.optInt("before", 5).coerceIn(0, 120) * 60L
    val after = options.optInt("after").coerceIn(0, 120) * 60L
    val windows = mutableListOf<SchoolWindow>()
    val skipDate = options.optString("skipDate")
    lessons.filter {
        val weekday = 1 shl (it.date.dayOfWeek.value - 1)
        !it.cancelled && it.date.toString() != skipDate && days and weekday != 0 && !isHoliday(it.date)
    }
        .groupBy { it.date }.toSortedMap().forEach { (date, day) ->
            // A lesson on a neighbouring day must not extend DND into a holiday.
            val earliest = if (before > 0 && isHoliday(date.minusDays(1)))
                date.atStartOfDay(WidgetModel.zone).toInstant() else Instant.MIN
            val latest = if (after > 0 && isHoliday(date.plusDays(1)))
                date.plusDays(1).atStartOfDay(WidgetModel.zone).toInstant() else Instant.MAX
            val blocks = mutableListOf<SchoolWindow>()
            day.mapNotNull {
                val start = it.startInstant() ?: return@mapNotNull null
                val end = it.endInstant() ?: return@mapNotNull null
                if (start < end) SchoolWindow(start, end) else null
            }.sortedBy { it.start }.forEach { lesson ->
                val last = blocks.lastOrNull()
                if (last != null && (gap < 0 || lesson.start <= last.end.plusSeconds(gap * 60L))) {
                    blocks[blocks.lastIndex] = last.copy(end = maxOf(last.end, lesson.end))
                } else blocks.add(lesson)
            }
            // Padding can close a short break, so merge again after applying it.
            for (block in blocks) {
                val start = maxOf(earliest, block.start.minusSeconds(before))
                val end = minOf(latest, block.end.plusSeconds(after))
                val last = windows.lastOrNull()
                if (last != null && start <= last.end) {
                    windows[windows.lastIndex] = last.copy(end = maxOf(last.end, end))
                } else windows.add(SchoolWindow(start, end))
            }
        }
    return windows
}

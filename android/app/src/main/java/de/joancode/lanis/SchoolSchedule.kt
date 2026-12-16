package de.joancode.lanis

import org.json.JSONObject
import java.time.Instant

internal data class SchoolWindow(val start: Instant, val end: Instant)

internal fun schoolWindows(lessons: List<WidgetModel.Lesson>, options: JSONObject): List<SchoolWindow> {
    val days = options.optInt("days", 127)
    val gap = options.optInt("gap", -1)
    val before = options.optInt("before", 5).coerceIn(0, 120) * 60L
    val after = options.optInt("after").coerceIn(0, 120) * 60L
    val windows = mutableListOf<SchoolWindow>()
    val skipDate = options.optString("skipDate")
    lessons.filter {
        val weekday = 1 shl (it.date.dayOfWeek.value - 1)
        !it.cancelled && it.date.toString() != skipDate && days and weekday != 0
    }
        .groupBy { it.date }.toSortedMap().forEach { (_, day) ->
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
                val start = block.start.minusSeconds(before)
                val end = block.end.plusSeconds(after)
                val last = windows.lastOrNull()
                if (last != null && start <= last.end) {
                    windows[windows.lastIndex] = last.copy(end = maxOf(last.end, end))
                } else windows.add(SchoolWindow(start, end))
            }
        }
    return windows
}

package de.joancode.lanis

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDate

class SchoolScheduleTest {
    private val monday = LocalDate.parse("2026-03-30")
    private fun lesson(start: String, end: String, cancelled: Boolean = false) =
        WidgetModel.Lesson(monday, start, end, "Mathe", "", "", cancelled, false, "", "1")
    private val first = lesson("08:00", "08:45")
    private val second = lesson("09:00", "09:45")

    @Test fun skipsCancellationsAndInvalidTimes() {
        val window = schoolWindows(listOf(second, first.copy(cancelled = true),
            lesson("", ""), lesson("12:00", "11:00")), JSONObject()).single()
        assertEquals("2026-03-30T06:55:00Z", window.start.toString())
        assertEquals(second.endInstant(), window.end)
    }

    @Test fun splitsLongBreaksAndMergesOverlappingPadding() {
        val lessons = listOf(second, first, lesson("08:05", "08:20"))
        val options = JSONObject().put("gap", 14)
        assertEquals(2, schoolWindows(lessons, options).size)
        assertEquals(1, schoolWindows(lessons, options.put("gap", 15)).size)
        assertEquals(1, schoolWindows(lessons, options.put("gap", 0).put("after", 10)).size)
    }

    @Test fun filtersWeekdaysAndKeepsSchoolDaysSeparate() {
        val lessons = listOf(first, second, first.copy(date = monday.plusDays(1)))
        assertEquals(2, schoolWindows(lessons, JSONObject()).size)
        val skip = JSONObject().put("skipDate", monday.toString())
        assertEquals(first.copy(date = monday.plusDays(1)).endInstant(), schoolWindows(lessons, skip).single().end)
        assertEquals(second.endInstant(), schoolWindows(lessons, JSONObject().put("days", 1)).single().end)
        assertTrue(schoolWindows(lessons, JSONObject().put("days", 64)).isEmpty())
    }
}

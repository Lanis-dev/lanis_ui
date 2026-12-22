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

    @Test fun skipsCachedHolidayLessonsAndResumesOnFirstSchoolDay() {
        val holidays = WidgetHoliday.read(JSONObject("""{"holidays":[
            {"start":"2026-12-22","end":"2026-12-22","name":"Beweglicher Ferientag","back":"2027-01-13"},
            {"start":"2026-12-23","end":"2027-01-12","name":"Weihnachtsferien","back":"2027-01-13"}
        ]}"""))
        val closed = listOf("2026-12-22", "2026-12-23", "2027-01-01", "2027-01-12")
            .map { first.copy(date = LocalDate.parse(it)) }
        val returning = first.copy(date = LocalDate.parse("2027-01-13"))
        assertTrue(schoolWindows(closed, JSONObject(), holidays).isEmpty())
        assertEquals(schoolWindows(listOf(returning), JSONObject()),
            schoolWindows(closed + returning, JSONObject(), holidays))
    }

    @Test fun publicHolidayClipsPaddingAtBothBerlinMidnights() {
        val date = LocalDate.parse("2027-05-06")
        val holidays = listOf(WidgetHoliday(date, date, "Christi Himmelfahrt", date.plusDays(1)))
        val options = JSONObject().put("before", 120).put("after", 120)
        val lessons = listOf(
            lesson("23:00", "23:45").copy(date = date.minusDays(1)),
            first.copy(date = date),
            lesson("00:15", "01:00").copy(date = date.plusDays(1)),
        )
        val windows = schoolWindows(lessons, options, holidays)
        assertEquals(2, windows.size)
        assertEquals("2027-05-05T22:00:00Z", windows.first().end.toString())
        assertEquals("2027-05-06T22:00:00Z", windows.last().start.toString())
    }
}

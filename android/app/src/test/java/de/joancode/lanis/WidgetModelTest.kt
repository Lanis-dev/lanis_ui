package de.joancode.lanis

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import java.time.Instant

class WidgetModelTest {
    private fun plan(lessons: String, date: String = "2026-10-16") = JSONObject("""{
        "days":[{"date":"$date","lessons":[$lessons]}],
        "time_slots":[{"period":1,"start_time":"08:00","end_time":"08:45"},{"period":2,"start_time":"08:45","end_time":"09:30"}]
    }""")
    @Test fun examSplitsNumericBlockAndDeadlineDoesNotDelayBreak() {
        val data = plan("""{"subject":"Deutsch","period":2,"duration":2,"start_time":"08:45","end_time":"10:25"}""", "2026-12-22")
        data.put("exams", org.json.JSONArray("""[{"date":"2026-12-22","hours":"3."},
            {"date":"2026-12-22","hours":"Abgabe bis 23:59 Uhr"}]"""))
        val prefs = JSONObject("""{"earlyDismissal":3,"holidays":[{"name":"Weihnachtsferien","start":"2026-12-23",
            "end":"2027-01-12","back":"2027-01-13"}]}""")
        val state = JSONObject().put("timetable", data).put("widgetPreferences", prefs)
        val lessons = WidgetModel.scheduledLessons(state)
        assertEquals(listOf("2", "3"), lessons.map { it.period })
        assertEquals("10:25", lessons.last().end)
        val holiday = WidgetHoliday.read(prefs).single()
        assertEquals("2026-12-22", holiday.lastSchoolDay.toString())
        assertTrue(holiday.started(Instant.parse("2026-12-22T09:25:00Z"), lessons, data))
        data.put("exams_error", "unavailable")
        prefs.put("earlyDismissal", 2)
        assertTrue(WidgetModel.incompleteTimetable(data))
        assertEquals("10:25", WidgetModel.scheduledLessons(state).single().end)
    }

    @Test fun thirdPeriodDismissalAppliesToWidgetsAndSchoolModeOnlyWhenChosen() {
        val data = plan("""{"subject":"Deutsch","period":"3–4","start_time":"09:40","end_time":"11:10"},
            {"subject":"Mathe","period":5,"start_time":"11:30","end_time":"12:15"}""", "2026-12-22")
        val prefs = JSONObject("""{"holidays":[{"name":"Weihnachtsferien","start":"2026-12-23",
            "end":"2027-01-12","back":"2027-01-13","lastSchoolDay":"2026-12-22"}]}""")
        val state = JSONObject().put("timetable", data).put("widgetPreferences", prefs)
        assertEquals(2, WidgetModel.scheduledLessons(state).size)
        prefs.put("earlyDismissal", 4)
        assertEquals("3–4", WidgetModel.scheduledLessons(state).single().period)
        prefs.put("earlyDismissal", 3)
        val shortened = WidgetModel.scheduledLessons(state).single()
        assertEquals("3", shortened.period)
        assertEquals("10:25", shortened.end)
        val holiday = WidgetHoliday.read(prefs).single()
        fun started(time: String) = holiday.started(Instant.parse("2026-12-22T${time}:00Z"), WidgetModel.scheduledLessons(state), data)
        assertFalse(started("09:24"))
        assertTrue(started("09:25"))
        data.put("exams", org.json.JSONArray("""[{"date":"2026-12-22","hours":"3., 4."}]"""))
        assertFalse(started("09:25"))
        assertTrue(started("10:10"))
        data.getJSONArray("time_slots").put(JSONObject("""{"period":3,"end_time":"10:20"}"""))
        val exam = WidgetModel.scheduledLessons(state)
        assertEquals("3–4", exam.single().period)
        assertEquals("2026-12-22T10:10:00Z", schoolWindows(exam, JSONObject()).single().end.toString())
        data.remove("exams")
        val actual = WidgetModel.scheduledLessons(state)
        assertEquals("2026-12-22T09:20:00Z", schoolWindows(actual, JSONObject()).single().end.toString())
        data.getJSONArray("days").getJSONObject(0).put("date", "2026-12-21")
        assertEquals(2, WidgetModel.scheduledLessons(state).size)
    }

    @Test fun currentLessonStaysUntilItsEnd() {
        val lessons = WidgetModel.lessons(plan("""{"subject":"Mathe","period":1,"start_time":"08:00","end_time":"08:45"},{"subject":"Deutsch","period":2,"start_time":"08:45","end_time":"09:30"}"""))
        assertEquals("Mathe", WidgetModel.next(lessons, Instant.parse("2026-10-16T06:20:00Z"))?.subject)
        assertEquals("Deutsch", WidgetModel.next(lessons, Instant.parse("2026-10-16T06:45:00Z"))?.subject)
    }
    @Test fun cancelledLessonsAreSkipped() {
        val lessons = WidgetModel.lessons(plan("""{"subject":"Mathe","period":1,"cancelled":true},{"subject":"Deutsch","period":2}"""))
        assertEquals("Deutsch", WidgetModel.next(lessons, Instant.parse("2026-10-16T05:00:00Z"))?.subject)
    }
    @Test fun outOfRangePeriodInCachedTimetableDoesNotBreakRendering() {
        val lessons = WidgetModel.lessons(plan("""{"subject":"Mathematik","period":"2147483648"},{"subject":"Deutsch","period":2}"""))
        assertEquals(listOf("Deutsch", "Mathematik"), lessons.map { it.subject })
        assertEquals("08:45", lessons.first().start)
        assertEquals("", lessons.last().start)
    }
    @Test fun doubleLessonUsesEndOfLastPeriod() {
        val lesson = WidgetModel.lessons(plan("""{"subject":"Mathe","period":"1–2"}""")).single()
        assertEquals("08:00", lesson.start)
        assertEquals("09:30", lesson.end)
    }
    @Test fun unknownTimesDoNotClaimAStillUpcomingLessonToday() {
        val lessons = WidgetModel.lessons(plan("""{"subject":"Unbekannt","period":9}"""))
        assertNull(WidgetModel.next(lessons, Instant.parse("2026-10-16T12:00:00Z")))
    }
    @Test fun completedCachedWeekDoesNotShowOldLessonsAsNext() {
        val lessons = WidgetModel.lessons(plan("""{"subject":"Alt","period":1}"""))
        assertNull(WidgetModel.next(lessons, Instant.parse("2026-10-19T05:00:00Z")))
    }
    @Test fun winterTimesUseBerlinOffset() {
        val lesson = WidgetModel.lessons(plan("""{"subject":"Mathe","period":1}""", "2026-10-26")).single()
        assertEquals(Instant.parse("2026-10-26T07:45:00Z"), lesson.endInstant())
    }
    @Test fun malformedDaysDoNotCrashRendering() {
        assertTrue(WidgetModel.lessons(JSONObject("""{"days":[null,{"date":"invalid","lessons":[]}]}""")).isEmpty())
        assertTrue(WidgetModel.lessons(null).isEmpty())
    }

    @Test fun aFailedSubstitutionSourceMakesAnOtherwiseSuccessfulTimetableIncomplete() {
        val data = JSONObject("""{"success":true,"days":[],"substitution_sources":[
            {"name":"Schulportal","error":false},{"name":"DSB","error":true}
        ]}""")
        assertTrue(WidgetModel.hasSubstitutionSourceError(data))
        data.getJSONArray("substitution_sources").getJSONObject(1).put("error", false)
        assertFalse(WidgetModel.hasSubstitutionSourceError(data))
        data.remove("substitution_sources")
        assertFalse(WidgetModel.hasSubstitutionSourceError(data))
    }

    private fun week() = JSONObject("""{"days":[
        {"date":"2026-11-13","lessons":[{"subject":"Mathe","period":1,"start_time":"08:00","end_time":"08:45"}]},
        {"date":"2026-11-14","lessons":[]},
        {"date":"2026-11-15","lessons":[]},
        {"date":"2026-11-16","lessons":[]},
        {"date":"2026-11-17","lessons":[{"subject":"Deutsch","period":1,"start_time":"08:00","end_time":"08:45"}]}
    ]}""")
    @Test fun afterSchoolSelectsNextActualSchoolDayAcrossWeekendAndDayOff() {
        val lessons = WidgetModel.lessons(week())
        assertEquals("2026-11-13", WidgetModel.schoolDay(lessons, Instant.parse("2026-11-13T07:44:59Z")).toString())
        assertEquals("2026-11-17", WidgetModel.schoolDay(lessons, Instant.parse("2026-11-13T07:45:00Z")).toString())
        assertEquals("2026-11-17", WidgetModel.schoolDay(lessons, Instant.parse("2026-11-15T11:00:00Z")).toString())
        assertNull(WidgetModel.schoolDay(lessons, Instant.parse("2026-11-17T07:45:00Z")))
    }
    @Test fun currentHighlightUsesHalfOpenLessonWindowAndNeverCancelledLesson() {
        val lesson = WidgetModel.lessons(week()).first()
        assertFalse(WidgetModel.isCurrent(lesson, Instant.parse("2026-11-13T06:59:59Z")))
        assertTrue(WidgetModel.isCurrent(lesson, Instant.parse("2026-11-13T07:00:00Z")))
        assertFalse(WidgetModel.isCurrent(lesson, Instant.parse("2026-11-13T07:45:00Z")))
        assertFalse(WidgetModel.isCurrent(lesson.copy(cancelled = true), Instant.parse("2026-11-13T07:20:00Z")))
    }
    @Test fun hidingSubstitutionsRestoresBaseLessonWithoutChangingSharedCache() {
        val data = plan("""{"subject":"Vertretung","teacher":"Neu","room":"B112","period":1,"cancelled":true,
            "substitution":{"kind":"Entfall"},"original_lesson":{"subject":"Deutsch","teacher":"Alt","room":"A108"}}""")
        val visible = WidgetModel.lessons(data).single()
        val hidden = WidgetModel.lessons(data, false).single()
        assertEquals("Deutsch", hidden.subject)
        assertEquals("A108", hidden.room)
        assertEquals("Alt", hidden.teacher)
        assertFalse(hidden.cancelled)
        assertFalse(hidden.changed)
        assertTrue(WidgetModel.lessons(data).single().cancelled)
        assertEquals("Entfällt", WidgetModel.changeDetail(visible))
        assertEquals("A108 → B112", WidgetModel.changeDetail(visible.copy(cancelled = false)))
    }
    @Test fun savedClassColoursUseTheSameNormalizedKeysAsTheWebTimetable() {
        val data = plan("""{"subject":"Deutsch","course_id":" AbC ","period":1}""")
        val lesson = WidgetModel.lessons(data).single()
        assertEquals("course:abc", lesson.classKey)
        assertEquals("class:10a:mathematik", WidgetModel.classKey(JSONObject("""{"class_name":"１０A","subject":" Mathematik "}""")))
        assertEquals("#12ab34", WidgetModel.colourOverride(lesson, JSONObject("""{"classColors":{"course:abc":"#12ab34"}}""")))
        assertNull(WidgetModel.colourOverride(lesson, JSONObject("""{"classColors":{"course:abc":"invalid"}}""")))
    }
    @Test fun noticesOnlyBelongToTheDisplayedDate() {
        val data = week()
        data.getJSONArray("days").getJSONObject(0).put("substitutionNotices", org.json.JSONArray("""[{"subject":"Sport","info":"Halle gesperrt"}]"""))
        assertEquals("Halle gesperrt", WidgetModel.notices(data, java.time.LocalDate.parse("2026-11-13")).single().detail)
        assertTrue(WidgetModel.notices(data, java.time.LocalDate.parse("2026-11-17")).isEmpty())
    }

    @Test fun changesWidgetIncludesNoticeOnlyDays() {
        val data = JSONObject("""{"days":[
            {"date":"2026-11-13","lessons":[],"substitutionNotices":[{"subject":"Sport","info":"Halle gesperrt"}]},
            {"date":"2026-11-16","lessons":[{"subject":"Mathematik","period":1}]}
        ]}""")
        val now = java.time.Instant.parse("2026-11-13T09:00:00Z")
        val lessons = WidgetModel.lessons(data)
        assertEquals(java.time.LocalDate.parse("2026-11-13"), WidgetModel.changesDay(data, lessons, now))
        assertEquals(java.time.LocalDate.parse("2026-11-16"), WidgetModel.schoolDay(lessons, now))
    }

    @Test fun nullableApiFieldsNeverAppearAsLiteralNullInWidgets() {
        val lesson = WidgetModel.lessons(plan("""{"subject":"Deutsch","period":1,"room":null,"teacher":null,"info":null,
            "original_lesson":{"room":null,"teacher":null},"substitution":{"info":null}}""")).single()
        assertEquals("", lesson.room)
        assertEquals("", lesson.teacher)
        assertEquals("", lesson.info)
        assertEquals("", lesson.originalRoom)
        assertEquals("Vertretung", WidgetModel.changeDetail(lesson))
    }
}

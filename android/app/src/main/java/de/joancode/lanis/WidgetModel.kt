package de.joancode.lanis

import org.json.JSONObject
import java.time.*
import java.util.Locale

object WidgetModel {
    private fun JSONObject.text(key: String, fallback: String = ""): String = if (isNull(key)) fallback else optString(key, fallback)
    val zone: ZoneId = ZoneId.of("Europe/Berlin")
    data class Lesson(val date: LocalDate, val start: String, val end: String, val subject: String,
        val room: String, val teacher: String, val cancelled: Boolean, val changed: Boolean, val info: String, val period: String,
        val originalRoom: String = "", val originalTeacher: String = "", val originalSubject: String = "",
        val classKey: String = "", val courseId: String = "", val kind: String = "") {
        fun endInstant(): Instant? = try { date.atTime(LocalTime.parse(end)).atZone(zone).toInstant() } catch (_: Exception) { null }
        fun startInstant(): Instant? = try { date.atTime(LocalTime.parse(start)).atZone(zone).toInstant() } catch (_: Exception) { null }
    }
    internal fun hasSubstitutionSourceError(data: JSONObject?): Boolean {
        val sources = data?.optJSONArray("substitution_sources") ?: return false
        return (0 until sources.length()).any { sources.optJSONObject(it)?.optBoolean("error") == true }
    }

    fun incompleteTimetable(data: JSONObject?) =
        hasSubstitutionSourceError(data) || !data?.text("exams_error").isNullOrBlank()

    fun scheduledLessons(state: JSONObject, showSubstitutions: Boolean = true): List<Lesson> {
        val preferences = state.optJSONObject("widgetPreferences")
        val cutoff = preferences?.optInt("earlyDismissal") ?: 0
        val data = state.optJSONObject("timetable") ?: return emptyList()
        if (data.text("exams_error").isNotBlank()) return lessons(data, showSubstitutions)
        val dates = WidgetHoliday.read(preferences).mapNotNull { it.lastSchoolDay }.toSet()
        val earlyDates = if (cutoff in 1..12) dates.associateWith { cutoff } else emptyMap()
        val schedule = lessons(data, showSubstitutions, earlyDates)
        if (dates.isEmpty() || !data.has("exams")) return schedule
        return withExams(data, dates, schedule)
    }

    // A portal exam replaces the normal lesson, even if it was cancelled or cut short.
    private fun withExams(data: JSONObject, dates: Set<LocalDate>, schedule: List<Lesson>): List<Lesson> {
        val exams = data.optJSONArray("exams") ?: return schedule
        val days = data.optJSONArray("days") ?: return schedule
        val available = (0 until days.length()).mapNotNull { days.optJSONObject(it)?.optString("date") }.toSet()
        val slots = data.optJSONArray("time_slots")
        val original = lessons(data)
        val result = schedule.toMutableList()
        val replacements = mutableListOf<Lesson>()
        val numbers = Regex("[0-9]+")
        fun periods(label: String) = numbers.findAll(label).mapNotNull { it.value.toIntOrNull() }.toList()
        fun time(date: LocalDate, period: Int, start: Boolean): String {
            val key = if (start) "start_time" else "end_time"
            for (i in 0 until (slots?.length() ?: 0)) {
                val slot = slots?.optJSONObject(i) ?: continue
                if (slot.optInt("period") == period && slot.text(key).isNotBlank()) return slot.text(key)
            }
            val lesson = original.firstOrNull {
                it.date == date && (if (start) periods(it.period).firstOrNull() else periods(it.period).lastOrNull()) == period
            }
            if (lesson != null) return if (start) lesson.start else lesson.end
            for (block in original.filter { it.date == date }) {
                val span = periods(block.period)
                if (span.size != 2 || period !in span.first()..span.last()) continue
                val count = period - span.first() + (if (start) 0 else 1)
                return splitEnd(block.start, block.end, count, span.last() - span.first() + 1)
            }
            return ""
        }
        for (i in 0 until exams.length()) {
            val exam = exams.optJSONObject(i) ?: continue
            val date = dates.find { it.toString() == exam.text("date") } ?: continue
            if (date.toString() !in available) continue
            val hours = exam.text("hours")
            if (':' in hours) continue
            val occupied = sortedSetOf<Int>()
            for (part in hours.split(',')) {
                val values = periods(part)
                val first = values.firstOrNull() ?: continue
                if (first in 1..30 && values.last() in first..30) occupied.addAll(first..values.last())
            }
            for (first in occupied.filter { it - 1 !in occupied }) {
                var last = first
                while (last + 1 in occupied) last++
                val overlapping = result.filter { lesson ->
                    lesson.date == date && periods(lesson.period).let { it.isNotEmpty() && it.first() <= last && it.last() >= first }
                }
                for (lesson in overlapping) {
                    result.remove(lesson)
                    val span = periods(lesson.period)
                    fun keep(a: Int, b: Int) {
                        if (a > b) return
                        result.add(lesson.copy(period = if (a == b) "$a" else "$a–$b",
                            start = if (a == span.first()) lesson.start else time(date, a, true),
                            end = if (b == span.last()) lesson.end else time(date, b, false)))
                    }
                    keep(span.first(), first - 1)
                    keep(last + 1, span.last())
                }
                replacements.add(Lesson(date, time(date, first, true), time(date, last, false),
                    exam.text("course_name").ifBlank { "Klausur" }, "", "", false, false, exam.text("type"),
                    if (first == last) "$first" else "$first–$last"))
            }
        }
        return (result + replacements).sortedWith(compareBy<Lesson> { it.date }.thenBy { it.start.ifEmpty { "99:99" } })
    }

    private fun splitEnd(start: String, end: String, kept: Int, total: Int): String = runCatching {
        val first = LocalTime.parse(start)
        val minutes = Duration.between(first, LocalTime.parse(end)).toMinutes()
        require(minutes > 0)
        first.plusMinutes(minutes * kept / total).toString()
    }.getOrDefault("")

    fun lessons(data: JSONObject?, showSubstitutions: Boolean = true, earlyDates: Map<LocalDate, Int> = emptyMap()): List<Lesson> {
        val result = mutableListOf<Lesson>()
        val days = data?.optJSONArray("days") ?: return result
        val slots = data.optJSONArray("time_slots")
        for (dayIndex in 0 until days.length()) {
            val day = days.optJSONObject(dayIndex) ?: continue
            val date = try { LocalDate.parse(day.getString("date")) } catch (_: Exception) { continue }
            val lessons = day.optJSONArray("lessons") ?: continue
            for (index in 0 until lessons.length()) {
                val resolved = lessons.optJSONObject(index) ?: continue
                val substitution = resolved.optJSONObject("substitution")
                val original = resolved.optJSONObject("original_lesson")
                val lesson = if (!showSubstitutions && substitution != null && original != null) {
                    JSONObject(resolved.toString()).apply {
                        for (field in listOf("subject", "teacher", "room")) put(field, original.text(field, ""))
                        remove("substitution"); put("cancelled", false); put("info", "")
                    }
                } else resolved
                val period = lesson.text("period")
                val periods = Regex("\\d+").findAll(period).mapNotNull { it.value.toIntOrNull() }.toList()
                fun slotTime(periodNumber: Int?, field: String): String {
                    if (periodNumber == null || slots == null) return ""
                    for (i in 0 until slots.length()) {
                        val slot = slots.optJSONObject(i) ?: continue
                        if (slot.optInt("period") == periodNumber) return slot.text(field)
                    }
                    return ""
                }
                val first = periods.firstOrNull()
                val start = lesson.text("start_time").ifEmpty { slotTime(first, "start_time") }
                val last = first?.let { periods.lastOrNull()?.takeIf { periods.size > 1 } ?: (it + lesson.optInt("duration", 1).coerceIn(1, 30) - 1) }
                var end = lesson.text("end_time").ifEmpty { slotTime(last, "end_time") }
                var label = if (first != null && periods.size == 1 && last != first) "$first–$last" else period
                val cutoff = earlyDates[date]
                if (cutoff != null && first != null && last != null && first > 0) {
                    if (first > cutoff) continue
                    if (last > cutoff) {
                        label = if (first == cutoff) cutoff.toString() else "$first–$cutoff"
                        end = slotTime(cutoff, "end_time").ifEmpty { splitEnd(start, end, cutoff + 1 - first, last - first + 1) }
                    }
                }
                result += Lesson(date, start, end,
                    lesson.text("subject", "Unterricht"), lesson.text("room"), lesson.text("teacher"),
                    lesson.optBoolean("cancelled"), lesson.optJSONObject("substitution") != null,
                    lesson.text("info").ifEmpty { lesson.optJSONObject("substitution")?.text("info") ?: "" }, label,
                    original?.text("room", "") ?: "", original?.text("teacher", "") ?: "",
                    original?.text("subject", "") ?: "", classKey(resolved), lesson.text("course_id", ""),
                    if (showSubstitutions) substitution?.text("kind", "") ?: "" else "")
            }
        }
        return result.sortedWith(compareBy<Lesson> { it.date }.thenBy { it.start.ifEmpty { "99:99" } }.thenBy { Regex("\\d+").find(it.period)?.value?.toIntOrNull() ?: 999 })
    }
    fun next(lessons: List<Lesson>, now: Instant): Lesson? {
        val today = now.atZone(zone).toLocalDate()
        return lessons.firstOrNull { !it.cancelled && it.date >= today && (it.date > today || it.endInstant()?.isAfter(now) == true) }
    }
    /** Select an actual cached school day, never invent tomorrow or reuse an expired week. */
    fun schoolDay(lessons: List<Lesson>, now: Instant): LocalDate? {
        val today = now.atZone(zone).toLocalDate()
        val todaysLessons = lessons.filter { it.date == today }
        val lastEnd = todaysLessons.filter { !it.cancelled }.mapNotNull { it.endInstant() }.maxOrNull()
            ?: todaysLessons.mapNotNull { it.endInstant() }.maxOrNull()
        if (todaysLessons.isNotEmpty() && (lastEnd == null || now.isBefore(lastEnd))) return today
        return lessons.firstOrNull { it.date > today }?.date
    }
    fun changesDay(data: JSONObject?, lessons: List<Lesson>, now: Instant): LocalDate? {
        val schoolDate = schoolDay(lessons, now)
        val today = now.atZone(zone).toLocalDate()
        val days = data?.optJSONArray("days") ?: return schoolDate
        val noticeDate = (0 until days.length()).mapNotNull { index ->
            val day = days.optJSONObject(index) ?: return@mapNotNull null
            val date = runCatching { LocalDate.parse(day.text("date")) }.getOrNull() ?: return@mapNotNull null
            if (date < today || (date == today && lessons.any { it.date == today })) return@mapNotNull null
            date.takeIf { (day.optJSONArray("substitutionNotices")?.length() ?: 0) > 0 }
        }.minOrNull()
        return listOfNotNull(schoolDate, noticeDate).minOrNull()
    }

    fun isCurrent(lesson: Lesson, now: Instant): Boolean = !lesson.cancelled &&
        lesson.startInstant()?.let { !now.isBefore(it) } == true && lesson.endInstant()?.isAfter(now) == true

    private fun normalized(value: String) = java.text.Normalizer.normalize(value, java.text.Normalizer.Form.NFKC)
        .trim().lowercase(Locale.GERMAN)
    fun classKey(lesson: JSONObject): String {
        val subject = normalized(lesson.text("subject", "")).ifEmpty { "unterricht" }
        val course = normalized(lesson.text("course_id", ""))
        val name = normalized(lesson.text("course_name", ""))
        val group = normalized(lesson.text("class_name", ""))
        return when {
            course.isNotEmpty() -> "course:$course"
            name.isNotEmpty() -> "course-name:$name"
            group.isNotEmpty() -> "class:$group:$subject"
            else -> "subject:$subject"
        }
    }
    fun colourOverride(lesson: Lesson, preferences: JSONObject?): String? =
        preferences?.optJSONObject("classColors")?.text(lesson.classKey)?.takeIf { it.matches(Regex("#[a-fA-F0-9]{6}")) }

    fun changeDetail(lesson: Lesson): String = when {
        lesson.cancelled -> "Entfällt"
        lesson.originalRoom.isNotBlank() && lesson.originalRoom != lesson.room -> "${lesson.originalRoom} → ${lesson.room.ifBlank { "Raum offen" }}"
        lesson.originalTeacher.isNotBlank() && lesson.originalTeacher != lesson.teacher -> "${lesson.originalTeacher} → ${lesson.teacher}"
        lesson.originalSubject.isNotBlank() && lesson.originalSubject != lesson.subject -> "${lesson.originalSubject} → ${lesson.subject}"
        else -> lesson.kind.ifBlank { "Vertretung" }
    }
    data class Notice(val subject: String, val detail: String)
    fun notices(data: JSONObject?, date: LocalDate): List<Notice> {
        val result = mutableListOf<Notice>()
        val days = data?.optJSONArray("days") ?: return result
        for (i in 0 until days.length()) {
            val day = days.optJSONObject(i) ?: continue
            if (day.text("date") != date.toString()) continue
            val notices = day.optJSONArray("substitutionNotices") ?: continue
            for (n in 0 until notices.length()) {
                val notice = notices.optJSONObject(n) ?: continue
                result += Notice(notice.text("subject", "").ifBlank { "Hinweis" },
                    notice.text("info", "").ifBlank { notice.text("kind", "Hinweis") })
            }
        }
        return result
    }
}

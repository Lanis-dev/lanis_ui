package de.joancode.lanis

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDate

class WidgetHolidayTest {
    @Test fun holidaySurvivesAccountPreferenceRefreshAndChangesAtNewYear() {
        val state = JSONObject("""{"widgetPreferences":{"holidays":[{},{"start":"2026-12-23","end":"2027-01-12","name":"Weihnachtsferien","back":"2027-01-13"}]}}""")
        WidgetAppearance.save(state, null, true, JSONObject())
        val holiday = WidgetHoliday.read(state.getJSONObject("widgetPreferences")).single()
        assertEquals("Weihnachtsferien", holiday.title(holiday.start))
        assertEquals("Frohe Weihnachten!", holiday.title(LocalDate.parse("2026-12-24")))
        assertEquals("Frohes neues Jahr!", holiday.title(LocalDate.parse("2027-01-01")))
        assertTrue(holiday.detail().contains("13. Januar"))
        assertTrue(WidgetHoliday.read(null).isEmpty())
    }
}

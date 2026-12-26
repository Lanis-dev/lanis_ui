package de.joancode.lanis

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class SchoolPageTitleTest {
    private val host = "school.example"
    private val url = "https://school.example/login?code=example"

    @Test fun hidesRedirectUrlsEvenDuringNavigation() {
        for (title in listOf(url, "Login – $url", "school.example/login?code=example")) {
            assertNull(SchoolPageTitle.display(title, "https://next.example", host))
        }
    }

    @Test fun neverDuplicatesTheDomain() {
        for (title in listOf(null, " ", " SCHOOL.EXAMPLE ")) {
            assertNull(SchoolPageTitle.display(title, url, host))
        }
    }

    @Test fun keepsThePageTitleOnOneLine() {
        assertEquals("To-dos & Ergebnisse", SchoolPageTitle.display(" To-dos & Ergebnisse\nExtra", url, host))
    }
}

package de.joancode.lanis

import org.junit.Assert.*
import org.junit.Test

class SchoolFileSelectionTest {
    private val files = SchoolFileSelection<List<String>>()
    private val results = mutableListOf<List<String>?>()

    @Test fun multipleFilesWaitForUnlockAndAreDeliveredOnce() {
        val selected = listOf("first", "second")
        assertTrue(files.start { results.add(it) })
        files.conceal()
        files.complete(selected)
        assertTrue(results.isEmpty())
        files.reveal()
        files.reveal()
        assertEquals(listOf(selected), results)
    }

    @Test fun closingCancelsAndLateResultCannotReachAnotherViewer() {
        files.start { results.add(it) }
        files.cancel()
        assertFalse(files.start { fail() })
        files.complete(listOf("old"))
        assertTrue(files.start { results.add(it) })
        files.complete(listOf("new"))
        assertEquals(listOf(null, listOf("new")), results)
    }

    @Test fun cancellationReleasesThePicker() {
        files.start { results.add(it) }
        files.complete(null)
        assertFalse(files.pending)
        assertEquals(1, results.size)
        assertNull(results.single())
    }
}

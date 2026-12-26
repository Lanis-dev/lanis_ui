package de.joancode.lanis

/** Keep OS picker results tied to the original viewer, including across App Lock. */
internal class SchoolFileSelection<T> {
    private var callback: ((T?) -> Unit)? = null
    private var result: T? = null
    private var inFlight = false
    private var hidden = false
    val pending get() = callback != null

    fun start(deliver: (T?) -> Unit): Boolean {
        if (inFlight || pending) return false
        callback = deliver
        inFlight = true
        return true
    }

    fun complete(value: T?) {
        inFlight = false
        if (!pending) return
        result = value
        if (!hidden) finish()
    }

    fun conceal() { hidden = true }

    fun reveal() {
        hidden = false
        if (!inFlight) finish()
    }

    fun cancel() {
        // A dismissed viewer may still receive a late Android result.
        hidden = false
        result = null
        finish()
    }

    private fun finish() {
        val deliver = callback ?: return
        val value = result
        callback = null
        result = null
        deliver(value)
    }
}

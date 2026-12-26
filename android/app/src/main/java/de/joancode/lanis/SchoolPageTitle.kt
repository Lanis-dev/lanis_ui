package de.joancode.lanis

internal object SchoolPageTitle {
    // WebView can supply the redirect URL as its title during sign-in.
    fun display(title: String?, url: String?, host: String): String? {
        val label = title?.trim()?.lineSequence()?.firstOrNull().orEmpty()
        if (label.isBlank() || label == url || label.equals(host, ignoreCase = true) ||
            label.contains("://") || label.startsWith("$host/", ignoreCase = true)) return null
        return label.take(200)
    }
}

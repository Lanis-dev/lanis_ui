package de.joancode.lanis

import android.app.Activity
import android.app.Dialog
import android.content.Intent
import android.net.Uri
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentDialog
import androidx.activity.addCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.widget.Toolbar
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.ProfileStore
import androidx.webkit.WebStorageCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.getcapacitor.PluginCall
import java.util.UUID

/** An external school app gets a fresh WebView profile and no Capacitor bridge. */
internal class SchoolAppBrowser(private val activity: MainActivity) {
    private var dialog: Dialog? = null
    private var checkedAbandonedProfiles = false

    private val files = SchoolFileSelection<Array<Uri>>()
    private val picker = activity.registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val data = result.data
        val uris = if (result.resultCode == Activity.RESULT_OK && data != null) {
            val clip = data.clipData
            val selected = if (clip == null) listOfNotNull(data.data)
                else (0 until clip.itemCount).mapNotNull { clip.getItemAt(it).uri }
            selected.filter { it.scheme == "content" }.takeIf { it.isNotEmpty() }?.toTypedArray()
        } else null
        files.complete(uris)
    }

    fun conceal() {
        if (!files.pending) return close()
        files.conceal()
        dialog?.hide()
    }

    fun reveal() {
        if (files.pending) dialog?.show()
        files.reveal()
    }

    fun close() {
        val viewer = dialog ?: return
        dialog = null
        files.cancel()
        viewer.dismiss()
    }

    fun open(call: PluginCall) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) {
            return call.reject("Android System WebView unterstützt diese Anmeldung nicht.")
        }

        val url = call.getString("url") ?: return call.reject("Schulportal-Link fehlt.")
        val launchUri = Uri.parse(url)
        if (launchUri.scheme != "https" || launchUri.encodedAuthority !in allowedCookies) {
            return call.reject("Ungültiger Schulportal-Link.")
        }
        val payload = call.getArray("cookies") ?: return call.reject("Schulportal-Anmeldung fehlt.")
        if (payload.length() !in 1..4) return call.reject("Ungültige Schulportal-Anmeldung.")
        val cookies = (0 until payload.length()).mapNotNull { index ->
            val cookie = payload.optJSONObject(index) ?: return@mapNotNull null
            val origin = cookie.optString("origin")
            val name = cookie.optString("name")
            val value = cookie.optString("value")
            val sameSite = cookie.optString("same_site")
            val host = origin.removePrefix("https://")
            if (origin != "https://$host" || name !in allowedCookies[host].orEmpty()
                || !cookieValue.matches(value) || sameSite !in setOf("Strict", "Lax", "None")) {
                return@mapNotNull null
            }
            origin to "$name=$value; Path=/; Secure; HttpOnly; SameSite=$sameSite"
        }
        if (cookies.size != payload.length()) {
            return call.reject("Ungültige Schulportal-Anmeldung.")
        }

        close()
        if (!checkedAbandonedProfiles) {
            // Chromium can delete these profiles once their previous process has exited.
            val store = ProfileStore.getInstance()
            store.allProfileNames.filter { it.startsWith(profilePrefix) }.forEach { name ->
                runCatching { store.deleteProfile(name) }
            }
            checkedAbandonedProfiles = true
        }
        val profile = profilePrefix + UUID.randomUUID()
        val viewer = ComponentDialog(activity, R.style.SchoolBrowser)
        val webView = WebView(activity)
        try {
            WebViewCompat.setProfile(webView, profile)
            val browserProfile = WebViewCompat.getProfile(webView)
            val cookieManager = browserProfile.cookieManager
            val storage = browserProfile.webStorage
            configureViewer(viewer, webView, launchUri)
            var pending = true
            viewer.setOnDismissListener {
                if (dialog === viewer) {
                    dialog = null
                    files.cancel()
                }
                webView.stopLoading()
                (webView.parent as? ViewGroup)?.removeView(webView)
                webView.destroy()
                if (WebViewFeature.isFeatureSupported(WebViewFeature.DELETE_BROWSING_DATA)) {
                    WebStorageCompat.deleteBrowsingData(storage) {}
                } else {
                    cookieManager.removeAllCookies(null)
                    storage.deleteAllData()
                }
                // Closing while cookies are being written cancels the launch.
                if (pending) call.resolve()
            }
            dialog = viewer
            viewer.show()
            viewer.window?.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)

            installCookies(viewer, cookieManager, cookies.iterator()) { accepted ->
                if (dialog !== viewer || !viewer.isShowing) return@installCookies
                pending = false
                if (accepted) {
                    webView.loadUrl(url)
                    call.resolve()
                } else {
                    close()
                    call.reject("Schulportal-Anmeldung konnte nicht übernommen werden.")
                }
            }
        } catch (_: RuntimeException) {
            if (viewer.isShowing) {
                viewer.dismiss()
            } else {
                dialog = null
                (webView.parent as? ViewGroup)?.removeView(webView)
                webView.destroy()
            }
            call.reject("Schulportal-App konnte nicht geöffnet werden.")
        }
    }

    private fun configureViewer(viewer: ComponentDialog, webView: WebView, launchUri: Uri) {
        val window = requireNotNull(viewer.window)
        if (AppLock.enabled(activity)) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        viewer.setContentView(R.layout.school_browser)
        val root = requireNotNull(viewer.findViewById<View>(R.id.school_root))
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val safe = insets.getInsets(WindowInsetsCompat.Type.systemBars() or
                WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            view.setPadding(safe.left, safe.top, safe.right, safe.bottom)
            WindowInsetsCompat.CONSUMED
        }
        val toolbar = root.findViewById<Toolbar>(R.id.school_toolbar)
        val title = root.findViewById<TextView>(R.id.school_title)
        val host = root.findViewById<TextView>(R.id.school_host)
        val progress = root.findViewById<ProgressBar>(R.id.school_progress)
        val error = root.findViewById<View>(R.id.school_error)
        val download = root.findViewById<View>(R.id.school_download)
        root.findViewById<FrameLayout>(R.id.school_content).addView(webView, 0)
        fun showTitle(label: String?) {
            title.text = label
            title.visibility = if (label == null) View.GONE else View.VISIBLE
            host.textSize = if (label == null) 16f else 13f
        }
        host.text = launchUri.host
        toolbar.setNavigationOnClickListener { viewer.dismiss() }
        viewer.onBackPressedDispatcher.addCallback(viewer) {
            when {
                download.visibility == View.VISIBLE -> download.visibility = View.GONE
                webView.canGoBack() -> webView.goBack()
                else -> viewer.dismiss()
            }
        }

        // Reopen the original portal entry, never a provider redirect or a signed download URL.
        fun openBrowser() {
            try {
                activity.startActivity(Intent(Intent.ACTION_VIEW, launchUri).addCategory(Intent.CATEGORY_BROWSABLE))
                viewer.dismiss()
            } catch (_: RuntimeException) {
                Toast.makeText(activity, R.string.school_app_browser_error, Toast.LENGTH_SHORT).show()
            }
        }
        root.findViewById<View>(R.id.school_download_open).setOnClickListener { openBrowser() }
        root.findViewById<View>(R.id.school_retry).setOnClickListener { webView.reload() }
        webView.setDownloadListener { _, _, _, _, _ -> download.visibility = View.VISIBLE }
        val forward = toolbar.menu.findItem(R.id.school_forward)
        forward.isEnabled = false
        toolbar.setOnMenuItemClickListener { item ->
            when (item.itemId) {
                R.id.school_reload -> webView.reload()
                R.id.school_forward -> webView.goForward()
                R.id.school_external -> openBrowser()
                else -> return@setOnMenuItemClickListener false
            }
            true
        }
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }
        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, newProgress: Int) {
                progress.progress = newProgress
                progress.visibility = if (newProgress < 100 && error.visibility != View.VISIBLE)
                    View.VISIBLE else View.INVISIBLE
            }

            override fun onReceivedTitle(view: WebView, pageTitle: String?) {
                if (error.visibility != View.VISIBLE) showTitle(SchoolPageTitle.display(pageTitle, view.url, host.text.toString()))
            }

            override fun onShowFileChooser(
                view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams,
            ): Boolean {
                if (viewer !== dialog || !viewer.isShowing || !files.start(callback::onReceiveValue)) {
                    return false
                }
                val types = params.acceptTypes.flatMap { it.split(',') }.map { it.trim() }
                    .filter { '/' in it }.distinct()
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = types.singleOrNull() ?: "*/*"
                    if (types.size > 1) putExtra(Intent.EXTRA_MIME_TYPES, types.toTypedArray())
                    putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.mode == FileChooserParams.MODE_OPEN_MULTIPLE)
                }
                try {
                    picker.launch(intent)
                } catch (_: RuntimeException) {
                    files.complete(null)
                }
                return true
            }
        }
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                request.url.scheme != "https" || request.url.host.isNullOrEmpty()

            override fun onPageStarted(view: WebView, url: String, favicon: android.graphics.Bitmap?) {
                host.text = Uri.parse(url).host.orEmpty()
                showTitle(activity.getString(R.string.school_app_loading))
                error.visibility = View.GONE
                webView.visibility = View.VISIBLE
                download.visibility = View.GONE
            }

            override fun onPageCommitVisible(view: WebView, url: String) {
                host.text = Uri.parse(url).host.orEmpty()
            }

            override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
                forward.isEnabled = view.canGoForward()
            }

            override fun onPageFinished(view: WebView, url: String) {
                if (url != view.url || error.visibility == View.VISIBLE) return
                forward.isEnabled = view.canGoForward()
                showTitle(SchoolPageTitle.display(view.title, url, host.text.toString()))
                progress.visibility = View.INVISIBLE
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, failure: android.webkit.WebResourceError) {
                if (!request.isForMainFrame) return
                view.visibility = View.INVISIBLE
                showTitle(null)
                error.visibility = View.VISIBLE
                progress.visibility = View.INVISIBLE
            }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                viewer.dismiss()
                return true
            }
        }
    }

    private fun installCookies(
        viewer: Dialog,
        manager: CookieManager,
        cookies: Iterator<Pair<String, String>>,
        done: (Boolean) -> Unit,
    ) {
        if (!cookies.hasNext()) return done(true)
        val (origin, cookie) = cookies.next()
        manager.setCookie(origin, cookie) { accepted ->
            if (accepted && viewer.isShowing) installCookies(viewer, manager, cookies, done)
            else done(false)
        }
    }

    private companion object {
        const val profilePrefix = "school-app-"
        val allowedCookies = mapOf(
            "start.schulportal.hessen.de" to setOf("sid", "i"),
            "login.schulportal.hessen.de" to setOf("SPH-Session", "sph-login-upstream"),
        )
        val cookieValue = Regex("[\\x21\\x23-\\x2b\\x2d-\\x3a\\x3c-\\x5b\\x5d-\\x7e]+")
    }
}

package de.joancode.lanis

import android.app.Activity
import android.app.Dialog
import android.content.Intent
import android.net.Uri
import android.view.View
import android.view.ViewGroup
import android.view.Window
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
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
        val viewer = Dialog(activity)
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

    private fun configureViewer(viewer: Dialog, webView: WebView, launchUri: Uri) {
        viewer.requestWindowFeature(Window.FEATURE_NO_TITLE)
        if (AppLock.enabled(activity)) viewer.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        val host = TextView(activity).apply {
            text = launchUri.host
            setSingleLine()
            ellipsize = android.text.TextUtils.TruncateAt.END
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
        val download = Button(activity).apply {
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
            visibility = View.GONE
            setText(R.string.school_app_download)
            setOnClickListener { openBrowser() }
        }
        webView.setDownloadListener { _, _, _, _, _ ->
            download.visibility = View.VISIBLE
        }
        val toolbar = LinearLayout(activity).apply {
            gravity = android.view.Gravity.CENTER_VERTICAL
            addView(Button(activity).apply {
                setText(R.string.school_app_close)
                setOnClickListener { viewer.dismiss() }
            })
            addView(host, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            addView(Button(activity).apply {
                setText(R.string.school_app_browser)
                setOnClickListener { openBrowser() }
            })
        }
        viewer.setContentView(LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            addView(toolbar)
            addView(download)
            addView(webView, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        })
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }
        webView.webChromeClient = object : WebChromeClient() {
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
            }

            override fun onPageCommitVisible(view: WebView, url: String) {
                host.text = Uri.parse(url).host.orEmpty()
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

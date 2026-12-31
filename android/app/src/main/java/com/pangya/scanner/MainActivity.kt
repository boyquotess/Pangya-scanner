package com.pangya.scanner

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null

    // เปลี่ยนเป็น URL GitHub Pages ของคุณ หรือใช้ค่าเริ่มต้น
    private val defaultAppUrl = "https://boyquotess.github.io/Pangya-scanner/"

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = filePathCallback
            filePathCallback = null
            if (callback == null) return@registerForActivityResult

            val data = result.data
            val uris: Array<Uri>? = when {
                result.resultCode != RESULT_OK -> null
                data?.clipData != null -> {
                    val count = data.clipData!!.itemCount
                    Array(count) { i -> data.clipData!!.getItemAt(i).uri }
                }
                data?.data != null -> arrayOf(data.data!!)
                else -> null
            }
            callback.onReceiveValue(uris)
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        setContentView(webView)

        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.allowFileAccess = true
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE

        // ผูกชื่อ window.AndroidBridge ให้ตรงกับ js/app.js
        webView.addJavascriptInterface(AndroidBridge(), "AndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val url = request?.url?.toString() ?: return false
                // เปิดลิงก์ภายนอก (เช่น กดเปิดเว็บในแท็บใหม่) นอก WebView
                if (!url.contains("github.io") && !url.contains("ngrok")) {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    return true
                }
                return false
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback

                val intent = fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "image/*"
                }
                return try {
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Exception) {
                    this@MainActivity.filePathCallback = null
                    false
                }
            }

            override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean {
                return true
            }
        }

        webView.loadUrl(defaultAppUrl)
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun onShotData(jsonPayload: String) {
            runOnUiThread {
                try {
                    val obj = JSONObject(jsonPayload)
                    val distance = obj.optDouble("distance", 0.0)
                    val height = obj.optDouble("height", 0.0)
                    val windSpeed = obj.optDouble("windSpeed", 0.0)
                    val windAngle = obj.optDouble("windAngle", 0.0)
                    val slope = obj.optDouble("slope", 0.0)
                    val club = obj.optString("club", "1W")
                    val targetUrl = obj.optString("targetUrl", "https://player66cal.ngrok.pro/")

                    Toast.makeText(
                        this@MainActivity,
                        "รับค่า $club | ${distance}y | ลม ${windSpeed}m@${windAngle}° | เอียง $slope",
                        Toast.LENGTH_SHORT
                    ).show()

                    // ตัวอย่างการส่งผลลัพธ์กลับไปแสดงบนหน้าเว็บ (ถ้าใน app.js เพิ่ม window.onNativeResult)
                    val safeMsg = JSONObject.quote("รับค่าไปที่ $targetUrl แล้ว ($club, $distance y, H=$height)")
                    webView.evaluateJavascript(
                        "if (window.onNativeResult) window.onNativeResult($safeMsg);",
                        null
                    )
                } catch (e: Exception) {
                    Toast.makeText(
                        this@MainActivity,
                        "JSON ผิดรูปแบบ: ${e.message}",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        }
    }

    @Deprecated("Use OnBackPressedDispatcher")
    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }
}

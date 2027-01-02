package com.codebytushu.chronabook

import android.app.Activity
import android.content.Intent
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.android.gms.auth.GoogleAuthUtil
import com.google.android.gms.auth.UserRecoverableAuthException
import com.google.android.gms.auth.api.signin.GoogleSignIn
import com.google.android.gms.auth.api.signin.GoogleSignInAccount
import com.google.android.gms.auth.api.signin.GoogleSignInClient
import com.google.android.gms.auth.api.signin.GoogleSignInOptions
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.CommonStatusCodes
import android.accounts.Account
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.Executors

class GoogleAccountPickerModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        private const val REQUEST_CODE_SIGN_IN = 9001
        private const val REQUEST_CODE_DRIVE_CONSENT = 9002
        private const val DRIVE_SCOPE = "oauth2:https://www.googleapis.com/auth/drive.file"
        private const val FALLBACK_WEB_CLIENT_ID =
            "471101528252-b6ehgsr2asqsodb347mu1dsf9r4f2tnj.apps.googleusercontent.com"
        private const val FIREBASE_API_KEY =
            "AIzaSyBPTJFPjFWmk62Xe-S8MGwILyqDRJoW_dM"
        private const val FIREBASE_SIGN_IN_WITH_IDP_URL =
            "https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=$FIREBASE_API_KEY"
    }

    private var pendingPromise: Promise? = null
    private var pendingDrivePromise: Promise? = null
    private var pendingDriveEmail: String? = null
    private val networkExecutor = Executors.newSingleThreadExecutor()

    private val activityEventListener = object : BaseActivityEventListener() {
        override fun onActivityResult(
            activity: Activity,
            requestCode: Int,
            resultCode: Int,
            data: Intent?
        ) {
            if (requestCode == REQUEST_CODE_DRIVE_CONSENT) {
                val promise = pendingDrivePromise ?: return
                val email = pendingDriveEmail
                pendingDrivePromise = null
                pendingDriveEmail = null
                if (resultCode != Activity.RESULT_OK || email.isNullOrBlank()) {
                    promise.reject("DRIVE_CANCELLED", "Google Drive permission was cancelled.")
                    return
                }
                fetchDriveTokenAsync(email, promise, allowPrompt = false)
                return
            }
            if (requestCode != REQUEST_CODE_SIGN_IN) return
            val promise = pendingPromise ?: return
            pendingPromise = null

            if (data == null && resultCode != Activity.RESULT_OK) {
                promise.reject("CANCELLED", "Google sign-in was cancelled.")
                return
            }

            try {
                val task = GoogleSignIn.getSignedInAccountFromIntent(data)
                val account = task.getResult(ApiException::class.java)
                val googleIdToken = account?.idToken
                if (googleIdToken.isNullOrBlank()) {
                    promise.reject(
                        "NO_ID_TOKEN",
                        "Google Sign-In did not return an ID token. Verify Web Client ID configuration."
                    )
                    return
                }
                exchangeGoogleTokenWithFirebase(account, googleIdToken, promise)
            } catch (e: ApiException) {
                val code = e.statusCode
                when (code) {
                    12501, 12502 -> {
                        promise.reject("CANCELLED", "Google sign-in was cancelled.")
                    }
                    CommonStatusCodes.DEVELOPER_ERROR -> {
                        promise.reject(
                            "DEVELOPER_ERROR",
                            "Google Sign-In configuration mismatch (code 10). Check package name and SHA-1 fingerprint in Firebase."
                        )
                    }
                    CommonStatusCodes.NETWORK_ERROR -> {
                        promise.reject(
                            "NETWORK_ERROR",
                            "Network error during Google Sign-In. Please check your internet connection."
                        )
                    }
                    else -> {
                        promise.reject(
                            "GOOGLE_SIGN_IN_ERROR",
                            "Google Sign-In failed (code $code): ${e.localizedMessage ?: "Unknown error"}"
                        )
                    }
                }
            } catch (e: Exception) {
                promise.reject(
                    "GOOGLE_SIGN_IN_ERROR",
                    e.localizedMessage ?: "Unable to complete Google Sign-In."
                )
            }
        }
    }

    init {
        reactContext.addActivityEventListener(activityEventListener)
    }

    override fun getName(): String = "GoogleAccountPicker"

    private fun getWebClientId(): String {
        val ctx = reactApplicationContext
        val resId = ctx.resources.getIdentifier("default_web_client_id", "string", ctx.packageName)
        if (resId != 0) {
            val value = ctx.getString(resId)
            if (value.isNotBlank()) return value
        }
        return FALLBACK_WEB_CLIENT_ID
    }

    private fun buildGoogleSignInClient(): GoogleSignInClient {
        val gso = GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
            .requestIdToken(getWebClientId())
            .requestEmail()
            .requestProfile()
            .build()
        return GoogleSignIn.getClient(reactApplicationContext, gso)
    }

    @ReactMethod
    fun pickGoogleAccount(promise: Promise) {
        val activity = reactApplicationContext.currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "Current activity is unavailable.")
            return
        }

        if (pendingPromise != null) {
            pendingPromise?.reject("CANCELLED", "Replaced by a newer sign-in request.")
            pendingPromise = null
        }

        pendingPromise = promise

        try {
            val client = buildGoogleSignInClient()
            // Sign out cached local session first so Android's native account picker lets user choose any account.
            client.signOut().addOnCompleteListener {
                try {
                    activity.startActivityForResult(client.signInIntent, REQUEST_CODE_SIGN_IN)
                } catch (e: Exception) {
                    val activePromise = pendingPromise
                    pendingPromise = null
                    activePromise?.reject(
                        "PICKER_FAILED",
                        e.localizedMessage ?: "Unable to open Google Sign-In."
                    )
                }
            }
        } catch (e: Exception) {
            pendingPromise = null
            promise.reject("PICKER_FAILED", e.localizedMessage ?: "Unable to start Google Sign-In.")
        }
    }

    @ReactMethod
    fun signOutGoogle(promise: Promise) {
        try {
            buildGoogleSignInClient().signOut().addOnCompleteListener {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.reject("SIGN_OUT_FAILED", e.localizedMessage ?: "Unable to sign out of Google.")
        }
    }

    @ReactMethod
    fun getDriveAccessToken(email: String, promise: Promise) {
        val cleanEmail = email.trim().lowercase()
        if (cleanEmail.isBlank() || !cleanEmail.contains("@")) {
            promise.reject("INVALID_EMAIL", "A valid signed-in Google email is required for Drive backup.")
            return
        }
        fetchDriveTokenAsync(cleanEmail, promise, allowPrompt = true)
    }

    private fun fetchDriveTokenAsync(email: String, promise: Promise, allowPrompt: Boolean) {
        networkExecutor.execute {
            try {
                val account = Account(email, "com.google")
                val token = GoogleAuthUtil.getToken(reactApplicationContext, account, DRIVE_SCOPE)
                promise.resolve(token)
            } catch (e: UserRecoverableAuthException) {
                val activity = reactApplicationContext.currentActivity
                val consentIntent = e.intent
                if (allowPrompt && activity != null && consentIntent != null) {
                    pendingDrivePromise = promise
                    pendingDriveEmail = email
                    activity.runOnUiThread {
                        try {
                            activity.startActivityForResult(consentIntent, REQUEST_CODE_DRIVE_CONSENT)
                        } catch (launchErr: Exception) {
                            pendingDrivePromise = null
                            pendingDriveEmail = null
                            promise.reject("DRIVE_CONSENT_FAILED", launchErr.localizedMessage ?: "Could not open Google Drive permission dialog.")
                        }
                    }
                } else {
                    promise.reject("DRIVE_AUTH_REQUIRED", "Google Drive permission is required. Please allow access when prompted.")
                }
            } catch (e: Exception) {
                promise.reject("DRIVE_TOKEN_ERROR", e.localizedMessage ?: "Could not get Google Drive access token.")
            }
        }
    }

    private fun exchangeGoogleTokenWithFirebase(
        account: GoogleSignInAccount,
        googleIdToken: String,
        promise: Promise
    ) {
        networkExecutor.execute {
            var connection: HttpURLConnection? = null
            try {
                val url = URL(FIREBASE_SIGN_IN_WITH_IDP_URL)
                connection = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 15000
                    readTimeout = 15000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                }

                val encodedToken = URLEncoder.encode(googleIdToken, "UTF-8")
                val payload = JSONObject().apply {
                    put("postBody", "id_token=$encodedToken&providerId=google.com")
                    put("requestUri", "http://localhost")
                    put("returnIdpCredential", true)
                    put("returnSecureToken", true)
                }

                OutputStreamWriter(connection.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(payload.toString())
                    writer.flush()
                }

                val responseCode = connection.responseCode
                val stream = if (responseCode in 200..299) {
                    connection.inputStream
                } else {
                    connection.errorStream
                }
                val rawBody = if (stream != null) {
                    BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
                } else {
                    ""
                }

                if (responseCode !in 200..299) {
                    val errMsg = try {
                        JSONObject(rawBody).optJSONObject("error")?.optString("message")
                            ?: "Firebase Auth rejected Google Sign-In ($responseCode)."
                    } catch (_: Exception) {
                        "Firebase Auth rejected Google Sign-In ($responseCode)."
                    }
                    promise.reject("FIREBASE_AUTH_ERROR", errMsg)
                    return@execute
                }

                val json = JSONObject(rawBody)
                val firebaseIdToken = json.optString("idToken", "")
                if (firebaseIdToken.isBlank()) {
                    promise.reject("FIREBASE_AUTH_ERROR", "Missing Firebase ID token in response.")
                    return@execute
                }

                val uid = json.optString("localId", "")
                val email = json.optString("email", "").ifBlank { account.email ?: "" }
                val displayName = json.optString("displayName", "").ifBlank { account.displayName ?: "" }
                val refreshToken = json.optString("refreshToken", "")
                val photoUrl = json.optString("photoUrl", "").ifBlank { account.photoUrl?.toString() ?: "" }

                val result = Arguments.createMap().apply {
                    putString("uid", uid)
                    putString("email", email)
                    putString("displayName", displayName)
                    putString("idToken", firebaseIdToken)
                    putString("refreshToken", refreshToken)
                    putString("photo", photoUrl)
                }
                promise.resolve(result)
            } catch (e: Exception) {
                promise.reject(
                    "NETWORK_ERROR",
                    e.localizedMessage ?: "Failed to connect to Firebase Authentication."
                )
            } finally {
                connection?.disconnect()
            }
        }
    }
}

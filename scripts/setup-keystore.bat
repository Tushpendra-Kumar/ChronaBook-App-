@echo off
setlocal enabledelayedexpansion

echo ========================================================
echo   ChronaBook - Keystore, SHA-1 and GitHub Secret Helper
echo ========================================================
echo.

set "KEYTOOL=keytool"
if exist "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" (
    set "KEYTOOL=C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe"
) else if exist "%LOCALAPPDATA%\Programs\Android Studio\jbr\bin\keytool.exe" (
    set "KEYTOOL=%LOCALAPPDATA%\Programs\Android Studio\jbr\bin\keytool.exe"
) else if defined JAVA_HOME (
    if exist "%JAVA_HOME%\bin\keytool.exe" set "KEYTOOL=%JAVA_HOME%\bin\keytool.exe"
)

set "RELEASE_KS=%~dp0..\mobile\android\app\codebytushu-release.keystore"
set "DEBUG_KS=%~dp0..\mobile\android\app\debug.keystore"

if not exist "%RELEASE_KS%" (
    echo [1/3] Creating permanent release keystore...
    "%KEYTOOL%" -genkeypair -v -keystore "%RELEASE_KS%" -alias tushudiary -keyalg RSA -keysize 2048 -validity 10000 -storepass codebytushu2026 -keypass codebytushu2026 -dname "CN=ChronaBook, OU=CodeByTushu, O=CodeByTushu, L=Delhi, S=Delhi, C=IN"
    if errorlevel 1 (
        echo [ERROR] Failed to create keystore. Make sure Java / Android Studio is installed.
        exit /b 1
    )
) else (
    echo [1/3] Existing release keystore found.
)

echo.
echo [2/3] === RELEASE KEYSTORE FINGERPRINTS (Add SHA1 to Firebase) ===
"%KEYTOOL%" -list -v -keystore "%RELEASE_KS%" -storepass codebytushu2026 | findstr /C:"Alias name:" /C:"SHA1:" /C:"SHA256:"

if exist "%DEBUG_KS%" (
    echo.
    echo === DEBUG KEYSTORE FINGERPRINTS (Optional for local debug) ===
    "%KEYTOOL%" -list -v -keystore "%DEBUG_KS%" -alias androiddebugkey -storepass android -keypass android | findstr /C:"SHA1:" /C:"SHA256:"
)

echo.
echo [3/3] Copying Base64 of release keystore to clipboard...
powershell -NoProfile -Command "[Convert]::ToBase64String([IO.File]::ReadAllBytes('%RELEASE_KS%')) | Set-Clipboard"
if errorlevel 1 (
    echo [WARNING] Could not copy Base64 to clipboard.
) else (
    echo [SUCCESS] Base64 copied to clipboard!
    echo Paste it in GitHub Secrets as: ANDROID_KEYSTORE_BASE64
)
echo.

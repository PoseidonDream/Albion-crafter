# Albion Crafter for Android

The Albion Crafter pages as an Android app, built with [Capacitor](https://capacitorjs.com). Like the desktop app it
has its own copy of every page (copied from the site by `prepare-site.mjs` when it's built), so it opens without a
connection and keeps its own Tracker records and settings. Online it gets live prices from the Albion Online Data
Project, like the site. What it does to stay safe is under *Security → The Android app* in the main README.

GitHub builds it with the desktop app (`.github/workflows/app.yml`) whenever the site's version changes, and puts
`AlbionCrafter-android.apk` on the [`app` release](https://github.com/PoseidonDream/Albion-crafter/releases/tag/app).
The app's version is the site's: site version 40 is app 1.0.40 (build 40).

## The signing key (do this once)

Android only installs an update over the app when both are signed with the same key. So the app is only published
once it has its own key. Until then each build is signed with a throwaway key and can only be downloaded from the
workflow run, for testing.

1. Make the key (`keytool` comes with Java). It asks for a password: remember it.

   ```
   keytool -genkeypair -v -keystore albion-crafter.jks -alias albioncrafter -keyalg RSA -keysize 4096 -validity 10000
   ```

2. In the repository on GitHub: **Settings → Secrets and variables → Actions → New repository secret**, add:

   | Secret | Value |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | the key file as text: `base64 -w0 albion-crafter.jks` (Mac: `base64 -i albion-crafter.jks`) |
   | `ANDROID_KEYSTORE_PASSWORD` | the password you picked |
   | `ANDROID_KEY_ALIAS` | `albioncrafter` |
   | `ANDROID_KEY_PASSWORD` | the same password |

3. Run **Actions → Build the Albion Crafter app → Run workflow** (or wait for the next site version).

Keep `albion-crafter.jks` and its password somewhere safe and never commit them (`.gitignore` keeps `*.jks` out, and
`tools/test-android.mjs` fails if a key file is ever added). If the key is lost, phones can't update and everyone has
to uninstall and install again, after saving a Tracker backup.

## Building it yourself

Needs Node 22, Java 21 and the Android SDK (Android Studio installs it).

```
cd mobile
npm ci
npm run sync          # copies the pages into the app
cd android && ./gradlew assembleRelease   # or: npm run open, to build in Android Studio
```

Without the `AC_KEYSTORE`, `AC_KEYSTORE_PASSWORD`, `AC_KEY_ALIAS` and `AC_KEY_PASSWORD` environment variables the
release build is unsigned. `node ../tools/check-apk.mjs <file.apk>` checks a finished build.

## Files

```
capacitor.config.json   the app's settings: its own https origin, no mixed content, no debugging
prepare-site.mjs        copies the site's pages into www/ (not committed)
android/app/src/main/
  AndroidManifest.xml   one permission (internet), no backups, HTTPS only
  java/…/MainActivity.java  turns off what the WebView doesn't need
  java/…/AppPlugin.java     which links may open; saving the pages' downloads
  java/…/UpdateCheck.java   tells you when a new version is out
  res/xml/network_security_config.xml   HTTPS only, Android's own certificates
  res/xml/data_extraction_rules.xml     nothing to cloud backups or a new phone
```

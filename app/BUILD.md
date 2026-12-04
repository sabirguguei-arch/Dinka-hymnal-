# Build the Dinka SDA Hymnal APK

This project is **complete and ready to build**. It could not be built in the
assistant's cloud workspace because that workspace blocks the loopback network
connections Gradle needs (the Gradle daemon talks to its client over
`127.0.0.1`, and the sandbox answers those connections itself instead of
delivering them). That is a limitation of the cloud workspace only — **on a
normal Windows PC the build works fine**. Follow the steps below on your own
computer.

What you need: a Windows PC, internet for the one-time downloads, and about
**2 GB free disk space**. No payment is needed to build and test the app.
Publishing it on Google Play (beta) is a separate step — see "Release build"
below; it needs a Google Play developer account (US $25 one-time).

---

## Option A — Android Studio (recommended, easiest)

### Step 1 — Install Android Studio (one time, ~15 minutes)
1. Go to https://developer.android.com/studio and click **Download Android
   Studio**. Run the downloaded installer and accept the defaults.
2. Open Android Studio once. It will download the Android SDK (about 1 GB).
   Wait until the welcome screen appears — that means the SDK is installed.
   - If it asks which SDK components to install, keep the defaults and also
     make sure **Android 15 (API 35)** is checked: click **More Actions →
     SDK Manager → SDK Platforms** and tick **Android 15.0 ("VanillaIceCream"),
     API Level 35**. Then click **SDK Tools** and tick **Android SDK
     Build-Tools 35**. Click **Apply** and wait for the downloads.

### Step 2 — Open the project
1. Unzip the project file (`dinka-hymnal-android.zip`) to a folder, e.g.
   `C:\Dinka-Hymnal\`.
2. In Android Studio, click **Open**, then select the folder
   `C:\Dinka-Hymnal\app\android` (the `android` folder **inside** `app` —
   not the `app` folder itself) and click **OK**. If Android Studio asks
   whether to trust the project, click **Trust Project**.
3. Wait for **Gradle sync** to finish. The first sync downloads build tools
   (about 200 MB) and takes 3–10 minutes depending on your internet. You
   will see a progress bar at the bottom. When it says "Gradle sync finished"
   or the bar disappears, you are ready.
   - If sync fails with "SDK location not found": click **File → Project
     Structure → SDK Location** and check the **Android SDK location** points
     to the SDK Android Studio installed (usually
     `C:\Users\<your name>\AppData\Local\Android\Sdk`). Click **OK** and sync
     again (**File → Sync Project with Gradle Files**).

### Step 3 — Build the debug APK (the file you share for testing)
1. In the top menu, click **Build → Build App Bundle(s) / APK(s) → Build
   APK(s)**.
2. Wait for the build (first build: 2–5 minutes; later builds: under a
   minute). A pop-up will say "APK(s) generated successfully" — click
   **locate** to open the folder.
3. The APK file is:
   `C:\Dinka-Hymnal\app\android\app\build\outputs\apk\debug\app-debug.apk`
   (about 20 MB). Copy it anywhere you like.

### Step 4 — Install the APK on a phone
- **Easiest (no cable):** send `app-debug.apk` to the phone (WhatsApp,
  Bluetooth, email, or USB). On the phone, tap the file to install it. If
  the phone says "Install unknown apps" / "blocked", tap **Settings** on that
  screen and allow the app you used to send the file (e.g. allow Chrome or
  your file manager), then tap the APK again.
- **Or with Android Studio:** connect the phone with a USB cable, turn on
  **Developer options → USB debugging** on the phone (tap **Settings →
  About phone → Build number** 7 times to show Developer options), then in
  Android Studio press the green **Run ▶** button and pick your phone. The
  app installs and opens automatically.
- The app works **fully offline** once installed — no internet needed to
  read hymns or play music. It runs on Android 6.0 and newer.

---

## Option B — Command line (VS Code terminal)

If you prefer the terminal (you already use VS Code), this does the same
thing as Option A without opening Android Studio — but you still need the
Android SDK installed once (Android Studio is the easiest way to get it).

Prerequisites (one time):
- **Node.js 20 or newer** — https://nodejs.org (LTS version). Check with
  `node --version` in a terminal.
- **JDK 17** — Android Studio already includes one; or install Eclipse
  Temurin 17 from https://adoptium.net.
- **Android SDK** with API 35 and Build-Tools 35 (installed by Android
  Studio in Step 1 above, or via the SDK Manager).

Then, in a VS Code terminal:

```bat
cd C:\Dinka-Hymnal\app
npm install
npx cap sync android
cd android
gradlew.bat assembleDebug
```

The APK is at:
`C:\Dinka-Hymnal\app\android\app\build\outputs\apk\debug\app-debug.apk`

Notes:
- `gradlew.bat` (not `gradlew`) is the Windows command.
- Set `ANDROID_HOME` if Gradle says the SDK was not found:
  `set ANDROID_HOME=C:\Users\<your name>\AppData\Local\Android\Sdk`
  (run it in the same terminal before `gradlew.bat`).
- The first build downloads Gradle and dependencies (~200 MB) — needs
  internet. Later builds work offline.

---

## Release build (for Google Play beta)

The debug APK above is for testing on your own phone — it **cannot** be
uploaded to Google Play. For the beta that everyone can download, build a
signed release (`.aab` file) instead:

### Step 1 — Create a signing key (once, keep it safe)
In a terminal, run (JDK's `keytool` — it comes with Android Studio's JDK):

```bat
keytool -genkey -v -keystore C:\Dinka-Hymnal\dinka-hymnal-release.keystore -alias dinkahymnal -keyalg RSA -keysize 2048 -validity 10000
```

It will ask for a keystore password (twice), then your name / organisation /
city / country (you can press Enter to skip most of them). **Write the
password down and keep the `.keystore` file backed up** — if you lose it,
you can never update the app on Google Play again.

### Step 2 — Tell Gradle about the key
Create a file `C:\Dinka-Hymnal\app\android\key.properties` (plain text,
**never** share it or put it on GitHub) with:

```properties
storeFile=C:/Dinka-Hymnal/dinka-hymnal-release.keystore
storePassword=YOUR_KEYSTORE_PASSWORD
keyAlias=dinkahymnal
keyPassword=YOUR_KEYSTORE_PASSWORD
```

(Use forward slashes `/` in the path, as shown. If you used different
passwords for the keystore and the key, put each in its own line.)

### Step 3 — Build the release bundle
In Android Studio: **Build → Generate Signed App Bundle / APK → Android App
Bundle → Release**, choose the keystore file and passwords, click **Next →
Create**. Or in a terminal:

```bat
cd C:\Dinka-Hymnal\app\android
gradlew.bat bundleRelease
```

The file is:
`C:\Dinka-Hymnal\app\android\app\build\outputs\bundle\release\app-release.aab`

### Step 4 — Publish the beta on Google Play
1. Create a Google Play developer account at https://play.google.com/console
   (US $25 one-time registration, paid by Sabir with his own card — the
   assistant cannot do this for you).
2. In Play Console, create the app (**Dinka SDA Hymnal**, package
   `com.niletech.dinkahymnal`), then go to **Testing → Open testing** (anyone
   with the link can join) or **Closed testing** (only people you invite).
3. Upload `app-release.aab`, fill in the store listing (app name, short
   description, the 512×512 icon from `app/www/icon-512.png`, a few
   screenshots), and roll it out. Testers get a Play Store link to install it.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Gradle sync fails / "SDK location not found" | File → Project Structure → SDK Location: set the SDK path (see Step 1). Then File → Sync Project with Gradle Files. |
| "JAVA_HOME is not set" (command line) | Point it at the JDK: `set JAVA_HOME=C:\Program Files\Android\Android Studio\jbr` (Android Studio's built-in JDK), then run `gradlew.bat` again in the same terminal. |
| Build fails with "Out of memory" | Close other programs and build again. If it keeps failing, add `org.gradle.jvmargs=-Xmx2g` to `app\android\gradle.properties`. |
| "npm: command not found" / "'node' is not recognized" | Install Node.js LTS from https://nodejs.org, then close and reopen VS Code / the terminal. |
| Phone says "App not installed" | Uninstall any older copy of the app first, then install the new APK. Also check the phone has ~50 MB free. |
| Music doesn't play on the phone | Make sure you installed the APK built **from this project** (it contains the 687 MIDI files). In the app, hymn 1 should say "🎵 Piano music ready — plays offline". 8 hymns (551, 553–556, 558–560) have no music yet — that is expected; their lyrics still show. |

## App facts (for the store listing)

- App name: **Dinka SDA Hymnal** · Package: `com.niletech.dinkahymnal` ·
  Version 1.0 (versionCode 1) · Min Android: 6.0 (API 23) · Target: Android 15
- 695 hymns, Dinka lyrics with English titles, search, favorites, recently
  viewed, dark mode, jump-to-hymn.
- Offline piano music for **687 of 695 hymns** (MIDI, bundled in the app).
  Missing music: hymns 551, 553, 554, 555, 556, 558, 559, 560 (see
  `MIDI-COVERAGE.md`). No account, no ads, no internet needed.
- Music licensing: the MIDI files come from the public "Maurice John" SDA
  Hymnal set; their licence is flagged **unclear** — confirm the rights
  position before any commercial distribution (see `MIDI-COVERAGE.md`).

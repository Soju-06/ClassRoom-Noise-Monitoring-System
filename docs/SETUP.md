# Setup Guide

This guide explains how to get the **ClassRoom Noise Monitoring System** running:
Firebase → ESP32 firmware → Flutter app.

> Repository convention: the source files are stored with descriptive
> extension-less names (`App`, `app new`, `ESP32 Code`, `hardware`,
> `pubyamal old`, `pubyaml anit`) and are kept under those names. The embedded
> credentials in the two ESP32 sketches are `YOUR_...` placeholders. When you
> build the project, copy their **contents** into the appropriate files of a
> fresh Flutter / Arduino project as described below.

---

## 1. Prerequisites

| Tool | Version used by this project | Notes |
| --- | --- | --- |
| Flutter SDK | 3.38.x (stable channel) | includes Dart 3.x |
| Android Studio / Android SDK | SDK 36, AGP 8.11.x | emulator or physical Android phone |
| JDK | 21 (LTS) | AGP 8.11 supports JDK 17–24; JDK 25+ fails |
| Arduino IDE | 2.x | with **esp32** board package by Espressif |
| Firebase project | free Spark plan is enough | Realtime Database + Cloud Firestore |
| Git | any recent | |

### Hardware

ESP32 DevKit, RC522 RFID reader + tag/card, sound sensor module (KY-037 or
MAX4466), push button, 2 LEDs, 2 × 220 Ω resistors, breadboard and jumper wires.
Wiring details: [HARDWARE.md](HARDWARE.md).

---

## 2. Firebase configuration

1. Create a Firebase project (or reuse the existing one configured in
   `lib/firebase_options.dart` / `google-services.json`).
2. **Realtime Database** — create a database and note its URL. The app and
   firmware use this path:

   ```text
   classroom_status/
     └── S6_CS_B/
           ├── decibels          (number)
           ├── isTeacherPresent  (boolean)
           └── isUnlocked        (boolean)
   ```

3. **Cloud Firestore** — create a database and the collections described in
   [DATABASE.md](DATABASE.md):

   - `users/{autoId}` → `{ email, password, role }`
   - `faculty/{autoId}` → `{ name, code }`
   - `timetable/{Mon…Fri}` → `{ periods: [ { p, s, f } ] }`
   - `management_alerts/{autoId}` → `{ room, level, timestamp }`
   - `system_settings/config` → `{ alert2_thresh, alert3_thresh }`

   Optional seed document:

   ```json
   // system_settings/config
   {
     "alert2_thresh": 60,
     "alert3_thresh": 80
   }
   ```

4. Download `google-services.json` for the Android package
   `com.example.miniproject` and place it in `android/app/`.
5. Generate `lib/firebase_options.dart`:

   ```bash
   dart pub global activate flutterfire_cli
   flutterfire configure
   ```

   > The Flutter app imports `firebase_options.dart`, which is **not** included
   > in the mini-project repository because it is generated per Firebase project.

---

## 3. Run the Flutter app

The latest app version is the file **`app new`** (with the live `fl_chart`
graph, dynamic user management and configurable thresholds). `App` is the
earlier version kept for reference.

```bash
# 1. Create a fresh Flutter project (any name)
flutter create miniproject
cd miniproject

# 2. Replace the entry point with the app source
#    (copy the CONTENTS of "app new" into lib/main.dart)
#    Windows PowerShell:
Copy-Item "path\to\ClassRoom-Noise-Monitoring-System\app new" "lib\main.dart"

# 3. Add the dependencies from "pubyaml anit" to pubspec.yaml
```

`pubspec.yaml` dependencies:

```yaml
dependencies:
  flutter:
    sdk: flutter
  firebase_core: ^2.24.2
  firebase_database: ^10.4.0
  cloud_firestore: ^4.14.0
  vibration: ^2.0.1
  shared_preferences: ^2.2.2
  flutter_local_notifications: ^17.0.0
  timezone: ^0.9.2
  fl_chart: ^0.69.0
```

Android project requirements:

- `android/app/google-services.json` present (step 2.4).
- Google Services Gradle plugin enabled (FlutterFire CLI / `flutterfire configure` does this).
- In `android/app/build.gradle.kts`, `flutter_local_notifications` needs core
  library desugaring:

  ```kotlin
  compileOptions {
      isCoreLibraryDesugaringEnabled = true
      sourceCompatibility = JavaVersion.VERSION_1_8
      targetCompatibility = JavaVersion.VERSION_1_8
  }
  // dependencies { coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.0.3") }
  ```

- `android/app/src/main/AndroidManifest.xml` permissions:
  `INTERNET`, `VIBRATE` (notification permission is requested at runtime on Android 13+).
- Use **JDK 21** for Gradle (`org.gradle.java.home` in `android/gradle.properties`
  or `flutter config --jdk-dir <jdk21>` if your default Java is newer).

Then:

```bash
flutter pub get
flutter devices
flutter run -d <device-id>        # emulator or USB-connected Android phone
```

For the older `App` version, use the dependencies from `pubyamal old`
(no `fl_chart`) and copy `App` to `lib/main.dart`.

### Demo login

| Version | Login | Password | Role |
| --- | --- | --- | --- |
| `app new` (v2) | `[removed]` | `[removed]` | SuperAdmin fallback |
| `app new` (v2) | any Firestore `users` document | its `[removed]` field | `Teacher` / `HOD` / `SuperAdmin` |
| `App` (v1) | `[removed]` / `[removed]` / `[removed]` | `[removed]` | SuperAdmin / HOD / Teacher |

> ⚠️ These are demo credentials from the original academic project. Do not
> use them in a real deployment — see [SECURITY.md](../SECURITY.md).

---

## 4. Flash the ESP32 firmware

Two sketches are provided:

| File | Notes |
| --- | --- |
| `hardware` | **Recommended.** Same as `ESP32 Code` plus a 1-second rate limiter so the Realtime Database writes at most once per second. |
| `ESP32 Code` | Earlier version that writes on every loop iteration. |

Arduino IDE steps:

1. Create a folder `hardware/` and save the contents of the file `hardware` as
   `hardware/hardware.ino` (Arduino requires the sketch name to match its folder).
2. Install the libraries (Library Manager):
   - **MFRC522** by GithubCommunity
   - **Firebase Arduino Client Library for ESP8266 and ESP32** by mobizt
     (also installs/needs **ArduinoJson**)
3. Select board **ESP32 Dev Module** (or your specific ESP32 variant) and the
   correct COM/tty port.
4. Replace the placeholders at the top of the sketch with your own values:
   - `WIFI_SSID` → `YOUR_WIFI_SSID`
   - `WIFI_PASSWORD` → `YOUR_WIFI_PASSWORD`
   - `API_KEY` → `YOUR_FIREBASE_WEB_API_KEY`
   - `DATABASE_URL` → `https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com/`
   - `PROJECT_ID` → `YOUR_PROJECT_ID`
   - `legacy_token` → `YOUR_RTDB_LEGACY_TOKEN`
   Prefer keeping them in an untracked `secrets.h` (e.g. `#include "secrets.h"`)
   so real values are never committed.
5. Wire the components per [HARDWARE.md](HARDWARE.md), connect the board via USB,
   then **Upload**.
6. Open Serial Monitor at **115200 baud**. You should see `WiFi Connected!`,
   `--- RTDB SYSTEM ACTIVE ---` and lines like `dB: 47 | RTDB: SUCCESS`.

> The credentials that were originally in the sketches were replaced with
> placeholders in the current files, but the old values remain in the public git
> history. **Rotate them** (legacy database token, Wi-Fi password, API key) before
> flashing anything real — see [SECURITY.md](../SECURITY.md).

---

## 5. First-run checklist

- [ ] Serial monitor shows `dB: … | RTDB: SUCCESS` at ~1 Hz.
- [ ] Realtime Database shows `classroom_status/S6_CS_B/decibels` updating.
- [ ] Tapping the RFID card sets `isTeacherPresent = true` and `isUnlocked = true`,
      and pulses the RFID LED.
- [ ] Pressing the button sets both flags to `false`.
- [ ] Clapping/loud noise raises the dB value, lights the local LED at ≥ 55 dB.
- [ ] App logs in, shows the live dB value and the 30-point graph moves.
- [ ] With role **Teacher**, going above `alert2_thresh` (default 60 dB) vibrates
      the phone and shows a **CRITICAL ALERT** notification.
- [ ] Above `alert3_thresh` (default 80 dB), Teacher/HOD/SuperAdmin receive a
      **SEVERE ALERT** notification and a row appears in **Recent Alerts**.

---

## 6. Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| Gradle fails with a bare version number (e.g. `25.0.4`) | Use JDK 21 (`org.gradle.java.home` in `android/gradle.properties`). |
| `Target of URI doesn't exist: 'firebase_options.dart'` | Run `flutterfire configure` or copy the generated file into `lib/`. |
| App stuck at login / "Invalid Credentials" | Check `users` documents or the `[removed]` / `[removed]` fallback; ensure Firestore rules allow reads for your test. |
| Dashboard shows `0 dB` | ESP32 offline or wrong RTDB path; verify `classroom_status/S6_CS_B/decibels` in Firebase Console. |
| No vibration | Role must be `Teacher`; test device needs a vibration motor; Android battery saver may suppress it. |
| No notifications | Grant notification permission (Android 13+); check that the room is not unlocked and not in break time. |
| RFID not detected | RC522 must be powered from **3.3 V**; verify SPI pins (SCK 9, MISO 5, MOSI 6, SS 8, RST 20). |
| `RTDB: FAIL` in Serial Monitor | Wrong `DATABASE_URL` / expired `legacy_token` / Wi-Fi not connected. |
| Flutter app can't reach Firebase on emulator | Emulator needs internet; check API key restrictions and that the device clock is correct. |

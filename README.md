<div align="center">

<img src="images/banner.png" alt="ClassRoom Noise Monitoring System banner" width="100%">

# ClassRoom Noise Monitoring System

**A real-time IoT + mobile system that listens to a classroom, streams its noise level to the cloud, and alerts teachers and administrators before the room gets out of control.**

[![Flutter](https://img.shields.io/badge/Flutter-3.x-02569B?logo=flutter&logoColor=white)](https://flutter.dev)
[![Dart](https://img.shields.io/badge/Dart-3.x-0175C2?logo=dart&logoColor=white)](https://dart.dev)
[![ESP32](https://img.shields.io/badge/ESP32-Arduino-E7352C?logo=espressif&logoColor=white)](https://www.espressif.com)
[![Firebase](https://img.shields.io/badge/Firebase-RTDB%20%2B%20Firestore-FFCA28?logo=firebase&logoColor=black)](https://firebase.google.com)
[![Platform](https://img.shields.io/badge/Platform-Android-3DDC84?logo=android&logoColor=white)](#)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

[Overview](#-overview) ·
[Features](#-features) ·
[Architecture](#-system-architecture) ·
[Repository guide](#-repository-guide) ·
[Screenshots](#-screenshots) ·
[Getting started](docs/SETUP.md) ·
[Docs](#-documentation)

</div>

---

## 📖 Overview

Noise in a classroom is one of the most common barriers to effective teaching, yet
it is usually managed by asking the room to quiet down — repeatedly. The
**ClassRoom Noise Monitoring System** automates that feedback loop:

1. An **ESP32** with a sound sensor continuously estimates the room's noise level.
2. It **unlocks the room** when the teacher taps an **RFID card**, and **re-arms** it
   with an exit button when the teacher leaves.
3. Every reading is published to **Firebase Realtime Database** and shown live on a
   **Flutter dashboard** as a large decibel readout and a rolling 30-point graph.
4. When noise crosses configurable thresholds while the room is unsupervised, the
   app **vibrates the teacher's phone**, sends **local notifications** to the right
   roles, and writes a **management alert** for the HOD / SuperAdmin to review.
5. Alerts pause automatically during **break times** and while the teacher is
   **present in the room** (RFID unlocked), so the system only reacts to genuine
   out-of-control situations.

The project was built as a **mini project** at *Viswajyothi College of Engineering
and Technology, Vazhakulam* (APJ Abdul Kalam Technological University), and is
published here as a complete reference implementation.

---

## ✨ Features

### 📡 Live monitoring
- **Real-time decibel stream** from Firebase Realtime Database — no refresh needed.
- **Big, glanceable noise meter** that turns red at the critical threshold.
- **30-point live line graph** (`fl_chart`) of the most recent readings.
- **Faculty presence chip** (`FACULTY PRESENT` / `ROOM UNSUPERVISED`) driven by the RFID state.
- **Break-time and RFID mute indicators** so it is clear when alerts are paused.

### 🚨 Multi-level alerting
| Level | Trigger (default) | What happens |
| --- | --- | --- |
| **Local warning** | ≥ 55 dB | Noise LED on the ESP32 lights up instantly (works even without internet) |
| **Critical** | ≥ 60 dB (`alert2_thresh`) | Teacher gets a **CRITICAL ALERT** notification and a 400 ms **vibration** while the app is open |
| **Severe** | ≥ 80 dB (`alert3_thresh`) | Teacher, HOD and SuperAdmin all receive a **SEVERE ALERT** notification; the event is logged to `management_alerts` and appears in **Recent Alerts** |

- Thresholds are **adjustable from the app** (SuperAdmin → System Control).
- Alerts are **muted** when the room is RFID-unlocked, during break windows
  (10:30–10:45 and 13:00–14:00 by default), or when the reading is invalid.

### 👥 Role-based access
| Role | Live dashboard | Timetable | Faculty directory | System control / Users | Alert behaviour |
| --- | :---: | :---: | :---: | :---: | --- |
| **Teacher** | ✅ | view + add/delete | view | — | vibration + critical & severe notifications |
| **HOD** | ✅ | view + add/delete | view + add/delete | — | severe notifications |
| **SuperAdmin** | ✅ | view | view | ✅ thresholds + user management | severe notifications |

### 🏫 Classroom management modules
- **Weekly Timetable** — Monday to Friday periods stored in Firestore; teachers and
  HODs can add periods and swipe to delete.
- **Faculty Directory** — searchable-by-eye list of staff maintained by the HOD.
- **Recent Alerts** — the latest 20 logged high-noise events, newest first.
- **User Management** — SuperAdmin can add, edit roles of, and delete users.
- **Block users** — setting `block_<email>: true` in `system_settings/config`
  blocks a user from logging in.

### 🔌 Hardware
- **ESP32** with a sound sensor, **RC522 RFID** reader, exit button and two LEDs.
- RFID tap marks the teacher present and unlocks the room; button clears both.
- `hardware` firmware **rate-limits cloud writes to ≤ 1 per second** while still
  reacting locally in real time.
- Reconnects automatically if Wi-Fi drops (firmware handles the reconnect loop).

---

## 🏗 System Architecture

<p align="center">
  <img src="images/architecture.png" alt="System architecture: ESP32 → Firebase → Flutter app" width="100%">
</p>

| Layer | Technology | Role |
| --- | --- | --- |
| **Edge** | ESP32 (Arduino C++) + sound sensor, RC522, button, LEDs | Sample noise, publish state, local LED, RFID unlock/exit |
| **Live cloud** | Firebase Realtime Database | `/classroom_status/S6_CS_B/{decibels,isTeacherPresent,isUnlocked}` — consumed as a live stream |
| **Config & history** | Cloud Firestore | `users`, `faculty`, `timetable`, `management_alerts`, `system_settings/config` |
| **Client** | Flutter for Android | Role-based dashboard, graph, alerts, notifications, vibration |

### Alert decision flow

<p align="center">
  <img src="images/alert-flow.png" alt="Alert decision flow" width="100%">
</p>

```
Sound → ESP32 samples 50 ms → peak-to-peak mapped 35–95 dB, clamped 30–100
      → RTDB /classroom_status/S6_CS_B  (≤ 1 write/sec)
      → Flutter live snapshot
          ├─ alerts muted? (RFID unlocked · break time · dB ≤ 0) → dashboard only
          ├─ dB ≥ alert3 (80) → SEVERE  → notify Teacher/HOD/SuperAdmin + log management_alert
          ├─ dB ≥ alert2 (60) → CRITICAL → notify Teacher + vibrate (teacher app open)
          └─ otherwise        → normal, keep graphing
```

Deep dives: **[Architecture](docs/ARCHITECTURE.md)** ·
**[Alert flow](docs/ARCHITECTURE.md#3-alert-logic-flutter-app-new)** ·
**[Data model](docs/DATABASE.md)**.

---

## 🔌 Hardware & Wiring

<p align="center">
  <img src="images/hardware-wiring.png" alt="Hardware and pin mapping" width="100%">
</p>

| Component | ESP32 pin | Notes |
| --- | --- | --- |
| Sound sensor (analog out) | `GPIO 0` | sampled with 12-bit ADC |
| Noise indicator LED | `GPIO 1` | via 220 Ω to GND; on at ≥ 55 dB |
| Exit / re-arm button | `GPIO 3` | active HIGH in the sketch |
| RFID status LED | `GPIO 4` | via 220 Ω to GND; pulses on tap/press |
| RC522 — SDA/SS | `GPIO 8` | `SS_PIN`, SPI chip select |
| RC522 — SCK | `GPIO 9` | `SPI.begin(9, 5, 6, 8)` |
| RC522 — MISO | `GPIO 5` | |
| RC522 — MOSI | `GPIO 6` | |
| RC522 — RST | `GPIO 20` | |
| RC522 — VCC | `3V3` | **3.3 V only — never 5 V** |

Full bill of materials, caveats (GPIO 1 is UART0 TX on many boards) and the dB
estimation algorithm: **[docs/HARDWARE.md](docs/HARDWARE.md)**.

---

## 📁 Repository guide

> The original submission files are kept under their original names. The two
> ESP32 sketches have had their embedded credentials replaced with placeholders
> (`YOUR_WIFI_SSID`, `YOUR_FIREBASE_WEB_API_KEY`, …); the rest of the code is
> unchanged. Each row below explains what the file is and which copy to use.

| Path | What it is | Status |
| --- | --- | --- |
| [`app new`](app%20new) | **Flutter app v2 (recommended)** — single-file Dart app: login, live dashboard + 30-point `fl_chart` graph, alerts, timetable, faculty, system control, user management | reference source |
| [`App`](App) | Flutter app v1 — earlier dashboard without the live graph and with hard-coded demo logins | reference source |
| [`hardware`](hardware) | **ESP32 firmware v2 (recommended)** — adds a 1 s rate limiter to Realtime Database writes | reference source |
| [`ESP32 Code`](ESP32%20Code) | ESP32 firmware v1 — writes to RTDB on every loop iteration | reference source |
| [`pubyaml anit`](pubyaml%20anit) | `pubspec.yaml` for `app new` (adds `fl_chart`) | reference source |
| [`pubyamal old`](pubyamal%20old) | `pubspec.yaml` for `App` | reference source |
| [`images/`](images/) | Banner, architecture diagram, hardware wiring diagram, alert flow diagram | added for documentation |
| [`docs/`](docs/) | Setup, architecture, hardware and database guides | added for documentation |
| [`SECURITY.md`](SECURITY.md) | Responsible disclosure + credential-rotation notice | added |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) · [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) | How to contribute and community standards | added |
| [`CHANGELOG.md`](CHANGELOG.md) | Documented history of the project | added |
| [`LICENSE`](LICENSE) | MIT License | added |

> **Why are the code files extension-less?** That is how the original mini-project
> repository was submitted. To build them, copy their contents into the matching
> file of a new Flutter / Arduino project — exact steps are in
> **[docs/SETUP.md](docs/SETUP.md)**.

---

## 📱 Screenshots

<table>
  <tr>
    <td align="center"><img src="images/screenshots/dashboard.png" alt="Live dashboard" width="260"><br><sub><b>Live Dashboard</b> — dB readout, presence &amp; graph</sub></td>
    <td align="center"><img src="images/screenshots/menu.png" alt="Navigation drawer" width="260"><br><sub><b>Navigation</b> — all modules by role</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="images/screenshots/recent-alerts.png" alt="Recent alerts" width="260"><br><sub><b>Recent Alerts</b> — newest first</sub></td>
    <td align="center"><img src="images/screenshots/system-control.png" alt="System control" width="260"><br><sub><b>System Control</b> — thresholds &amp; users</sub></td>
    <td align="center"><sub>Captured from the <code>app new</code> build on an<br>Android 16 (API 36) emulator connected to the live<br>Firebase backend (RTDB + Firestore).</sub></td>
  </tr>
</table>

> The threshold sliders mirror the live Firestore `system_settings/config`
> document — the 66 dB / 79 dB values shown were what this deployment had stored;
> a fresh database falls back to the defaults of 60 dB and 80 dB.

---

## 🚀 Getting started

**Prerequisites:** Flutter 3.x, Android SDK + JDK 21, Arduino IDE with the ESP32
board package, and a Firebase project with Realtime Database + Cloud Firestore.

```bash
# 1. App — create a Flutter project and drop in the v2 source
flutter create miniproject && cd miniproject
#    copy the contents of "app new"   → lib/main.dart
#    copy the contents of "pubyaml anit" → pubspec.yaml
flutter pub get
flutter run            # emulator or USB phone (package com.example.miniproject)

# 2. Firmware — Arduino IDE
#    save the contents of "hardware" as hardware/hardware.ino
#    install MFRRFID "MFRC522" + "Firebase Arduino Client Library for ESP8266 and ESP32"
#    select "ESP32 Dev Module", wire per docs/HARDWARE.md, upload, open Serial @ 115200
```

Demo login for the v2 app: `[removed]` / `[removed]` (SuperAdmin fallback).
See the full, step-by-step **[Setup Guide](docs/SETUP.md)** for Firebase
collections, Android configuration, the first-run checklist and troubleshooting.

---

## ☁️ Cloud data model (at a glance)

```
Realtime Database                      Cloud Firestore
classroom_status/                      users/{id}                  { email, password, role }
└── S6_CS_B/                           faculty/{id}                { name, code }
    ├── decibels        30–100         timetable/{Mon..Fri}        { periods: [ { p, s, f } ] }
    ├── isTeacherPresent boolean       management_alerts/{id}      { room, level, timestamp }
    └── isUnlocked       boolean       system_settings/config      { alert2_thresh, alert3_thresh, block_<email> }
```

Full schemas, access paths and starter security rules:
**[docs/DATABASE.md](docs/DATABASE.md)**.

---

## 📚 Documentation

| Document | Contents |
| --- | --- |
| [docs/SETUP.md](docs/SETUP.md) | Firebase setup, Flutter build/run, Arduino flashing, first-run checklist, troubleshooting |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Components, data flow, alert logic, roles & permissions, screens, version differences, limitations |
| [docs/HARDWARE.md](docs/HARDWARE.md) | Bill of materials, pin map, wiring caveats, dB algorithm, state machine, assembly tips |
| [docs/DATABASE.md](docs/DATABASE.md) | RTDB + Firestore schemas, access-pattern table, starter security rules |
| [SECURITY.md](SECURITY.md) | How to report vulnerabilities and how to harden a real deployment |
| [CHANGELOG.md](CHANGELOG.md) | Project history |

---

## ⚠️ Security notice

The Wi-Fi credentials, Firebase API key, Realtime Database URL and legacy
database token that were originally embedded in the ESP32 sketches have been
**replaced with placeholders** in the current files.

> **The old values still live in the public git history**, so they must be
> treated as compromised. If you fork or deploy this project: **rotate the legacy
> database token and Wi-Fi password, restrict the Firebase API key, lock down
> the RTDB/Firestore rules and move secrets out of source control.** The demo
> logins are intentionally left in place for evaluation — do not reuse them in
> a real classroom. See [SECURITY.md](SECURITY.md) for the full checklist and
> starter rules.

Please report security issues privately as described in [SECURITY.md](SECURITY.md).

---

## 🤝 Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) first —
the original mini-project files are the canonical reference; new work goes into
new files or folders. By participating you agree to the
[Code of Conduct](CODE_OF_CONDUCT.md).

---

## 👥 Authors & Acknowledgements

- **Project by** [Soju-06](https://github.com/Soju-06) and contributors
- **Mini-project report** — *Classroom Noise Monitoring System*, **Alju A Kallen**
  (VJC23CS023), guided by **Mrs. Arsha JK**, Department of Computer Science &
  Engineering, **Viswajyothi College of Engineering and Technology, Vazhakulam**,
  APJ Abdul Kalam Technological University (May 2026)
- Built with [Flutter](https://flutter.dev), [Firebase](https://firebase.google.com),
  [fl_chart](https://pub.dev/packages/fl_chart),
  [flutter_local_notifications](https://pub.dev/packages/flutter_local_notifications),
  [MFRC522](https://github.com/miguelbalboa/rfid) and
  [Firebase Arduino Client Library for ESP32](https://github.com/mobizt/Firebase-ESP-Client)

---

## 📄 License

Released under the [MIT License](LICENSE) © 2026 Soju-06 and contributors.

<div align="center"><sub>Made for quieter, calmer classrooms. 🎧</sub></div>

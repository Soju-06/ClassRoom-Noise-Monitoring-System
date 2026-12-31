# Architecture

![System architecture](../images/architecture.png)

## 1. Components

| Layer | Component | Responsibility |
| --- | --- | --- |
| Edge | **ESP32 DevKit** + sound sensor, RC522 RFID, button, LEDs | Sample the analog sound signal, estimate dB, publish state to Firebase, react locally (LED, RFID unlock, exit button). |
| Cloud — live state | **Firebase Realtime Database** | Holds `/classroom_status/S6_CS_B` (`decibels`, `isTeacherPresent`, `isUnlocked`) updated at most once per second. The app subscribes to it as a stream. |
| Identity | **Firebase Authentication** | Staff and device accounts with administrator-assigned claims. |
| Cloud — config/history | **Cloud Firestore** | `faculty`, `timetable`, `management_alerts` and `system_settings/config`. |
| Client | **Flutter (Android)** | Role-based UI: login, live dB dashboard + chart, alerts, timetable, faculty directory, system control. Sends local notifications and vibration. |

### Why two Firebase databases?

- **Realtime Database** is optimised for low-latency, high-frequency state
  synchronisation — ideal for a live decibel stream consumed by every open app.
- **Cloud Firestore** is used for structured documents, queries and history —
  thresholds, timetables, faculty and alert logs.

---

## 2. Data flow

```text
Analog sound ─► ESP32 (50 ms window, peak-to-peak → mapped dB)
                    │
                    ├─► local LED (on at ≥ 55 dB)
                    ├─► RFID tap  → isUnlocked = true,  isTeacherPresent = true
                    ├─► Button    → isUnlocked = false, isTeacherPresent = false
                    │
                    └─► Realtime Database  /classroom_status/S6_CS_B  (≤ 1 write/s)
                                    │  live stream
                                    ▼
                        Flutter app (all logged-in roles)
                          ├─ Dashboard: big dB value + 30-point fl_chart graph
                          ├─ Background listener: notification logic
                          ├─ Teacher-only vibration at ≥ 60 dB
                          └─ ≥ 80 dB: log entry → Firestore management_alerts
                                    │
                                    ▼
                          Recent Alerts screen (last 20 entries)
```

### Firmware loop (from `hardware` / `ESP32 Code`)

1. Connect to Wi-Fi and wait for Firebase device authentication.
2. `runSoundSensorLogic()`:
   - Sample `analogRead(SENSOR_PIN)` for 50 ms, track min/max.
   - `db = map(peakToPeak, 20, 1000, 35, 95)`, then `constrain(db, 30, 100)`.
   - In `hardware`: publish to `/classroom_status/S6_CS_B/decibels` at most once per
     1000 ms (rate limiter `lastSendTime`); in `ESP32 Code`: publish every loop.
   - Light the noise LED while `db >= dbThreshold` (55).
3. While locked (`!isUnlocked`): poll the RC522. On a valid card, set
   `isTeacherPresent = true` and `isUnlocked = true`, pulse the RFID LED.
4. While unlocked (`isUnlocked`): poll the button. When pressed (HIGH), set
   `isTeacherPresent = false` and `isUnlocked = false`, pulse the RFID LED.

> `db` is a **relative estimate** derived from the sensor's peak-to-peak swing,
> not a calibrated SPL measurement. It is consistent enough for threshold alerts.

---

## 3. Alert logic (Flutter `app new`)

![Alert decision flow](../images/alert-flow.png)

### Thresholds and windows

| Constant | Default | Where it is configured |
| --- | --- | --- |
| `alert2_thresh` (critical) | 60 dB | Firestore `system_settings/config`, adjustable with sliders in **System Control** (SuperAdmin) |
| `alert3_thresh` (severe) | 80 dB | same |
| Local noise LED (`dbThreshold`) | 55 dB | firmware constant `dbThreshold` |
| Break-time windows | 10:30–10:45 and 13:00–14:00 | `_isBreakTime()` in the Flutter source (local device time) |

### Mute conditions

Alerts are suppressed when **any** of these is true:

- `isUnlocked == true` (teacher tapped in with RFID)
- the current time is inside a break window
- `decibels <= 0` (no valid reading)

The dashboard still updates in these cases; it shows a *BREAK TIME — PAUSED*
chip or *Alerts Muted by RFID* text.

### What happens at each level

| Condition | Effect |
| --- | --- |
| `db >= alert2_thresh` | **Teacher** role: *CRITICAL ALERT ⚠️* local notification (background listener). |
| `db >= alert3_thresh` | Teacher / HOD / SuperAdmin: *SEVERE ALERT 🚨* notification. At ≥ 80 dB on the dashboard, a document `{room: "S6 CS B", level: db, timestamp}` is written to `management_alerts`. |
| `db < alert2_thresh` | No alert; live value and graph continue. |

> The foreground dashboard uses fixed thresholds of 60 dB for teacher vibration and 80 dB for logging. The sliders control notifications.
> The severe check is evaluated before the critical check (if-else), so a single
> reading produces only one notification.

---

## 4. Roles and permissions

| Capability | Teacher | HOD | SuperAdmin |
| --- | :---: | :---: | :---: |
| Live monitoring dashboard + graph | ✅ | ✅ | ✅ |
| Recent Alerts | ✅ | ✅ | ✅ |
| Weekly Timetable (view) | ✅ | ✅ | ✅ |
| Weekly Timetable (add / delete periods) | ✅ | ✅ | — |
| Faculty Directory (view) | ✅ | ✅ | ✅ |
| Faculty Directory (add / delete) | — | ✅ | — |
| System Control (threshold sliders) | — | — | ✅ |
| Critical alert vibration + notification | ✅ | — | — |
| Severe alert notification | ✅ | ✅ | ✅ |

The Flutter clients listen for Firebase ID token changes and read the signed `classroomRole` claim. The dashboard and alert subscriptions start only for approved staff roles. Signing out tears down the subscriptions. [Database rules](DATABASE.md) enforce each permission independently of the UI.

---

## 5. Screens (`app new`)

| Screen | What it shows / does |
| --- | --- |
| **Login** | Firebase Authentication email and password. |
| **Live Monitoring** (Dashboard) | Large dB readout (red at ≥ 60 dB, grey while muted), faculty presence chip, break/mute indicators, and *LIVE NOISE METRICS* — a 30-sample sliding `fl_chart` line graph (0–120 dB). |
| **Recent Alerts** | Last 20 `management_alerts` entries, newest first, with room, level and formatted timestamp. |
| **Weekly Timetable** | Mon–Fri tabs; periods from `timetable/{day}`; Teacher/HOD can add via dialog and swipe to delete. |
| **Faculty Directory** | Faculty list from `faculty` ordered by name; HOD can add/delete. |
| **System Control** (SuperAdmin) | Sliders for the two notification thresholds (40–110 dB). |

---

## 6. Version differences

| Feature | `App` (v1) | `app new` (v2, latest) |
| --- | --- | --- |
| Dashboard | Live value, no chart | Live value + 30-point `fl_chart` graph |
| Login | Firebase Authentication | Firebase Authentication |
| Threshold sliders | ✅ | ✅ |
| Timetable / faculty management | Static lists | Firestore, role-based editing |
| Dependencies | `pubyamal old` | `pubyaml anit` (+ `fl_chart`) |

| Firmware | `ESP32 Code` | `hardware` (latest) |
| --- | --- | --- |
| Realtime Database write rate | Every loop iteration | Max once per second (rate limiter) |
| Other logic | identical | identical |

---

## 7. Design notes & known limitations

- **Migration:** see [SECURITY.md](../SECURITY.md) before reusing an existing backend.
- **dB is relative:** the sensor is mapped linearly from peak-to-peak amplitude;
  differences in sensor, power supply and microphone placement shift readings.
  Calibrate against a reference meter if absolute SPL values are needed.
- **Single room:** the app is wired to the room key `S6_CS_B` (displayed as
  `S6 CS B`). Supporting more rooms means making the key a parameter.
- **Access changes:** existing Firebase ID tokens may remain valid until expiry. Remove access promptly and revoke sessions when an account is retired.
- **Offline behaviour:** the app needs network access to read live data; the
  firmware keeps the local LED working even if `Firebase.RTDB.setInt` fails.

# Architecture

![System architecture](../images/architecture.png)

## 1. Components

| Layer | Component | Responsibility |
| --- | --- | --- |
| Edge | **ESP32 DevKit** + sound sensor, RC522 RFID, button, LEDs | Sample the analog sound signal, estimate dB, publish state to Firebase, react locally (LED, RFID unlock, exit button). |
| Cloud — live state | **Firebase Realtime Database** | Holds `/classroom_status/S6_CS_B` (`decibels`, `isTeacherPresent`, `isUnlocked`) updated at most once per second. The app subscribes to it as a stream. |
| Cloud — config/history | **Cloud Firestore** | `users`, `faculty`, `timetable`, `management_alerts`, `system_settings/config` (thresholds + blocked users). |
| Client | **Flutter (Android)** | Role-based UI: login, live dB dashboard + chart, alerts, timetable, faculty directory, system control. Sends local notifications and vibration. |

### Why two Firebase databases?

- **Realtime Database** is optimised for low-latency, high-frequency state
  synchronisation — ideal for a live decibel stream consumed by every open app.
- **Cloud Firestore** is used for structured documents, queries and history —
  users, roles, timetables, faculty and alert logs.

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
                          ├─ Teacher-only: vibration at ≥ alert2_thresh
                          └─ ≥ alert3_thresh: log entry → Firestore management_alerts
                                    │
                                    ▼
                          Recent Alerts screen (last 20 entries)
```

### Firmware loop (from `hardware` / `ESP32 Code`)

1. Wait for Wi-Fi connection.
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
| `db >= alert2_thresh` | **Teacher** role: 400 ms vibration (foreground) and *CRITICAL ALERT ⚠️* local notification (background listener). |
| `db >= alert3_thresh` | Teacher / HOD / SuperAdmin: *SEVERE ALERT 🚨* notification. Any role on the dashboard: a document `{room: "S6 CS B", level: db, timestamp}` is written to `management_alerts`. |
| `db < alert2_thresh` | No alert; live value and graph continue. |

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
| User Management (add / edit / delete users) | — | — | ✅ |
| Critical alert vibration + notification | ✅ | — | — |
| Severe alert notification | ✅ | ✅ | ✅ |

Authentication in `app new`: a login is accepted if the email/password pair
matches a document in Firestore `users`, or if the credentials are the
`[removed]` / `[removed]` SuperAdmin fallback. A user can be blocked with
`block_<email>: true` in `system_settings/config`. The role is cached in
`SharedPreferences` (`userRole`) for auto-login until **Logout**.

---

## 5. Screens (`app new`)

| Screen | What it shows / does |
| --- | --- |
| **Login** | Gradient screen with Faculty Email/ID and Password; stores role on success. |
| **Live Monitoring** (Dashboard) | Large dB readout (red at ≥ 60 dB, grey while muted), faculty presence chip, break/mute indicators, and *LIVE NOISE METRICS* — a 30-sample sliding `fl_chart` line graph (0–120 dB). |
| **Recent Alerts** | Last 20 `management_alerts` entries, newest first, with room, level and formatted timestamp. |
| **Weekly Timetable** | Mon–Fri tabs; periods from `timetable/{day}`; Teacher/HOD can add via dialog and swipe to delete. |
| **Faculty Directory** | Faculty list from `faculty` ordered by name; HOD can add/delete. |
| **System Control** (SuperAdmin) | Sliders for `alert2_thresh` (40–110 dB) and `alert3_thresh`, plus *Manage Teachers & HODs*. |
| **User Management** (SuperAdmin) | List/add/edit/delete users with roles Teacher, HOD, SuperAdmin. |

---

## 6. Version differences

| Feature | `App` (v1) | `app new` (v2, latest) |
| --- | --- | --- |
| Dashboard | Live value, no chart | Live value + 30-point `fl_chart` graph |
| Login | Hard-coded `[removed]`, `[removed]`, `[removed]` | Firestore `users` collection + `[removed]` SuperAdmin fallback |
| User management screen | ❌ | ✅ (SuperAdmin) |
| Threshold sliders | ✅ | ✅ |
| Timetable / faculty management | ✅ | ✅ |
| Dependencies | `pubyamal old` | `pubyaml anit` (+ `fl_chart`) |

| Firmware | `ESP32 Code` | `hardware` (latest) |
| --- | --- | --- |
| Realtime Database write rate | Every loop iteration | Max once per second (rate limiter) |
| Other logic | identical | identical |

---

## 7. Design notes & known limitations

- **Security:** the login flow compares passwords stored in plain text in
  Firestore, and the sketch credentials were redacted to placeholders only in
  the current revision (old values remain in git history) — acceptable for a
  classroom prototype, not for production. See [SECURITY.md](../SECURITY.md).
- **dB is relative:** the sensor is mapped linearly from peak-to-peak amplitude;
  differences in sensor, power supply and microphone placement shift readings.
  Calibrate against a reference meter if absolute SPL values are needed.
- **Single room:** the app is wired to the room key `S6_CS_B` (displayed as
  `S6 CS B`). Supporting more rooms means making the key a parameter.
- **No auth on Firebase:** client-side role checks are UI-level only; enforce
  roles with Firestore/RTDB security rules for real deployments.
- **Offline behaviour:** the app needs network access to read live data; the
  firmware keeps the local LED working even if `Firebase.RTDB.setInt` fails.

# Firebase Data Model

The project uses two Firebase products:

- **Realtime Database** — low-latency live classroom state.
- **Cloud Firestore** — users, configuration, timetable, faculty and alert history.

---

## 1. Realtime Database

```text
classroom_status/
  └── S6_CS_B/
        ├── decibels          number   30–100 (relative dB estimate)
        ├── isTeacherPresent  boolean  true after RFID tap, false after button press
        └── isUnlocked        boolean  true = alerts muted while teacher is in class
```

| Field | Written by | Read by | Meaning |
| --- | --- | --- | --- |
| `decibels` | ESP32 firmware (≤ 1 write/sec in `hardware`; every loop in `ESP32 Code`) | App dashboard, background alert listener | Current noise level |
| `isTeacherPresent` | ESP32 on RFID tap (`true`) / button press (`false`) | Dashboard presence chip | Is a faculty member in the room? |
| `isUnlocked` | ESP32 on RFID tap (`true`) / button press (`false`) | Alert listener, dashboard | Are noise alerts muted? |

The app listens with:

```dart
FirebaseDatabase.instance.ref('classroom_status/S6_CS_B').onValue.listen((event) { ... });
```

---

## 2. Cloud Firestore

### `users/{autoId}`

```json
{
  "email": "teacher@vjcet.ac.in",
  "role": "Teacher"
}
```

- `role` values used by the UI: `Teacher`, `HOD`, `SuperAdmin`.
- Managed by SuperAdmin in **System Control → Manage Teachers & HODs**.
- Login also accepts the built-in SuperAdmin fallback `[removed]` / `[removed]`
  (in `app new`).

### `system_settings/config`

```json
{
  "alert2_thresh": 60,
  "alert3_thresh": 80,
  "block_someone@example.com": true
}
```

- `alert2_thresh` — critical threshold (default 60 dB): Teacher vibration +
  critical notification.
- `alert3_thresh` — severe threshold (default 80 dB): severe notification to
  Teacher/HOD/SuperAdmin and a log entry in `management_alerts`.
- `block_<email>` — when `true`, login for that email is rejected with
  *Access Blocked*.

### `management_alerts/{autoId}`

```json
{
  "room": "S6 CS B",
  "level": 84,
  "timestamp": "<serverTimestamp>"
}
```

- Appended by the dashboard whenever `decibels >= 80` (and alerts are not muted).
- **Recent Alerts** shows the latest 20, ordered by `timestamp` descending.

### `faculty/{autoId}`

```json
{
  "name": "Mrs. Arsha JK",
  "code": "AJ"
}
```

- Listed alphabetically in **Faculty Directory**; HOD can add or delete entries.

### `timetable/{day}` — `day` ∈ `Mon, Tue, Wed, Thu, Fri`

```json
{
  "periods": [
    { "p": "1", "s": "Computer Networks", "f": "Mrs. Arsha JK" },
    { "p": "2", "s": "Operating Systems", "f": "Mr. …" }
  ]
}
```

- Added/deleted from the **Weekly Timetable** tab (Teacher and HOD).
- Stored as an array; the app uses `arrayUnion` / `arrayRemove`.

---

## 3. Access pattern summary

| Action | App location | Firebase product | Path |
| --- | --- | --- | --- |
| Live dB & state stream | Dashboard, background listener | RTDB | `/classroom_status/S6_CS_B` |
| Check blocked user | Login | Firestore | `system_settings/config` |
| Validate login | Login | Firestore | `users` (where email & password) |
| Read thresholds | System Control, background listener | Firestore | `system_settings/config` |
| Update thresholds | System Control | Firestore | `system_settings/config` |
| Log high-noise event | Dashboard (`db >= 80`) | Firestore | `management_alerts` |
| List recent alerts | Recent Alerts | Firestore | `management_alerts` (limit 20) |
| Read timetable | Weekly Timetable | Firestore | `timetable/{day}` |
| Add / remove period | Weekly Timetable | Firestore | `timetable/{day}` |
| Read faculty | Faculty Directory | Firestore | `faculty` |
| Add / remove faculty | Faculty Directory | Firestore | `faculty` |
| Manage users | User Management | Firestore | `users` |

---

## 4. Security rules

The original project relies on permissive rules so the classroom prototype
works quickly. **For any real deployment, lock the databases down.**

Starter rules for a private deployment (after rotating all credentials — see
[SECURITY.md](../SECURITY.md)):

**Realtime Database**

```json
{
  "rules": {
    "classroom_status": {
      "$room": {
        ".read": "auth != null",
        ".write": "auth != null && auth.token.admin === true"
      }
    }
  }
}
```

**Cloud Firestore**

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() { return request.auth != null; }
    function isAdmin() {
      return isSignedIn() &&
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'SuperAdmin';
    }

    match /system_settings/{doc}      { allow read: if isSignedIn(); allow write: if isAdmin(); }
    match /users/{doc}                { allow read, write: if isAdmin(); }
    match /management_alerts/{doc}    { allow create: if isSignedIn(); allow read: if isSignedIn(); }
    match /timetable/{day}            { allow read: if isSignedIn(); allow write: if isSignedIn(); }
    match /faculty/{doc}              { allow read: if isSignedIn(); allow write: if isSignedIn(); }
  }
}
```

> These snippets are starting points for a properly authenticated redesign
> (Firebase Authentication + role claims). The current app authenticates by
> querying the `users` collection directly, which cannot be made secure with
> rules alone. See [SECURITY.md](../SECURITY.md) for the full hardening checklist.

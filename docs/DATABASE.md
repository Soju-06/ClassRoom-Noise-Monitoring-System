# Firebase Data Model

The project uses two Firebase products:

- **Realtime Database** — low-latency live classroom state.
- **Cloud Firestore** — configuration, timetable, faculty and alert history.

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

Firebase Authentication manages identities. Only the trusted administration tool assigns the `classroomRole` and `classroomRoom` claims. No client may read or write legacy `users` documents.

### `system_settings/config`

```json
{
  "alert2_thresh": 60,
  "alert3_thresh": 80
}
```

The notification thresholds default to 60 and 80 dB. Remove old account block fields from this document before granting staff access. Disable accounts via Firebase Authentication.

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

## 3. Enforced access

| Path | Read | Write |
| --- | --- | --- |
| RTDB `classroom_status/S6_CS_B` | Staff | Device assigned to this room, only its three fields |
| `system_settings/config` | Staff | SuperAdmin, threshold fields only |
| `management_alerts` | Staff | Staff may append valid alerts with a server timestamp |
| `faculty` | Staff | HOD may create and delete |
| `timetable/{day}` | Staff | Teacher or HOD may set weekday periods |
| All other paths | Denied | Denied |

Staff roles are `Teacher`, `HOD` and `SuperAdmin`. Rules live in [database.rules.json](../database.rules.json) and [firestore.rules](../firestore.rules). See [setup](SETUP.md) for testing and deployment.

Alerts are client-generated. The rules check the shape, range and timestamp of an alert. They cannot establish whether a particular measurement took place. Use trusted ingestion for audit-grade data.

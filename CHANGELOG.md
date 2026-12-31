# Changelog

All notable changes to the **ClassRoom Noise Monitoring System** are documented
here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- **Documentation** — new README with overview, architecture, hardware pin map,
  screenshots, repository guide and setup summary.
- **Diagrams** — `images/banner.png`, `images/architecture.png`,
  `images/hardware-wiring.png`, `images/alert-flow.png` (editable SVG sources
  alongside each PNG).
- **Screenshots** — `images/screenshots/` with login, live dashboard, navigation
  menu, recent alerts and system control captured from a real Android emulator
  build connected to the live Firebase backend.
- **Guides** — `docs/SETUP.md`, `docs/ARCHITECTURE.md`, `docs/HARDWARE.md`,
  `docs/DATABASE.md`.
- **Community & legal** — `LICENSE` (MIT), `SECURITY.md`, `CONTRIBUTING.md`,
  `CODE_OF_CONDUCT.md`, `CHANGELOG.md`, `.gitignore`.
- **GitHub metadata** — repository description and topics.

### Security
- Added an explicit credential-rotation notice in `SECURITY.md` for the secrets
  embedded in the original academic source files. **The original files
  (`App`, `app new`, `ESP32 Code`, `hardware`) were not modified.**

> The original project files are intentionally preserved unmodified for academic
> record, so their content does not appear as changes in this changelog.

## [2.0.0] — Mini-project submission

### Added
- **Flutter app v2 (`app new`)**
  - Firestore-backed user management with roles **Teacher**, **HOD** and
    **SuperAdmin**.
  - Live noise dashboard with a 30-sample `fl_chart` line graph.
  - Two-level alerting from Firestore `system_settings/config` thresholds
    (`alert2_thresh`, `alert3_thresh`): local notifications for critical/severe
    events, 400 ms vibration for the Teacher role, and `management_alerts`
    logging for severe events.
  - Break-time alert muting (10:30–10:45 and 13:00–14:00).
  - SuperAdmin controls to adjust thresholds and manage users.
  - Timetable (Mon–Fri) and Faculty Directory management.
- **ESP32 firmware v2 (`hardware`)**
  - 1-second rate limiter on Realtime Database writes.
  - RFID unlock / teacher-present state with exit-button re-arm.
  - Local noise LED at ≥ 55 dB.
- **Dependencies** — `pubyaml anit` adds `fl_chart`.

## [1.0.0] — Initial mini project

### Added
- **Flutter app v1 (`App`)** — live dB dashboard, role logins
  (`[removed]`, `[removed]`, `[removed]`), alerts, timetable, faculty
  directory and threshold control.
- **ESP32 firmware v1 (`ESP32 Code`)** — sound sampling, dB mapping, RFID
  unlock, button re-arm, Realtime Database publishing.
- **Dependencies** — `pubyamal old`.

[2.0.0]: https://github.com/Soju-06/Mini-project
[1.0.0]: https://github.com/Soju-06/Mini-project

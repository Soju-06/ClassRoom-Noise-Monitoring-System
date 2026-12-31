# Setup and migration

Both Flutter clients require Firebase Authentication and signed staff roles. Both ESP32 sketches require an individual device account. Earlier builds will stop working when the new rules take effect.

## 1. Secure the backend

If you are reusing the original project, complete the [exposure checklist](../SECURITY.md) first. Use a dedicated Firebase project for this application. The included rules deny access to unrelated paths.

1. Enable Email/Password sign-in in Firebase Authentication. Create a Cloud Firestore database and a Realtime Database in locked mode. Record the project ID and the exact RTDB URL.
2. For an existing deployment, isolate it while migrating. Review and preserve any required non-sensitive data. Move staff to Firebase Authentication with fresh passwords, disable blocked accounts and remove the old `users` collection. Strip `block_*` and other personal fields from `system_settings/config`. Keep only the two numeric thresholds, or omit the document to use the defaults.
3. Install Node.js 22 or 24 and JDK 21. From the repository root, install the locked tools and run the local [rules tests](../security/rules.test.mjs).

```sh
npm ci --prefix security --ignore-scripts
npm test --prefix security
```

The tests clear local emulator data for `demo-classroom`. The emulators use ports 8080 and 9000. Stop other instances first.

4. Review [the permissions table](DATABASE.md). Install the Firebase CLI and sign in. Replace `PROJECT_ID` with the intended project ID. Deploy only to the matching dedicated project after reviewing any existing rules. This replaces its default Firestore and RTDB policies.

```sh
firebase login
firebase deploy --only firestore:rules,database --project PROJECT_ID
```

## 2. Provision identities

Create each staff or board account under **Firebase Authentication → Users**. Use a different password for each and copy the exact Authentication UID. Verify the identity before assigning privileges. A new account has no classroom access until assigned a role.

Use a trusted workstation with [Application Default Credentials](https://firebase.google.com/docs/admin/setup) authorized to administer Firebase Authentication. The Firebase CLI login alone does not configure ADC. Keep administrative credentials off devices and outside the repository.

```sh
node security/role.mjs PROJECT_ID STAFF_UID Teacher
node security/role.mjs PROJECT_ID HEAD_UID HOD
node security/role.mjs PROJECT_ID ADMIN_UID SuperAdmin
node security/role.mjs PROJECT_ID BOARD_UID Device
```

Run only the applicable commands, replacing the sample IDs. The helper sets `classroomRole` and sets `classroomRoom` to `S6_CS_B` for the board. It preserves unrelated claims and revokes refresh tokens. After a change, sign out and back in or restart the board. Existing ID tokens may still work until expiry. To withdraw access, run `node security/role.mjs PROJECT_ID AUTH_UID Remove` and disable the account in Authentication if it is no longer needed.

## 3. Run the Android app

Use a recent stable Flutter SDK (the source was analyzed with Flutter 3.50.4), Android SDK 37 or newer and the FlutterFire CLI. In a separate working directory, create an Android project with `flutter create --platforms=android classroom_monitor`.

1. In the generated project, replace `lib/main.dart` with [app new](../app%20new). Merge the dependencies from [pubyaml anit](../pubyaml%20anit) into the generated `pubspec.yaml`, keeping its other sections. For the earlier dashboard use [App](../App) with [pubyamal old](../pubyamal%20old).
2. Run `flutter pub get` and `flutterfire configure --project=PROJECT_ID --platforms=android`. Confirm that `lib/firebase_options.dart` points to the correct RTDB instance. Keep generated configuration private.
3. Use `compileSdk` 37 or higher. Enable core library desugaring in `android/app/build.gradle.kts` by adding `isCoreLibraryDesugaringEnabled = true` inside `android.compileOptions` and `coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")` inside `dependencies`. Follow the [notification plugin setup](https://pub.dev/packages/flutter_local_notifications) for the chosen toolchain.
4. Include `android.permission.INTERNET` and `android.permission.VIBRATE` in the Android manifest. Run `flutter run`, allow notifications and sign in with a provisioned staff email. If using a previous installation, clear its app data first to remove cached legacy records.

## 4. Flash the ESP32

1. Install the Espressif ESP32 board support, MFRC522 and the Mobizt **Firebase Arduino Client Library for ESP8266 and ESP32** (`Firebase_ESP_Client.h`). Use the [wiring guide](HARDWARE.md) and select the correct board and port.
2. In a separate sketch directory, copy [hardware](../hardware) to `hardware/hardware.ino`. The alternative [ESP32 Code](../ESP32%20Code) writes on every loop. Prefer the rate-limited sketch.
3. Copy [secrets.example.h](../secrets.example.h) beside the sketch as `secrets.h`. Fill in the Wi-Fi settings, Firebase Web API key, exact RTDB URL and that board's Auth email and password. Never use staff credentials, service account keys or a database secret.
4. Upload and open Serial Monitor at 115200 baud. Check the RTDB fields in [the data model](DATABASE.md). If no data appears, check sign-in, the board claims, API restrictions, network connection and rules deployment.

## 5. Verify the deployment

Check that an unassigned account cannot see the dashboard. A Teacher can edit periods, an HOD can also maintain faculty, and a SuperAdmin can adjust notification thresholds. Verify an RFID tap mutes alerts and the button resumes them. Check the Firebase console for rejected writes and unexpected activity. Keep all production data out of tests.

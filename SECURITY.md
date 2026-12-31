# Security Policy

## Reporting a Vulnerability

If you find a security issue in this repository, please **do not open a public issue**.
Instead, report it privately:

- Use GitHub's **Security → Report a vulnerability** (Private Vulnerability Reporting) on this repository, or
- Contact the maintainer **Soju-06** through GitHub.

Please include steps to reproduce, the affected file/component, and any suggested fix.
You can expect an initial acknowledgement within a few days.

---

## ⚠️ Important notice about credentials

The source files in this repository are the original mini-project submissions.
The live credentials that were embedded in the two ESP32 sketches
(`ESP32 Code`, `hardware`) have been **replaced with placeholders** in the
current revision, so the latest tree contains no working secrets:

```cpp
#define WIFI_SSID "YOUR_WIFI_SSID"
#define WIFI_PASSWORD "YOUR_WIFI_PASSWORD"
#define API_KEY "YOUR_FIREBASE_WEB_API_KEY"
#define DATABASE_URL "https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com/"
#define PROJECT_ID "YOUR_PROJECT_ID"
// ...
config.signer.tokens.legacy_token = "YOUR_RTDB_LEGACY_TOKEN";
```

> **Note:** earlier commits in the git history still contain the original
> development values. They pose no problem for grading or demo use — just
> rotate them if you ever reuse that Firebase project or Wi-Fi network for a
> real deployment.

| Location | What to know | Recommended action |
| --- | --- | --- |
| `ESP32 Code`, `hardware` (current files) | Placeholders only — fill in your own values locally or load them from an untracked `secrets.h` | Never commit real credentials. |
| Earlier commits in git history | Still contain the original Wi-Fi SSID/password, Firebase Web API key, Realtime Database URL/project ID and a **legacy database token** | Rotate the legacy token (Firebase Console → Realtime Database → Data/Rules access), change the Wi-Fi password, and restrict or rotate the API key in Google Cloud Console. |
| `App`, `app new` | No Firebase keys are embedded (they import a generated `firebase_options.dart` that is not in this repo), but the login logic stores/compares plaintext passwords in Firestore and keeps hard-coded demo fallbacks | Do not reuse the demo logins. New deployments should use Firebase Authentication and locked-down database rules. |
| Firebase Realtime Database | The `classroom_status` node is reachable from the public internet (the mobile app reads it without authentication) | Configure rules so only the firmware (via a service account / authenticated device) can write, and reads are scoped to authenticated users. |
| Firebase Cloud Firestore | Collections such as `users`, `system_settings`, `management_alerts` are accessed directly from the client | Restrict with Firestore Security Rules; never store plaintext passwords in a publicly readable collection. |

### Hardening checklist for your own deployment

1. **Rotate everything** that appeared in earlier commits of the sketches (legacy token, Wi-Fi password, API key restrictions in Google Cloud Console).
2. **Do not reuse the Firebase project** for a real classroom deployment without security rules.
3. **Use environment/secrets headers** (e.g. `secrets.h` kept out of version control) for Wi-Fi and Firebase credentials in new firmware.
4. **Use Firebase Authentication** (email/password or Google) with custom claims / role documents instead of password fields in Firestore.
5. **Enable App Check** for Firebase to protect backend resources.
6. Add the following rules as a starting point for a private deployment:

**Realtime Database rules (example — private room):**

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

**Cloud Firestore rules (example — signed-in users only):**

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

> The examples above are illustrative starting points and should be tailored to your
> authentication model before production use.

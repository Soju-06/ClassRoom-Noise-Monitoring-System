# Security Policy

## Reporting a Vulnerability

If you find a security issue in this repository, please **do not open a public issue**.
Instead, report it privately:

- Use GitHub's **Security → Report a vulnerability** (Private Vulnerability Reporting) on this repository, or
- Contact the maintainer **Soju-06** through GitHub.

Please include steps to reproduce, the affected file/component, and any suggested fix.
You can expect an initial acknowledgement within a few days.

---

## ⚠️ Important notice about credentials in the current source files

The four firmware/application source files in this repository are the original
mini-project submissions and are **kept unmodified for academic record**. They
embed values that should be treated as compromised:

| Location | What is embedded | Recommended action |
| --- | --- | --- |
| `ESP32 Code`, `hardware` | Wi-Fi SSID/password, Firebase Web API key, Realtime Database URL, and a **legacy database token** | Rotate the database legacy token (Firebase Console → Realtime Database → Rules / Users) and the Wi-Fi password. Remove the token from any future firmware. |
| `App`, `app new` | Firebase project configuration and login logic that stores/compares plaintext passwords in Firestore | Do not reuse these credentials. New deployments should use Firebase Authentication and locked-down database rules. |
| Firebase Realtime Database | The `classroom_status` node is reachable from the public internet (the mobile app reads it without authentication) | Configure rules so only the firmware (via a service account / authenticated device) can write, and reads are scoped to authenticated users. |
| Firebase Cloud Firestore | Collections such as `users`, `system_settings`, `management_alerts` are accessed directly from the client | Restrict with Firestore Security Rules; never store plaintext passwords in a publicly readable collection. |

### Hardening checklist for your own deployment

1. **Rotate everything** that appears in the sketches (legacy token, Wi-Fi password, API key restrictions in Google Cloud Console).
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

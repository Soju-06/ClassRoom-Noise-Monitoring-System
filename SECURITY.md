# Security Policy

## Reporting a Vulnerability

If you find a security issue in this repository, please **do not open a public issue**.
Instead, report it privately:

- Use GitHub's **Security → Report a vulnerability** (Private Vulnerability Reporting) on this repository, or
- Contact the maintainer **Soju-06** through GitHub.

Please include steps to reproduce, the affected file/component, and any suggested fix.
You can expect an initial acknowledgement within a few days.

---

## Response to the previous public exposure

Assume that the former Realtime Database (RTDB) secret and Wi-Fi password were copied. Removing a commit cannot invalidate copies in forks, caches, old clones or flashed boards.

1. In the [Firebase console](https://console.firebase.google.com/), select the affected project. Open **Project settings → Service accounts → Database secrets** and revoke the exposed legacy secret. Check every database instance. Retire old firmware that uses this credential.
2. Change the password on the affected Wi-Fi network and anywhere else it was reused. Reprovision each board. A network name, project ID and database URL are identifiers.
3. Check [Google Cloud API credentials](https://console.cloud.google.com/apis/credentials), quotas, billing and available access logs. Restrict the Firebase API key to required APIs. Replace it if it was abused or authorized other sensitive services. Check [Firebase API key guidance](https://firebase.google.com/docs/projects/api-keys).
4. Restrict both databases immediately. For an unused project, deny all client access. For a deployment, review [the migration steps](docs/SETUP.md) before applying the new rules. Check for unexpected users, changed settings and unfamiliar writes.
5. If real accounts used the legacy system, arrange password resets and invalidate sessions. Remove the plaintext fields and old account documents after migration. Check exports, backups and devices for retained copies. Clear old app data before signing in on shared devices.
6. Have collaborators re-clone after history cleanup. Do not merge old branches back. Review existing forks and cached diffs using [GitHub's sensitive data removal guidance](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository). Enable secret scanning and push protection where available.

## Keeping credentials private

- Never commit `secrets.h`, admin keys, account lists, filled login screenshots, compiled firmware or real configuration. The ignore rules cannot protect files already tracked.
- Use a unique, revocable Firebase Authentication account for each board. Only grant it the Device role for its room. Anyone with physical access may be able to extract firmware credentials.
- The app has no shared login. Accounts without approved staff claims are denied access. Create accounts in Firebase Authentication and assign roles from a trusted admin machine.
- Run the [emulator tests](docs/SETUP.md) before deploying rules. Only a deployment applies these rules to Firebase. The repository cannot confirm rotation, live database permissions or past access.

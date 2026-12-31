# Contributing to ClassRoom Noise Monitoring System

Thanks for your interest in improving the project! 🎉

## Ground rules

- This repository preserves the original mini-project submission files:
  `App`, `app new`, `ESP32 Code`, `hardware`, `pubyamal old`, `pubyaml anit`.
  **Please do not edit those files** — they are the graded/canonical versions.
  Their embedded sketch credentials were replaced with `YOUR_...` placeholders;
  keep it that way and never commit real secrets (use an untracked `secrets.h`
  or similar in your own copy).
- New ideas, bug fixes and improvements should be added as **new files or folders**
  (for example `firmware/`, `mobile_app/`, `docs/`), or proposed via an issue first.
- Be respectful and constructive. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## How to contribute

1. **Open an issue** describing the bug or feature. Include screenshots, logs or
   the board/phone model where relevant.
2. **Fork** the repository and create a branch:
   ```bash
   git checkout -b feat/your-feature
   ```
3. Make your changes, keeping commits small and focused.
4. If you add code, document how to build and run it.
5. Open a **Pull Request** describing what changed and why, and reference the
   related issue.

## Reporting bug reports / feature requests

Helpful details:

- **App:** Flutter version (`flutter --version`), Android version, role used.
- **Firmware:** ESP32 board variant, wiring, Arduino IDE / PlatformIO version,
  serial log output.
- **Cloud:** what you expected vs. what appeared in the app.

## Style

- Dart: `flutter analyze` clean, follow `flutter_lints`.
- C++: readable Arduino style, named constants for pins.
- Docs: Markdown, screenshots in `images/`.
- Never commit secrets (Wi-Fi passwords, legacy database tokens, keystores).

## Security

Do **not** open public issues for security problems — follow [SECURITY.md](SECURITY.md).

By contributing, you agree that your contributions are licensed under the
[MIT License](LICENSE).

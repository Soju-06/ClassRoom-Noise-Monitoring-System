# Contributing to ClassRoom Noise Monitoring System

Thanks for your interest in improving the project! 🎉

## Ground rules

- Keep the original submission filenames so the build instructions work.
- Never commit local configuration or real accounts. Use `secrets.example.h` as a template and keep `secrets.h` private.
- Test changes to authentication and rules using the local emulators described in [docs/SETUP.md](docs/SETUP.md).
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

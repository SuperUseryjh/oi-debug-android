# OI Debug Mobile

An unofficial React Native / Expo Android client for OI Debug. Its business screens are native, and an embedded WebView is used only for the official sign-in flow. It communicates with the site's HTTPS endpoints and reads server-rendered HTML where the site provides account data and model choices that way.

## Features

- Sign-in through the site's official central authentication page in an Android WebView, including the site's own human-operated verification. After the callback completes, the app checks the actual site session; the app does not collect the password. The user must accept the site's terms and region condition.
- Native text chat with model selection and streamed responses.
- Native debug-task submission and progress/result display.
- Model-status display.
- Account name and subscription expiry matched from `/account`, usage from `/api/chat/quota`, and confirmed sign-out.

These are initial implementations based on the publicly available frontend and the provided login trace. They are not an official API contract and may break when the site changes. The app does **not** yet implement every website feature: registration, passkeys, chat history, uploads/images, subscription purchases or redemption, API-key management, and record history are not implemented. Account extraction, sign-out, chat streams, captcha, cookies, and authenticated workflows still require testing with a real account and Android device. Sign-out also requests logout from the shared authentication system and may affect other services.

## Requirements

- Bun
- Android Studio and Android SDK for a local build, with a connected Android device or emulator
- JDK compatible with the Expo/React Native toolchain

```sh
bun install
bun run typecheck
bun test
bun run export:android
bunx expo run:android
```

`bun run export:android` checks that Metro can bundle the Android JavaScript; it does **not** create an APK. `bunx expo run:android` builds and installs a development app and starts Metro. For a local development APK without installing it, run `bunx expo prebuild --platform android`, then run `gradlew.bat assembleDebug` from `android` on Windows (or `./gradlew assembleDebug` on macOS/Linux). A debug build expects the Metro development server.

On memory-constrained machines, limit build parallelism, for example `gradlew.bat assembleDebug --max-workers=1 -PreactNativeArchitectures=arm64-v8a` and set `CMAKE_BUILD_PARALLEL_LEVEL=1`. The debug APK is normally written under `android/app/build/outputs/apk/debug/`.

## Shared-code web preview

To run the same application UI and API client in a browser without building Android:

```powershell
cd preview
bun install
bun run dev
```

Open the printed loopback address. The local development proxy connects to the real site, so actions can use your account quota. Existing preview sessions can still be used, but Android WebView sign-in is not available or transferable to the web preview. See [preview/README.md](preview/README.md). Android-specific behavior and full authenticated flows still require device testing.

## Privacy and limitations

No account or password is embedded in the project; the app sends credentials directly to the authentication service over HTTPS. Network cookies are managed by the native networking stack. No account password is intentionally persisted by the app. The site can change its login, CAPTCHA, authentication and streaming protocols without notice. Do not include HAR files, logs, passwords, tokens or cookies in a Git commit; `.gitignore` excludes common log formats, but review files before sharing them.

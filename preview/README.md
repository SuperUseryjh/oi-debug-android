# Shared-code web preview

This runs the same `../App.tsx` and `../src/api.ts` used by Android with React Native Web. It calls the real OI Debug service; submitting chat or debug requests may consume your account quota.

```powershell
cd preview
bun install
bun run dev
```

Open the printed loopback URL (normally http://127.0.0.1:5173). Existing preview sessions can still be used, but new official sign-ins use Android WebView and are not available in the browser preview. Signing into the official site in another browser tab does not transfer its cookies to this preview. The Vite server proxies only the main and authentication domains and keeps their cookies in separate local paths. It binds to localhost and is intended for local development only; do not expose it or share it with untrusted users.

`bun run build` checks the web bundle, but the exported static files alone cannot access the live APIs: the local development proxy is required. Some Android-specific behavior may differ on the web. The preview has not been verified end-to-end with a real login.

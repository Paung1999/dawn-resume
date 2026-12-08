# dawn mobile

The dawn mobile app for iOS and Android, built with React Native and Expo (SDK 58). It talks to the same API as the web app.

Phase 0 is the foundation: sign in, create an account, a dashboard greeting, and sign out. [SPEC.md](../SPEC.md) section 7.3 describes the full mobile scope.

## Run it

Start the API first (see the [root README](../README.md)). Then, in a second terminal:

```powershell
cd mobile
npm install
copy .env.example .env
npx expo start
```

- **On your phone:** install Expo Go, then scan the QR code. In `.env`, set `EXPO_PUBLIC_API_URL` to your computer's LAN address (for example `http://192.168.1.20:4000`). On the phone, `localhost` means the phone itself.
- **Android emulator:** press `a`. The emulator reaches your computer at `http://10.0.2.2:4000`.
- **In a browser:** press `w`, or run `npm run web`. This is only for quick previews. Browsers have no secure storage, so the session is kept in memory and a page reload signs you out.

iOS builds run in the cloud with EAS, so you don't need a Mac.

## Check it

```powershell
npm run typecheck
npm test
```

`scripts/check.ps1` at the project root runs these with the API and web checks.

## How it fits together

| Part | Where |
| --- | --- |
| Screens (Expo Router, file-based) | `src/app/`: `sign-in.tsx`, and `(app)/` for signed-in screens |
| API client | `src/lib/api-client.ts` (no React Native imports, unit-tested) and `src/lib/api.ts` (wires it to the device) |
| Session | `src/lib/auth.tsx` |
| Theme | `src/theme/`: colors copied from the web tokens in `web/src/styles.css`, and Inter |
| API types | `src/lib/types.ts`, mirroring `web/src/lib/types.ts` |
| Icons and splash | `assets/`, rendered from the D mark by `npm run render:icons` |

### Sign-in and tokens

The app sends `x-auth-transport: token` on every request, so the API returns the refresh token in the response body instead of setting a cookie. The refresh token is kept in the iOS Keychain or Android Keystore (`expo-secure-store`), and the access token stays in memory. When the access token expires, the client refreshes once and retries the request. Requests that expire at the same time share one refresh, because each refresh token works only once. The `x-device-name` header labels the session with the phone's name.

### Styling

Styles use React Native's `StyleSheet` and the theme in `src/theme`. The theme follows the phone's light or dark setting. NativeWind was planned, but its stable release (v4) is only documented for Expo SDK 57, and the release that supports SDK 58 is still a release candidate. It can be added once that is stable.

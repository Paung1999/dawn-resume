# dawn mobile

The dawn mobile app for iOS and Android, built with React Native and Expo (SDK 58). It talks to the same API as the web app.

What it does today:

- **Home:** greeting, check stats, applications by stage, follow-ups due, and recent checks.
- **Resumes:** every resume built in dawn or uploaded. Preview a built one exactly as it prints, share its PDF, edit its heading, summary, experience, education, and skills, set the profile photo, and save versions.
- **Applications:** save jobs, filter by stage, and track each one: stage, applied and follow-up dates, notes, the resume you sent, and a timeline.
- **ATS check:** upload a resume from the phone or pick a saved one, choose or paste a job, then read the match report. It updates on its own while the check runs.
- **Resume Checker:** a health check of an uploaded resume, with the same report sections as web.
- **Settings:** theme (System, Light, Dark), name, career preferences, password, sign out, and account deletion.

Without a connection, the app opens with the last data each screen loaded. Links such as `dawn://resumes/<id>`, `dawn://ats/<id>`, and `dawn://jobs/<id>` open that screen.

Creating a resume, templates and design, the other resume sections, tailoring, and cover letters are still web only. [SPEC.md](../SPEC.md) section 7.3 describes the full mobile scope.

## Run it

Start the API first (see the [root README](../README.md)). Then, in a second terminal:

```powershell
cd mobile
npm install
copy .env.example .env
npx expo start
```

- **Android emulator, or an Android phone on a USB cable:** keep `EXPO_PUBLIC_API_URL=http://localhost:4000`. In another terminal, run the commands below so that the phone reaches the API (and the web app, which draws resume previews) on your computer, then press `a` in the Expo terminal. Run them again whenever the phone or emulator restarts.

  ```powershell
  adb reverse tcp:4000 tcp:4000
  adb reverse tcp:5173 tcp:5173
  ```

  The emulator's usual address for your computer, `10.0.2.2`, doesn't work in Expo Go on Android 17: Android blocks apps from the local network until they are given permission, and requests just hang.
- **A phone over Wi-Fi:** install Expo Go, then scan the QR code. Set `HOST=0.0.0.0` in `api/.env` so the API accepts connections from other devices, and set `EXPO_PUBLIC_API_URL` to your computer's LAN address (for example `http://192.168.1.20:4000`). On Android 17, also allow Expo Go to reach the local network in the phone's app permissions.
- Restart Expo with `npx expo start --clear` after changing `.env`.
- **In a browser:** press `w`, or run `npm run web`. This is only for quick previews. Browsers have no secure storage, so the session is kept in memory and a page reload signs you out. There is no date picker in the browser, so dates are typed as `2026-12-31`.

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
| Screens (Expo Router, file-based) | `src/app/`: `sign-in.tsx`; `(app)/(tabs)/` for the five tabs; `(app)/resumes`, `(app)/uploads`, `(app)/jobs`, `(app)/ats`, and `(app)/resume-check` for screens that open over them |
| API client | `src/lib/api-client.ts` (no React Native imports, unit-tested), `src/lib/api.ts` (wires it to the device), and `src/lib/dawn-api.ts` (the endpoints) |
| Rules shared with web | `src/lib/applications.ts` (stages, follow-ups) and `src/lib/scoring.ts` (report reading), ported from web and unit-tested |
| UI pieces | `src/components/`: cards, badges, score bars, select sheets, date fields, and the resume picker |
| Resume editing | `src/lib/resume-edit.ts` (rules ported from web, unit-tested) and `src/components/resume-editors/` |
| Offline data | `src/lib/saved-data.ts` and `src/lib/network-status.ts` |
| Session | `src/lib/auth.tsx` |
| Theme | `src/theme/`: colors copied from the web tokens in `web/src/styles.css`, Inter, and the saved System, Light, or Dark choice |
| API types | `src/lib/types.ts`, mirroring `web/src/lib/types.ts` |
| Icons and splash | `assets/`, rendered from the D mark by `npm run render:icons` |

### Sign-in and tokens

The app sends `x-auth-transport: token` on every request, so the API returns the refresh token in the response body instead of setting a cookie. The refresh token is kept in the iOS Keychain or Android Keystore (`expo-secure-store`), and the access token stays in memory. When the access token expires, the client refreshes once and retries the request. Requests that expire at the same time share one refresh, because each refresh token works only once. The `x-device-name` header labels the session with the phone's name.

### Resume preview and editing

The preview opens the web app's own print page (`/print/resume/<id>`) in a web view, with a key from the API that works for two minutes. All templates therefore look exactly like the PDF. In development the web app must be running too, and an emulator or USB phone also needs `adb reverse` for its port (5173).

Each section is saved on its own, with the time the resume was last changed. If it was changed somewhere else meanwhile, the app asks whether to keep the phone's version of that section or load the latest.

### Saved data

The last data each screen loaded is kept for seven days in the app's private cache folder, which phones leave out of backups. Photos and preview keys are not kept. Signing out, or a session that has ended, deletes it along with exported PDFs.

### Styling

Styles use React Native's `StyleSheet` and the theme in `src/theme`. The theme follows the phone's light or dark setting. NativeWind was planned, but its stable release (v4) is only documented for Expo SDK 57, and the release that supports SDK 58 is still a release candidate. It can be added once that is stable.

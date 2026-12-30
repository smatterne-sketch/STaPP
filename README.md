# STaPP 🛴🛹

Speed app for the family: measures speed via GPS (also with the phone in a pocket),
shows the **STaPPER van de dag** and has a small photo/video feed.

- **App:** Expo / React Native (Android). Distributed as an APK, so no Play Store needed.
- **Backend:** Supabase (free tier): auth, Postgres, storage, realtime. No homeserver involved.

## Set up once

> 🇧🇪 Step-by-step in Dutch for the parent: **[STAPPENPLAN.md](STAPPENPLAN.md)**.
> The script `scripts/build-apk.ps1` does steps 2 automatically on Windows;
> `scripts/update.ps1` pushes over-the-air updates (EAS Update, channel `preview`).

### 1. Supabase
1. Create a free project at https://supabase.com (region: EU / Frankfurt).
2. SQL Editor → paste and run `supabase/schema.sql`.
3. Authentication → Sign In / Providers → **turn off "Allow new users to sign up"**
   (so only the family can get in).
4. Authentication → Users → **Add user** for each kid:
   - Email: `<name>@stapp.family` (e.g. `noah@stapp.family`). No mail is sent.
   - Password: choose one, tick **Auto Confirm User**.
   - The kid logs in with just `noah` + password.
5. Optional: change avatar emoji in Table Editor → `profiles.avatar` (🛴 🛹 🚀 🦄 …).
6. Project Settings → API: copy the URL and publishable key into `.env`
   (see `.env.example`).

### 2. Build the APK (from the laptop, Node 22+)
```bash
bun install
bunx eas-cli login              # free Expo account
bunx eas-cli init               # links the project
bunx eas-cli env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://xxx.supabase.co --environment preview --visibility plaintext
bunx eas-cli env:create --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value sb_publishable_xxx --environment preview --visibility plaintext
bunx eas-cli build -p android --profile preview
```
EAS gives a download link/QR for the `.apk`. Open it on each phone → allow
"install unknown apps" → install.

### 3. On each phone (important!)
- Location: **"While using the app"** is enough. Start the ride with the app open; the
  foreground service (notification) keeps tracking in the pocket.
- Settings → Apps → STaPP → Battery → **Unrestricted** (Samsung/Xiaomi/Oppo
  otherwise kill GPS in the background).
- Notifications allowed (the "STaPP meet je snelheid" notification keeps tracking alive).

## How speed is measured
See `src/lib/speed.ts`:
- Fixes with accuracy worse than 20 m are ignored.
- Top speed = best **median of 3 consecutive samples** (a single GPS spike doesn't count).
- Above 60 km/h = GPS glitch (ignored); sustained above 40 km/h = ride flagged 🚗
  and not counted on the leaderboard.
- Average = distance / time in motion (standing still doesn't lower it), only counts
  for rides ≥ 500 m.
- Rides are saved offline first and uploaded when there's internet.

## Development
```bash
bunx expo start           # needs a development build (background location is not in Expo Go)
bunx eas-cli build -p android --profile development
npx tsc --noEmit
```

## Ideas / later
- Week and all-time records, badges ("eerste keer 20 km/u!")
- Separate leaderboard per sport (step vs skate)
- Friends join → invite code + parental consent

# STaPP installeren: stappenplan voor papa 🛴

Je hebt alleen je laptop nodig. Alles is gratis.

---

## Stap 1: GitHub (2 min) ✅ eenmalig

1. Ga naar **github.com/new**
   - Repository name: `stapp`
   - **Private** aanvinken
   - Verder **niets** aanvinken (geen README) → **Create repository**
2. In de nieuwe repo: **Settings → Deploy keys → Add deploy key**
   - Title: `homeserver`
   - Key: de sleutel die Craft Agent je in de chat stuurde
   - ✅ **Allow write access** → **Add key**
3. Laat aan Craft Agent weten dat dit klaar is. Je krijgt dan een PR-link →
   open → **Merge pull request**.

---

## Stap 2: Supabase, de "database in de cloud" (10 min) ✅ eenmalig

1. Ga naar **supabase.com** → *Start your project* → log in met GitHub.
2. **New project**
   - Name: `stapp`
   - Database password: verzin er een en bewaar het in je wachtwoordmanager
   - Region: **Central EU (Frankfurt)** → *Create*
   - Even wachten (± 2 min).
3. Links **SQL Editor** → **New query** → plak de volledige inhoud van
   `supabase/schema.sql` → **Run**. Je zou "Success" moeten zien.
4. Links **Authentication → Sign In / Providers** → zet
   **Allow new users to sign up** **UIT** → Save.
   (Zo kunnen alleen jouw kinderen erin.)
5. **Authentication → Users → Add user → Create new user**, 4x:
   - Email: `naam@stapp.family`, bv. `noah@stapp.family`
   - Password: kies er een
   - ✅ **Auto Confirm User**
   - Het kind logt later in met gewoon `noah` + dat wachtwoord.
6. Links **Project Settings → API**: laat dit tabblad open staan. Je hebt
   straks de **Project URL** en de **Publishable key** nodig.

---

## Stap 3: de app bouwen op je laptop (5 min werk + 15 min wachten) ✅ eenmalig

1. Heb je **Node.js 22** of nieuwer? Typ in PowerShell `node -v`.
   Lager dan v22? Installeer "LTS" via **nodejs.org**.
2. Maak een gratis account op **expo.dev** (als je er nog geen hebt).
3. Open PowerShell en typ:
   ```powershell
   cd C:\Dev
   git clone https://github.com/smatterne-sketch/stapp.git
   cd stapp
   powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1
   ```
4. Het script vraagt achter elkaar:
   - je **Expo login**;
   - of het een project mag aanmaken → **Y** (Enter);
   - de **Supabase Project URL** en **Publishable key** (plakken uit stap 2.6).
5. Daarna bouwt Expo de app in de cloud. Na ± 15 min krijg je een
   **expo.dev-link** en een QR-code.

---

## Stap 4: delen via WhatsApp 📲

1. Stuur de **expo.dev-link** in de familiegroep.
2. Op elke gsm:
   - link openen → **Install** → APK downloadt;
   - Android vraagt *"Onbekende apps installeren"* → **toestaan voor Chrome**;
   - Play Protect-waarschuwing → **Meer details → Toch installeren**.
3. App openen en inloggen. Bij de eerste rit:
   - Locatie → **"Tijdens gebruik van de app"** is genoeg. Druk op START terwijl de app
     open is, daarna mag de gsm in je zak;
   - Meldingen → **toestaan**.
4. **Belangrijk:** Instellingen → Apps → STaPP → Batterij → **Onbeperkt**.
   (Zeker bij Samsung of Xiaomi, anders stopt de GPS na een paar minuten.)

---

## Later: updates 🔄

Craft Agent past de code aan → jij typt op je laptop in de map `stapp`:
```powershell
powershell -ExecutionPolicy Bypass -File scripts\update.ps1 "nieuwe kleuren"
```
De kinderen krijgen de update **automatisch**: de app 1x openen, sluiten en
opnieuw openen. Niets herinstalleren.

Alleen als Craft Agent zegt *"dit heeft een nieuwe APK nodig"*, draai je opnieuw
`build-apk.ps1` en stuur je de nieuwe link.

---

## Problemen?
- **"Naam of wachtwoord klopt niet"** → controleer in Supabase of de gebruiker
  `naam@stapp.family` heet en *confirmed* is.
- **Snelheid blijft op 0** → even buiten gaan staan (GPS), en locatie
  toegestaan "tijdens gebruik van de app".
- **Meting stopt in de zak** → batterij op "Onbeperkt" (stap 4.4).

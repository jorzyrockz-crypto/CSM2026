# CSM2026

DepEd FY 2026 ARTA Client Satisfaction Measurement (CSM) Portal & Admin Consolidation Dashboard — a self-contained single-file web app (`index.html`) with a public ARTA-2242-3 survey form and a password-protected admin consolidation portal.

**Run it:** open `index.html` directly, or serve the folder (`python3 -m http.server`). Admin login: `admin` / `deped2026`.

---

## ☁️ Optional cloud sync (Firebase / Firestore)

Solves multi-device encoding: with cloud configured, every submit uploads to Firestore and every dashboard pulls the school's records on open — responses typed on phones or staff laptops all land in one place.

- **Data model:** `schools/<instance>/responses/<id>` (one path per school — instances never mix) plus `schools/<instance>` meta doc (branding + 24-service statuses, merged by union so two devices can't clobber each other).
- **Auth & segregation:** devices sign in **anonymously** — automatically at page open, no sign-in screen; the visible status line (`🔐 Signed in anonymously as …`) lives in Settings → ☁️ Cloud Sync next to the Test button. Enable Authentication → Sign-in method → Anonymous so rules can require `request.auth != null`; the per-school **access key** extends paths to `schools/<id>__<key>` so a School ID alone can no longer reach the data. Create keys in Settings → ☁️ Cloud Sync and distribute `?school=<code>&key=<key>` links — enabling a key migrates existing data on the next sync.
- **Offline-friendly:** failed uploads queue in `csm26::<instance>::cloudQueue` (capped at 200) and retry on the next sync/page load. Every failure records its **error message + attempt count**, and **🔍 View queue** (Settings → ☁️ Cloud Sync) audits the queue: each item shows what it is (control no · service · date), why it failed, and offers **Retry** / per-item **Drop** / **Drop all** (dropping never deletes your data — records stay on the device and re-queue on the next sync if still missing in the cloud).
- **Config sources (first wins):** `?cloud=<url-encoded config>` link → stored config in Settings → **baked-in default** (`DEFAULT_CLOUD_CONFIG`, project `csm2026-f45ee` — the Firebase web `apiKey` is public by design; Firestore rules are the security boundary). Disconnecting stores an opt-out marker so the baked default stays off until you reconnect.
- **Controls:** Save & Connect, Test, Sync Now (pull ⇄ push), Disconnect; badges show `Cloud ON` / `n queued` / `Local only`. Auto-sync runs when the admin dashboard opens and silently re-checks every 2 minutes while it stays open — newly pulled responses fire the sync toast and a persistent 🆕 bell alert.
- **Enable:** Firebase console → Firestore → copy web config → paste & Save → publish the security-rules snippet shown in the app. Cloud OFF (default) = exact original localStorage behavior.
- **Rules:** require `request.auth != null` (anonymous sign-in counts); per-school isolation comes from keyed paths. The canonical rules live in [`firestore.rules`](firestore.rules) (with the lockout-safe rollout order in its header) — deploy with `firebase deploy --only firestore:rules` (`firebase.json` + `.firebaserc` included, project `csm2026-f45ee`) or paste the file into Console → Firestore → Rules. Publish only **after** the app update reaches devices — confirmed by the Test button showing an anonymous UID. Firebase Auth (email/password) remains the upgrade path for per-person identities.

## 📲 PWA (installable & offline)

- **`manifest.webmanifest`** — installable on Android/iOS/Windows ("Add to Home Screen" / "Install app"), standalone display, theme color `#2563eb`.
- **Icons** — generated from the in-app crest: `icon-192/512.png` (any), `maskable-512.png` (safe-zone), `apple-touch-icon.png`.
- **Mobile pass (≤767px)** — clean phone layout: 16px inputs (no iOS zoom), compact 56px top bar, sticky scrollable tab bar, modals as bottom sheets with safe-area padding, a sticky Clear/Submit bar while filling the form, thumb-sized targets, momentum table scrolling, and `prefers-reduced-motion` support.
- **`sw.js`** — versioned app-shell cache (`csm-pwa-v1`) with network-first navigations, cache-first statics, offline fallback to the cached shell, cache-first Firebase SDK (gstatic) so cloud init works after first load, and `?vcheck=` always bypasses the cache so update detection stays accurate. Old caches are purged on activate.
- **Registration** — automatic ~1.2 s after load on secure contexts (GitHub Pages ✓, localhost ✓).
- **Offline behavior** — the shell loads from cache; all data lives in localStorage (and Firestore when cloud sync is on), so encoding and the dashboard keep working with no connection; queued responses upload when back online.

## ✨ Logo, What's New & notifications

- **Logo system** — school crest everywhere by default (public header, admin, login modal, What's New, print report, browser favicon); upload a custom logo in Settings → Branding (broken uploads fall back to the crest).
- **What's New** — versioned changelog that auto-opens once per release; reopen anytime via the ✨ button in the admin masthead.
- **Update notification** — the app periodically re-fetches its own `index.html` and toasts once when a newer version is published.
- **🔔 notification center** — bell in the admin masthead: **🆕 new responses since your last check** (persistent until you open the Overview — visiting the tab or clicking the alert marks it seen), queued uploads, never-synced, sign-in issues, deadline countdown (≤ 14 days), pending services — each item jumps to the right tab; dismiss with Clear all (session-scoped).

## Accounts & access control

- **Owner account** (bootstrapped as `admin` / `deped2026`): full access — all tabs, instance switching, data import/seeding, credentials, and account management (**Admin → Settings → 👥 Accounts & Access**).
- **School accounts** (created by the owner): after login they are **pinned to their assigned instance** — they only ever see *their own* public form and dashboard. Owner-only tools are hidden *and* guarded in code: school accounts **cannot import backups, cannot seed sample records, cannot switch instances**, and an active session ignores `?school=` URL pinning so they can never be bounced into another school's data. They can still export/clear **their own** data.
- **Provisioning links** (accounts are stored per browser, so send these to each device):
  `index.html?school=<code>&provision=<user>:<password>:<code>` — opens the site, creates the account on that device, and pops the login box with the username prefilled.
- Passwords are stored as a lightweight hash. This is client-side **access organization**, not server-grade authentication — anyone with full devtools access to their own machine controls their own browser's storage (which only ever contains *their own* instance's data). For hard multi-user guarantees you need a server backend.

## 🔗 Form-only share link (safe to send to respondents)

Because the admin credentials ship inside the page, shared links must never lead to the portal. Append **`?mode=form`** to any page URL (or use **Admin → Settings → 📋 Copy form link**, which also carries `?school=…` and `?key=…` when a cloud key exists). On a shared form, branding and services come from the public copy `publicForms/<schoolPath>` in Firestore (written on admin sync, readable by respondents); deploy `firestore.rules` so this read works:

```
https://<your-site>/index.html?school=<code>&mode=form                    ← local mode
https://<your-site>/index.html?school=<code>&key=<k>&mode=form  ← cloud-keyed school
```

On a `?mode=form` link the app boots **straight into the public survey**: the **Admin button is hidden**, `openLogin()` is a no-op, and `setView('admin')` is refused — there is no route to the login box or dashboard, even if the browser already has an admin session. Respondents fill the form; submissions save/upload exactly as usual.

## Multi-school deployment & data isolation

The portal stores everything in browser `localStorage`. That storage is scoped **per browser + per origin** (and one shared bucket per machine for `file://` pages), so by default two schools using the same browser would share one key space. The app therefore **namespaces every dataset under a school instance code**:

```
csm26::instance              ← which instance this browser is pinned to
csm26::<instance>::responses ← survey responses (isolated per school)
csm26::<instance>::services  ← 24 declared services + submit status
csm26::<instance>::entity    ← school name, address, logo, SPAC email
csm26::<instance>::prefs     ← theme / background settings
csm26::<instance>::admin     ← admin credentials (per school)
```

Schools on **different computers never share data** (localStorage never syncs), and on a **shared browser/PC** each school's data stays in its own namespace — nothing merges or overwrites.

### Ways to deploy for many schools

| Strategy | How | Isolation |
|---|---|---|
| **1. Instance codes (built-in)** | Same file for everyone; pin a school with `index.html?school=<code>` (e.g. `?school=114601`) or switch in **Admin → Settings → Data Isolation** | Key-level namespace on any browser |
| **2. One host per school** | Deploy the same `index.html` to a separate Vercel project/subdomain per school (e.g. `aklan-es.vercel.app`) | Full origin separation — strongest |
| **3. Backups** | Settings → Dataset → **Export/Import Backup (.json)** — import offers *Replace* or *Merge (dedupe by Control No.)*, applied only to the active instance | Moving data between devices without mixing |
| **4. Central collection** | localStorage never aggregates across machines: use **Tab 4 CSV exports** (one consolidated file per declared service) for your consolidated submission | Server-side by design |

Notes:

- A `?school=` link always pins that instance (safe for school-wide bookmarks); in-app switches clear the parameter so the stored choice wins. This app is **school-wide** by design — one deployment serves one school's encoding, consolidation, and submission.
- Legacy flat keys (`csm26_responses`, …) from earlier versions are migrated automatically into the active instance on first load.
- Fresh instances start **empty** — no demo records and no sample school info. Use **🌱 Load 32 Sample Records** (Settings → Dataset Management) when you want demo data, and **Clear All Responses** before real encoding.
- **🧹 Remove Demo Records** (Settings → Dataset Management, owner-only): strips *only* the built-in sample responses — regenerated and deep-matched field-by-field, locally and in Firestore (cloud docs are content-checked before deletion) — so records you encoded are never touched. Run it once on each device that still has the samples.
- Admin credentials are per-instance and per-browser (sessionStorage), so they are not included in JSON backups.

## 🧾 Official consolidation report view

Tab 2 (Consolidation) mirrors the online Consolidation Form **section-for-section** so encoding is a straight transcription: school info bar (School · School ID · Division · Region · Name · Position), **Total Transactions**, **Client Type** (incl. Did Not Specify), **Sex**, **Age Group** (official buckets), **Citizen's Charter Feedback** (CC1–3 with official wording), **Service Quality** (SQD0–8 with official domain titles and SD→D→Neutral→A→SA→N/A options), and an editable **Overall Analysis** draft generated per service. Set **Division** under Admin → Settings → 🏫 School / Entity Personalization. Use **📋 Copy report** / **📋 Copy analysis**, then **🚀 Mark Service as Submitted** — the Σ = N validation banner still guards every section.

## Test suites

Regression tests (jsdom) live outside the repo and cover the public form, admin engine, report parity, mobile pass, and instance isolation — 432 automated checks in total.

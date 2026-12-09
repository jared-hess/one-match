# one-match

This repository contains a React, Supabase, and Capacitor matching app MVP.

## What is implemented

- Google authentication with Supabase
- Supabase-backed profiles, swipes, matches, and messaging
- Role-gated normal-user and operator routes
- Policy and legal pages:
  - `/privacy`
  - `/terms`
  - `/child-safety`
  - `/delete-data`

## Google Play release

### Android message and match notifications

Add Firebase to the staging Google Cloud project and register the Android app as `com.onematch.datejared`. Save the Android client configuration as `android/app/google-services.json`. Enable the Firebase Cloud Messaging API and give a dedicated service account the Firebase Cloud Messaging API Admin role. Store its credential outside version control and set `FCM_SERVICE_ACCOUNT_PATH` in `.env.staging` to that file. `npm run deploy:staging` provisions the sender, its hosted secrets and the scheduled delivery job. Sync the resulting web build into Android and assemble the APK with the same client configuration present.

Members and operators can enable alerts in Messages or Settings. Verify delivery with two accounts by backgrounding the recipient, sending a message, and tapping the notification. Check a new match, sign-out, and switching accounts on the same installation. In the foreground, incoming messages, read receipts and new conversations update automatically. [Firebase Android setup](https://firebase.google.com/docs/cloud-messaging/android/get-started)

### Store listing

Use stable, public HTTPS URLs on the released site for the privacy policy, account deletion page and child safety standards. Verify that all three open when signed out. Configure the support mailbox shown on the policy pages, test delivery and replies, and designate a person to handle privacy and safety reports.

In Play Console, complete Data safety and the content rating questionnaire against the shipped build, select an adults-only audience, enable Restrict Minor Access and supply the child safety contact and published standards. Before launch, verify in-app reporting and member-initiated blocking for direct messages. Review the [user data](https://support.google.com/googleplay/android-developer/answer/10144311), [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111), [user-generated content](https://support.google.com/googleplay/android-developer/answer/9876937) and [child safety](https://support.google.com/googleplay/android-developer/answer/14747720) policies.

Deletion requests require fulfillment. Verify ownership, locate the account by its authentication user ID, remove its files in the member-photos bucket through the Storage API, then delete the authentication user through the admin interface. Account-linked profile, matching, conversation, message, note and request records cascade on user deletion. Verify removal of files and records before confirming fulfillment. Changing the request status alone leaves the account and files in place. Handle safety evidence subject to any legally required preservation or reporting obligations.

## Stack

- Vite
- React
- TypeScript
- Tailwind CSS
- React Router
- Supabase
- Capacitor Android
- Vitest
- ESLint

## Scripts, from `package.json`

Use these exact commands:

- `npm run dev`
- `npm run build`
- `npm run deploy:staging`
- `npm run preview`
- `npm run lint`
- `npm run typecheck`
- `npm run test`
- `npm run cap:sync`
- `npm run android:open`
- `npm run android:run`
- `npm run android:setup:check`
- `npm run android:setup:install`
- `npm run android:build:debug`
- `npm run format`
- `npm run format:check`
- `npm run ci`
- `npm run prepare`
- `npm run precommit`

## Quality gates

Run the local gates before opening a pull request:

- `npm run format:check`
- `npm run typecheck`
- `npm run lint`
- `npm run test`
- `npm run build`
- `npm run ci`

The local pre-commit hook runs `npm run precommit`, which applies staged-file lint and format checks before a commit is created.

## Local setup

1. Install dependencies.

```bash
npm install
```

2. Copy environment template and fill values.

```bash
cp .env.example .env
```

3. Fill required values in `.env`:

```bash
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_ANON_KEY=<your anon key>
VITE_SITE_URL=http://localhost:5173
VITE_APP_SCHEME=<custom app scheme>
```

4. Start the app.

```bash
npm run dev
```

## Deploy web staging

Use Node.js 22 or later and run `npm ci`. Copy `.env.staging.example` to
`.env.staging` and fill in the values there or export them in your shell.

- **Supabase** requires a personal access token, organization ID, and database password.
  Use a unique project name in your organization and choose a region. For a dedicated
  staging project you already created, set its ref and use its existing database password.
- **Cloudflare Pages** requires an account ID and an API token with account-level
  Cloudflare Pages Edit permission. Choose a dedicated Direct Upload project name.
  The command creates it with `staging` as its production branch.
- **Google OAuth** requires a Web application client ID and secret. If the consent screen
  is in testing, add the operator and participant Google accounts as test users.
  In Google Cloud, register the exact authorized redirect URI printed by the deploy
  command, `https://<supabase-ref>.supabase.co/auth/v1/callback`.
- **Operator bootstrap** uses the optional `STAGING_OPERATOR_EMAIL` from your local config.
  Sign in with that Google account once, then rerun to grant the operator role.
  The deploy creates an operator profile if the account has no profile yet.

Run `npm run deploy:staging`. Use the printed Pages URL to test. Keep the same project
settings when rerunning and run one deployment at a time. The seed inserts missing
starter profiles and preserves edits to existing ones. Keep provider credentials in
the local env file. Vite receives the project's public URL and anonymous key.

### Verify the pilot

1. From a fresh deployment, sign in as the operator, rerun with
   `STAGING_OPERATOR_EMAIL` set, and open `/operator`. Edit a starter profile and
   upload a photo. Verify the edit survives another deploy.
2. In a separate browser profile, open `/swipe` while signed out and verify only Google sign-in appears.
   Complete sign-in and profile setup, then like a card. Verify the like appears in `/operator/inbound`.
   From the operator home, open Demo mode and swipe a card. Verify the inbox is unchanged.
3. Match back as the operator. Open both chat views and exchange messages in both
   directions. Verify both messages arrive without refreshing and persist after reload.
4. Open a conversation URL from a third account and confirm that it cannot read or
   send messages. Refresh a deep link directly to verify SPA routing.

## Supabase setup

Backend contract files are under `supabase/`.

### Apply migration and seed

1. Create or select a Supabase project.
2. Apply all SQL files under `supabase/migrations/` in order.
3. Apply `supabase/seed.sql`.
4. Confirm the expected public tables and RPCs in migration and seed files.

### OAuth redirects

Use these callback URLs in Supabase Auth provider config:

- `http://localhost:5173/auth/callback`
- `https://<production-domain>/auth/callback`
- `<custom-scheme>://auth/callback`

The callback route in this app is `src/router.tsx` path `/auth/callback`.

### Bootstrap privileged role

The normal onboarding path creates user rows with `role = 'user'`. A dedicated privileged account is promoted using SQL with placeholders only.

Use one of the following and replace `<PRIVILEGED_ROLE_VALUE>` with the value defined in migration/source-of-truth files:

```sql
update public.profiles
set role = '<PRIVILEGED_ROLE_VALUE>', updated_at = now()
where lower(email) = lower('<OPERATOR_EMAIL_HERE>');
```

or

```sql
update public.profiles
set role = '<PRIVILEGED_ROLE_VALUE>', updated_at = now()
where user_id = '<OPERATOR_AUTH_USER_ID_HERE>'::uuid;
```

Verify:

```sql
select user_id, email, role
from public.profiles
where role = '<PRIVILEGED_ROLE_VALUE>';
```

Use placeholders only. Do not commit private emails or real auth IDs.

### Storage setup

The migrations create the public `discovery-profile-photos` bucket with
operator-only uploads and add messages to the Realtime publication. Starter
profiles use the built-in card background until the operator uploads photos.

## Capacitor and Android identity

Values are defined in app and Android configuration files:

- `capacitor.config.ts`
- `android/app/src/main/res/values/strings.xml` (`custom_url_scheme`)
- `android/app/src/main/AndroidManifest.xml` (generated activity and app config)

To run Android checks from this repo:

1. Build web assets:

```bash
npm run build
```

2. Sync to Android:

```bash
npm run cap:sync
```

3. Open Android Studio:

```bash
npm run android:open
```

4. Run on emulator or connected device:

```bash
npm run android:run
```

Re-run `npm run cap:sync` after major route, manifest, icon, or web build changes.

### Test against web staging on Android

Run `npm run deploy:staging` to update the staging OAuth redirect allowlist and
produce a web bundle with the public staging Supabase settings. Run
`npm exec -- capacitor sync android` to copy that bundle into Android, then run
the debug configuration from Android Studio on the Pixel emulator. A Gradle
debug build writes `android/app/build/outputs/apk/debug/app-debug.apk`.

DateJared opens Google sign-in in the emulator browser. Keep the Google OAuth
redirect URI pointed at Supabase. Supabase then returns Android users to
`datejared://auth/callback`, where the app exchanges the authorization code.
On the emulator's first Chrome launch, finish Chrome setup before testing Google
sign-in. Use a separate Google account from the web operator.

## Linux/WSL Android debug APK build

Use this flow to build a local debug APK from Ubuntu/WSL.

- Supported local target is Ubuntu/WSL only.
- Windows Android Studio workflow is not the target of this local guide.
- Keep the repository under Linux home paths such as `/home/<user>/repos/...`, not under `/mnt/c`.
- Java 17 is required.
- The scripts prefer an existing valid `ANDROID_HOME`; otherwise they use `$HOME/Android/Sdk`.

1. Validate prerequisites without changing the host:

```bash
npm run android:setup:check
```

2. Install missing prerequisites in a single explicit step when needed:

```bash
npm run android:setup:install -- --accept-licenses
```

3. Build the debug APK:

```bash
npm run android:build:debug
```

The expected artifact is:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

This section covers only local debug APK generation on Ubuntu/WSL. Release signing, Play Store flow, AAB/release APKs, and emulator or device runtime QA are not part of this process.

GitHub Actions or another CI workflow is deferred. Future CI work can call the same scripts (`android:setup:check`, `android:setup:install`, `android:build:debug`) when workflow work is started.

## Web deploy and static hosting

1. Build the production bundle:

```bash
npm run build
```

2. Deploy `dist/` to your static host.
3. Add SPA fallback routing so all frontend routes resolve to `index.html`.
4. Configure production `VITE_SITE_URL` and production callback URL.

Local smoke check:

```bash
npm run preview
```

## Verification commands

Run these after setup work:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

Also verify README command/docs parity against `package.json` scripts and check docs for secret/path hygiene before release.

## Security and audit notes

- Policies are implemented in migration SQL and should be validated against live auth sessions.
- Anonymous, normal-user, and operator behavior should be tested with real JWTs in a staging environment.
- No service-role secrets or private email values are checked into code.

## Known limitations

- Node 18 is the practical runtime for this repo so Capacitor stays on the `6.2.1` line.
- Chromium-based browser QA is limited here because local Playwright expects Chrome at `/opt/google/chrome/chrome`.
- `npm audit --include=dev` remains constrained by environment and legacy package combinations; moving to a modernized toolchain would require broad dependency upgrades.
- Full app security and policy behavior still needs a live Supabase/JWT harness for end-to-end confirmation.
- Android verification still depends on local Android SDK/Studio, emulator/device state, and local OS signing/tooling constraints.

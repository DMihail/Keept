# Maestro E2E

Maestro runs as an external CLI. This repo does not install it through npm.

## Install the CLI

```bash
curl -Ls "https://get.maestro.mobile.dev" | bash
```

Open a new terminal so `maestro` is on your `PATH`.

## Start a device

Boot an iOS Simulator or an Android emulator, then install a debug build:

```bash
npm run ios
```

```bash
npm run android
```

The iOS bundle id and the Android application id are both `com.keept`.

## Hide the React Native log overlay

Start Metro with the E2E flag so `LogBox` does not cover controls. If Metro is already running, stop it and start again
with a clean cache:

```bash
E2E=true npm start -- --reset-cache
```

`MAESTRO=true` is accepted as the same flag.

## Run tests

`npm run test:e2e` runs the workspace. `app_coverage.yaml` walks the product: all three onboarding steps, then
Permissions or Dashboard. From the dashboard it checks focus stats, the week/month charts, app search and filters,
selecting apps, warning and block limits, strict mode, focus mode, tracked apps, appearance, language, data privacy, and
terms. Tracked apps opens from View all, which appears after more than four apps are selected. Grant buttons and the
notifications switch open system Settings, so the flow checks that they are visible and does not tap them. The
unknown-app limits screen is only reached from a notification link, and that link does not change the screen while Keept
is already open, so it is not part of this run. A debug build must already be installed. `clearState` reinstalls from
that binary.

```bash
npm run test:e2e
```

One flow:

```bash
maestro test .maestro/flows/app_coverage.yaml
maestro test .maestro/flows/smoke_test.yaml
maestro test .maestro/flows/onboarding_to_permissions.yaml
maestro test .maestro/android-smoke.yaml
```

Interactive authoring:

```bash
npm run test:e2e:studio
```

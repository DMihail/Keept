# Keept

Keept helps a person notice distracting apps, get a warning before a limit, and have the app blocked when the limit is
reached. It runs on Android and iPhone. The interface and in-app legal text are in English and Russian.

The product name, store IDs, and links use **Keept**. The repository folder is still named `FocusGuard`. That older name
also remains in the Android code package and the Xcode project so existing builds keep working.

## Contents

- [Product overview](#product-overview)
- [Getting started](#getting-started)
- [Identity and versions](#identity-and-versions)
- [Project layout](#project-layout)
- [Architecture](#architecture)
- [npm scripts](#npm-scripts)
- [Testing](#testing)
- [CI](#ci)
- [Device QA](#device-qa-post-upgrade--release)
- [Contributing notes](#contributing-notes)

## Product overview

A person chooses which apps to watch, sets a warning and a hard limit for each one, and can turn monitoring on or off.
The home screen shows a score for the day and the apps that are using up their limits. Statistics shows usage over time.
Android also has a home-screen widget with the time left until the next block.

There is no account and no cloud copy of usage, selected apps, or limits. Those stay on the phone.

|                    | Android                                | iPhone                                                                |
| ------------------ | -------------------------------------- | --------------------------------------------------------------------- |
| Choosing apps      | List of apps installed on the phone    | Apple Screen Time picker. Keept stores its own labels for picked apps |
| Warning            | Notification                           | Notification                                                          |
| Block              | Full-screen cover over the blocked app | Apple Screen Time shield                                              |
| After restart      | Monitoring can resume                  | Monitoring can resume                                                 |
| Home-screen widget | Time until the next block              | Not available                                                         |

On Android, the block screen can offer five more minutes. Strict mode turns that pause off.

### What stays on the phone

- Selected apps, limits, monitoring state, and usage history stay on the device.
- The app store is encrypted with a device-created key. Android keeps the key in the Android Keystore. iPhone keeps it
  in the Keychain. The key is not shipped in the app and is not uploaded.
- iPhone monitoring extensions keep a local copy in `group.com.keept.shared` so they can run when the main app is
  closed. That container stays on the device.
- Release builds may send crash reports to Firebase Crashlytics (stack trace, device model, OS version, app version).
  Those reports exclude usage history, selected apps, and limits. Debug builds do not send crash reports.
- Keept does not collect contacts, messages, photos, or browsing history, does not sell usage data, and does not use
  usage data for advertising.

The in-app Data Privacy and Terms & Privacy screens are the wording a user sees. Source: `source/screen/Legal/data/`.

### Access the app asks for

People can turn these off in system settings. A feature that needs one of them stops working without it.

| Access                                                       | Why                                                                         |
| ------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Android Usage Access                                         | Read how long selected apps have been in the foreground                     |
| Android “Display over other apps”                            | Show the block screen                                                       |
| Android notification                                         | Optional limit warnings                                                     |
| Android battery exemption and a visible ongoing notification | Keep monitoring running after the person leaves Keept or restarts           |
| Android installed-apps list                                  | Show apps that can be given a limit                                         |
| iPhone Screen Time                                           | Pick apps and apply limits. Self-control only, not a parent-control profile |
| iPhone notifications                                         | Optional limit warnings                                                     |

---

## Engineering guide

React Native **0.89.1** (New Architecture, Turbo Modules) and React **19.3.1**.

### Features and the code that implements them

| Capability       | Android                                     | iOS                                                               |
| ---------------- | ------------------------------------------- | ----------------------------------------------------------------- |
| Usage monitoring | Foreground service + `UsageStatsManager`    | DeviceActivity monitor extension                                  |
| Soft warnings    | Local notification                          | Local notification                                                |
| Hard block       | Full-screen overlay (`SYSTEM_ALERT_WINDOW`) | ManagedSettings shield                                            |
| App selection    | Installed-apps catalog                      | `FamilyActivityPicker` (Screen Time)                              |
| Per-app limits   | Warning + hard-block sliders, strict mode   | Same JS UI                                                        |
| Dashboard        | Focus score, distracting apps, monitoring   | Same JS UI                                                        |
| Statistics       | Usage history charts, focus trend, top apps | Same JS UI                                                        |
| Home widget      | Next-block countdown                        | —                                                                 |
| Boot / resume    | `BootCompletedReceiver`, service restore    | Scheduler + App Group state                                       |
| Daily schedule   | Poll loop while monitoring is on            | DeviceActivity from 00:00 through 23:59:59, repeating at midnight |

### Tech stack

| Layer          | Choices                                                                  |
| -------------- | ------------------------------------------------------------------------ |
| UI             | React 19, TypeScript 6, Reanimated 4, React Navigation 7 (static stack)  |
| State          | Zustand 5 + `react-native-mmkv` 4 (Nitro Modules)                        |
| i18n           | i18next 27, react-i18next, react-native-localize (en / ru)               |
| Crashlytics    | `@react-native-firebase` 27 (iOS Firebase via SPM + dynamic frameworks)  |
| Android native | Kotlin, FGS, overlay manager, Turbo Module, App Widget                   |
| iOS native     | Swift, Family Controls, DeviceActivity + Report extensions, UIScene      |
| Quality        | ESLint, Prettier, Husky, lint-staged, Jest, Maestro CLI (not an npm dep) |

**Requirements**

| Tool        | Version / notes                                                                |
| ----------- | ------------------------------------------------------------------------------ |
| Node        | `^22.22.1`, `^24.3.0`, or `>=26`                                               |
| JDK         | 17 (Android)                                                                   |
| Xcode       | 16+ with UIScene support (iOS)                                                 |
| CocoaPods   | Required for iOS                                                               |
| Min Android | API 24; target / compile SDK 37                                                |
| Min iOS     | 16.0 (app + pods; Podfile pins every pod `IPHONEOS_DEPLOYMENT_TARGET` to 16.0) |
| Reanimated  | 4.9 requires Worklets 0.15.x                                                   |

## Getting started

```sh
npm ci
npm start          # Metro, in a separate terminal
npm run android    # or: npm run ios
```

If Reanimated or Worklets reports a version mismatch after a dependency upgrade, restart Metro with a clean cache:

```sh
npx react-native start --reset-cache
```

### Android

1. Use a device or emulator with API 24+.
2. Copy the Firebase Crashlytics stub for local and CI builds:

   ```sh
   cp android/app/google-services.ci.json android/app/google-services.json
   ```

   Play Store builds need the real `google-services.json` from Firebase Console for `com.keept`.

3. Grant Usage Access, Display over other apps, and battery exemption in the app. Notifications are optional and improve
   limit warnings.
4. Keep `io.github.zhongwuzw:mmkv` on **2.4.1** in `android/app/build.gradle`. `react-native-mmkv` 4.3.2 ships the same
   native library. A newer app pin packages a second `libmmkv.so` and fails `:app:mergeDebugNativeLibs`.

**Release builds**

```sh
cp android/keystore.properties.example android/keystore.properties   # gitignored
# Edit passwords/alias; place the upload keystore in android/keystores/
npm run android:release:check   # requires keystore.properties + npm run check
cd android
./gradlew bundleRelease     # Play Store AAB
./gradlew assembleRelease   # APK
```

Release builds enable R8 minify and resource shrinking.

Regenerate launcher PNG mipmaps after changing shield artwork:

```sh
android/scripts/generate-launcher-icons.sh
```

| Permission                             | Role                         |
| -------------------------------------- | ---------------------------- |
| `PACKAGE_USAGE_STATS`                  | Detect foreground app        |
| `SYSTEM_ALERT_WINDOW`                  | Block overlay                |
| `POST_NOTIFICATIONS`                   | Limit warnings (API 33+)     |
| `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` | Reduce Doze kills            |
| `FOREGROUND_SERVICE` / `SPECIAL_USE`   | Monitoring service           |
| `RECEIVE_BOOT_COMPLETED`               | Restart monitor after reboot |

### iOS

Screen Time uses Family Controls in self-control / `.individual` auth mode. Launch uses the UIScene path.

| Phase           | File                      | Responsibility                                                                       |
| --------------- | ------------------------- | ------------------------------------------------------------------------------------ |
| Process launch  | `AppDelegate`             | Configure Firebase and register background tasks before launch finishes              |
| Scene connect   | `SceneDelegate`           | Start React Native module `"Keept"` once; refresh notification auth; start lifecycle |
| Foreground / TZ | `KeeptAppLifecycleBridge` | Re-arm midnight `BGAppRefreshTask`, day-change notify, emit `onPermissionsChanged`   |

`Info.plist` → `UIApplicationSceneManifest` points at `$(PRODUCT_MODULE_NAME).SceneDelegate`. Deep links are handled on
the scene (`RCTLinkingManager`).

```sh
cp ios/FocusGuard/GoogleService-Info.ci.plist ios/FocusGuard/GoogleService-Info.plist
cd ios && pod install && cd ..
npm run ios
```

Compile smoke without codesign:

```sh
cd ios && xcodebuild -workspace FocusGuard.xcworkspace -scheme FocusGuard \
  -sdk iphonesimulator -configuration Debug \
  -destination 'generic/platform=iOS Simulator' \
  build CODE_SIGNING_ALLOWED=NO
```

| Item                  | Value                              |
| --------------------- | ---------------------------------- |
| App Group             | `group.com.keept.shared`           |
| Flat snapshot key     | `ios-tracking-snapshot-v2`         |
| Family selection blob | `ios-family-activity-selection-v1` |
| Daily usage           | `ios-daily-usage-v1`               |
| BG refresh task       | `com.keept.local-day-change`       |

Family Controls entitlement needs a paid Apple Developer team on a physical device. The simulator works with a free
team. CI does not build iOS; run Xcode locally.

## Identity and versions

These marketing versions currently differ. Treat them as separate until a store release aligns them.

| Layer                         | Value                                                                    |
| ----------------------------- | ------------------------------------------------------------------------ |
| Product name                  | Keept                                                                    |
| npm / JS version              | `1.1.2` (`package.json`; in-app version on iOS)                          |
| Android store version         | `1.1.7` (`versionName` in `android/app/build.gradle`)                    |
| Android build number          | `22` (`versionCode`)                                                     |
| iOS marketing version         | `1.0.0` (`MARKETING_VERSION`)                                            |
| iOS build number              | `1` (`CURRENT_PROJECT_VERSION`)                                          |
| Store bundle / application ID | `com.keept`                                                              |
| Android namespace (Kotlin)    | `com.focusguard` (legacy)                                                |
| iOS App Group                 | `group.com.keept.shared`                                                 |
| Monitor extension             | `com.keept.monitor`                                                      |
| Report extension              | `com.keept.report`                                                       |
| Deep links                    | `keept://dashboard`, `keept://tracked-apps`, `keept://configure/:appKey` |
| Support                       | `dzezelomihail@gmail.com`                                                |

Play Store uses `versionCode`. App Store uses `CURRENT_PROJECT_VERSION`. Android reads the in-app version from native
build config. iOS reads `package.json` via `source/constants/appVersion.ios.ts`.

## Project layout

```
FocusGuard/                          # repo folder (product / store ID: Keept)
├── index.js                         # entry: crashlytics + keeptTurboModule event bootstrap
├── app.json                         # RN app name registered with AppRegistry
├── package.json                     # codegenConfig → KeeptTurboModuleSpec
├── babel.config.js / metro.config.js / tsconfig.json
├── jest.config.js / jest.setup.js
├── firebase.json                    # Crashlytics mapping
├── .maestro/                        # Maestro E2E flows (external CLI; see .maestro/README.md)
├── .cursor/rules/                   # native-events architecture
│
├── source/                          # TypeScript / React application (@/* alias)
│   ├── App.tsx
│   ├── assets/ / components/ / constants/ / context/
│   ├── crashlytics/ / domain/ / hooks/ / i18n/
│   ├── layout/ / list/ / navigation/ / runtime/
│   ├── screen/                      # Onboarding, EnablePermissions, Dashboard, …
│   ├── setup/ / specs/ / store/ / testing/ / theme/ / utils/
│
├── __tests__/                       # Jest (35 suites; mirrors source/)
│
├── android/app/src/main/java/
│   ├── com/focusguard/              # legacy Kotlin namespace
│   └── com/keept/turbomodule/       # KeeptTurboModule (codegen entry)
│
└── ios/
    ├── FocusGuard/                  # main app target (legacy name)
    ├── KeeptMonitor/                # DeviceActivityMonitor extension
    ├── KeeptReport/                 # DeviceActivity report extension
    └── Shared/                      # App Group stores, schedulers, event dispatchers
```

Platform-specific TypeScript resolves via Metro / `moduleSuffixes`: `.ios.ts`, `.android.ts`, `.native.ts`. Path alias:
`@/*` → `source/*`. Import the native bridge from `@/specs`.

## Architecture

### Design principles

```
Background / blocking / day rollover  →  native loop, AlarmManager, or FGS
React UI state                        →  Turbo Module event emitters
Caches                                →  event invalidation + short TTL safety net
JavaScript                            →  subscriptions only (no production timers)
```

Frozen native components: `.cursor/rules/native-events-architecture.mdc`.

### JavaScript ↔ native bridge

| Layer              | Name / path                                                  | Role                                      |
| ------------------ | ------------------------------------------------------------ | ----------------------------------------- |
| Native runtime     | `KeeptTurboModule`                                           | Turbo Module name on the bridge           |
| Codegen spec files | `NativeKeeptTurboModule*.ts`                                 | RN codegen schema (`Native*.ts` required) |
| App imports        | `@/specs` → `keeptTurboModuleApi` / `keeptTurboModuleClient` | Typed wrappers + event hub bootstrap      |

`KeeptTurboModule` exposes permissions, catalogs, monitor control, and flat snapshot writers: `syncTrackingConfig`,
`syncMonitoringState`, `syncSettingsConfig`.

App bootstrap (`index.js`):

1. Crashlytics bootstrap
2. `bootstrapKeeptTurboModuleEvents()` — registers native listeners via `createNativeEventHub`

| Event                          | Native emitters (Android / iOS)                   | JS consumers                                    |
| ------------------------------ | ------------------------------------------------- | ----------------------------------------------- |
| `onPermissionsChanged`         | MainActivity / lifecycle bridge, auth callbacks   | `usePermissionsSync`, `useNotificationsSetting` |
| `onLocalDayChanged`            | AlarmManager / BGAppRefresh, timezone, foreground | `useScreenRefresh` (hard on day change)         |
| `onMonitorServiceStateChanged` | FGS start/stop / `KeeptMonitoringScheduler`       | `useMonitoringServiceSync`                      |
| `onTrackedUsageChanged`        | TrackingEngine poll (Android), usage report (iOS) | `useTrackedAppRows`                             |

`appForegroundBus` (`source/runtime/`) is a shared `AppState` subscription for UI-only foreground refresh. Native events
remain the source for permissions, day change, monitoring, and usage.

React components subscribe to Zustand through `use*Store` hooks (`useTrackedUsageStore`, `useMonitoringStore`, and the
others exported from `source/store`). Imperative reads still use the original store names and `getState()`.

### Navigation

Static native stack (`createStaticNavigation` + `RootStack`). Entry route is chosen after MMKV rehydration:

| Condition                | Initial screen      |
| ------------------------ | ------------------- |
| Onboarding not confirmed | `Onboarding`        |
| Permissions missing      | `EnablePermissions` |
| Ready                    | `Dashboard`         |

Secondary screens load on first navigation (`createLazyScreen` in `lazyScreens.ts`): `ManageApps`, `TrackedApps`,
`Statistics`, `ConfigureLimits`, `Settings`, `LegalDocument`. Onboarding, Enable Permissions, and Dashboard stay in the
main bundle.

Deep links live in `source/navigation/linking.ts`. Cold-start targets stack `Dashboard` underneath so back returns to
the hub.

Android predictive back is on (`enableOnBackInvokedCallback=true`). `MainActivity.stackBackCallback` (API 33+) forwards
the press to the navigation stack and is disabled only when JavaScript asks to leave the app. Back on Dashboard still
exits.

`RootNavigationGate` wires splash, catalog prefetch, permission guard, monitoring restore, usage history sync, and
native snapshot sync. `CoreStoresHydrationProvider` shares one MMKV hydration subscription set across dashboard hooks.

**Monitoring sync**

1. Native FGS emits `onMonitorServiceStateChanged`; pending events replay on JS resume.
2. `useMonitoringServiceSync` reconciles drift when the app returns to foreground.
3. `monitoringStore` health check settles the dashboard toggle while Android FGS starts asynchronously.

**Usage refresh:** soft refresh on screen focus; hard refresh on pull-to-refresh, local day change, and Configure Limits
day rollover. `trackedUsageStore` coalesces concurrent refreshes into one native load.

### Storage

```text
Zustand persist ──► MMKV "keept-storage" (AES-128, device-bound key)
                         │
                         ├── native-*-snapshot (createNativeSnapshotSync → Turbo sync*)
                         │     tracking / monitoring / settings flat JSON
                         └── Zustand JSON blobs (selected apps, limits, monitoring, …)

Android FGS reads flat snapshots + MMKV persist keys (in-process memory cache on the poll path).
iOS JS reads the key from the Keychain. iOS extensions read App Group UserDefaults.
```

JS MMKV uses `mode: 'multi-process'` and `compareBeforeSet: true`. The first open of an existing plaintext file encrypts
it once.

JS writers share `source/store/syncNativeSnapshot.ts`. Keep the three Kotlin/Swift snapshot stores separate: monitoring
and settings still migrate legacy Zustand blobs; tracking does not.

Contract source of truth: `source/store/persistSchema.ts`, `android/.../PersistSchema.kt`,
`ios/Shared/KeeptAppGroup.swift`.

### Android runtime

| Component                     | Role                                                                  |
| ----------------------------- | --------------------------------------------------------------------- |
| `FocusGuardMonitorService`    | Foreground service host                                               |
| `TrackingEngine`              | Poll loop (1s active / 2.5s idle)                                     |
| `TrackingEnginePollRecovery`  | Retries transient poll failures; stops FGS after 5 consecutive errors |
| `DailyUsageRepository`        | Incremental `queryEvents` cursor                                      |
| `LiveUsageEstimator`          | Multi-session live overlay for split-screen / PiP                     |
| `ForegroundAppDetector`       | Sticky cache for last-resumed + open-session scans                    |
| `ForegroundPollWake`          | API 35+ idle wait slices (500ms)                                      |
| `BlockOverlayManager`         | Hard block UI                                                         |
| `WidgetUpdater`               | Home-screen widget (throttled)                                        |
| `LocalDayChangeScheduler`     | `AlarmManager` midnight + clock/timezone receivers                    |
| `TurboModuleEventDispatchers` | Routes native signals to Turbo Module listeners                       |

### iOS runtime

| Component                          | Role                                                                    |
| ---------------------------------- | ----------------------------------------------------------------------- |
| `AppDelegate`                      | Firebase + one-time `BGTaskScheduler` registration                      |
| `SceneDelegate`                    | UIWindowScene host; single `startReactNative` for module `"Keept"`      |
| `KeeptAppLifecycleBridge`          | Foreground / timezone observers; re-schedules midnight BG refresh       |
| `KeeptNotificationAuthorization`   | Cached auth on any thread                                               |
| `KeeptMonitoringScheduler`         | DeviceActivity schedule (app target only)                               |
| `KeeptUsageReportCollector`        | Mounts `DeviceActivityReport`; skips remount when day + selection match |
| `KeeptMonitor` extension           | Warnings + ManagedSettings shields                                      |
| `KeeptReport` extension            | Daily usage into App Group                                              |
| `KeeptTurboModuleEventDispatchers` | Locked listener lists; main-queue coalesce                              |
| `KeeptLocalDayChangeScheduler`     | `BGAppRefreshTask` + significant time change                            |

## npm scripts

| Script                            | Description                              |
| --------------------------------- | ---------------------------------------- |
| `npm start`                       | Metro bundler                            |
| `npm run android` / `npm run ios` | Run on device / simulator                |
| `npm run check`                   | CI gate: lint, format, types, tests      |
| `npm test`                        | Jest                                     |
| `npm run test:e2e`                | Maestro UI flows; needs a debug build    |
| `npm run android:release:check`   | Requires `keystore.properties` + `check` |

**Git hooks:** pre-commit runs lint-staged on staged files. Pre-push runs Jest `--findRelatedTests` for changed TS/JS
only. The full gate is in CI.

## Testing

```sh
npm test              # local Jest (35 suites)
npm run check         # lint + format + types + Jest
cd android && ./gradlew assembleDebug :app:testDebugUnitTest
```

`__tests__/` mirrors `source/`, plus `architecture/productionTimers.test.js` (guards against JS polling timers) and
`architecture/compilerStoreHooks.test.js` (Zustand subscriptions in React go through `use*Store`).

Kotlin tests live in `android/app/src/test/` and use Robolectric with in-memory MMKV via `RobolectricKeeptTestCase`:
`DailyUsageAggregator`, `LocalDayKey`, `LocalDayChangeNotifier`, `DailyWarningStore`, `NextBlockResolver`,
`ForegroundStabilizer`, `TrackingEnginePoll`, `OpenSessionTracker`, `LiveUsageEstimator`, `TrackedUsageChangeEmitter`,
`UsageAccess`, `UsageAccessGrantStore`, `TurboModuleEventDispatchers`, `NativeSnapshotMemoryCache`, `MonitoringResume`,
`SettingsRepository`, `TrackingConfigRepository`, `UsageEventTypes`.

Jest defaults to `.ios.ts` resolution. Android-specific modules are imported explicitly in tests.

### Maestro E2E

Maestro is an external CLI. Install it once, boot a simulator or emulator, and install a debug build.

```sh
curl -Ls "https://get.maestro.mobile.dev" | bash
E2E=true npm start -- --reset-cache    # hide LogBox; MAESTRO=true is the same flag
npm run test:e2e
maestro studio
```

The iOS bundle id and the Android application id are both `com.keept`. Full flow notes:
[`.maestro/README.md`](.maestro/README.md). E2E is not in CI.

## Localization

English and Russian via i18next (`source/i18n/`). Settings → Language (`system` | `en` | `ru`). Legal documents live
under `source/screen/Legal/data/`.

## CI

GitHub Actions (`.github/workflows/ci.yml`), New Architecture enabled:

1. **check** — `npm run check` on Node 22
2. **android** — `assembleDebug` + `:app:testDebugUnitTest` (API 37), only after **check**

Gradle is scoped to **`:app`** unit tests. Dependency modules such as `@react-native-firebase/app` ship Robolectric
suites that fail when `compileSdk` 37 exceeds Robolectric 4.14’s max API 35. Maven Central HTTP 429 on shared Actions
egress is retried by the Android job when the log shows rate limiting.

Runs on every PR once, and on push to `main`, `dev`, and `release/**`. iOS stays local. Husky is disabled in CI
(`HUSKY=0`).

SDK platform **37** is published as `platforms;android-37.0`. CI symlinks that folder to `android-37` so AGP
`compileSdk=37` resolves.

The project pins NDK `28.2.13676358` in `android/build.gradle`. The workflow still installs NDK `27.1.12297006`.

## Device QA (post-upgrade / release)

Run on a physical Android 14+ device, and one Android 15+ device if available, before store cuts:

1. Monitoring ON → force-stop → reboot → open Keept → monitoring resumes.
2. Install over the previous build with monitoring ON → open the app → service resumes; the dashboard toggle matches the
   service.
3. Overlay block + “5 more minutes” snooze. BlockFallback appears if overlay permission is revoked mid-block.
4. Notification permission prompt: the settings toggle stays ON while the system dialog is open; revoke/grant syncs UI.
5. Light/dark theme switch: status and nav bar icon contrast, with `windowBackground` under transparent system bars.
6. System back from Settings, Manage Apps, or a deep link returns to the previous screen. Back on Dashboard leaves the
   app. Repeat after sending the app to the background and opening it again.
7. iOS: Screen Time auth, shield, midnight rollover. The Crashlytics dSYM upload script completes without failing the
   build.

## Follow-ups (intentional tech debt)

| Item                                                   | Notes                                                              |
| ------------------------------------------------------ | ------------------------------------------------------------------ |
| Firebase iOS SPM + dynamic frameworks                  | Required for RNFB 27+ / Firebase Apple SDK 13+                     |
| `android.builtInKotlin=false` / `android.newDsl=false` | AGP 9 opt-outs; remove when migrating to AGP 10+                   |
| Legacy Zustand → flat migrate                          | Monitoring/settings native reads use flat snapshots                |
| Legacy namespaces                                      | `com.keept` app id vs `com.focusguard` Kotlin / `FocusGuard` Xcode |
| `source/types/react-native-codegen.d.ts`               | Ambient types until RN exports public CodegenTypes                 |
| CI NDK vs project NDK                                  | Project pins 28.2.13676358; CI still installs 27.1.12297006        |
| No iOS CI                                              | Pods/Xcode/Firebase regressions stay local-only                    |
| Instrumented `androidTest` suite                       | Unit + Robolectric cover native stores                             |

Expected FGS `background_start_blocked` (API 34+) is breadcrumb-only in Crashlytics.

## Contributing notes

- Bump persist versions in `persistSchema.ts` and native counterparts when stored shapes change.
- Write native snapshots through `syncNativeTrackingSnapshot()`, `syncNativeMonitoringSnapshot()`, and
  `syncNativeSettingsSnapshot()`. Keep the three snapshot store types separate.
- Turbo Module codegen files must be named `Native*.ts` and keep `TurboModuleRegistry.get` in the same file as `Spec`.
- Import the module in app code via `@/specs`.
- Subscribe to Zustand in React with the `use*Store` hooks.
- Use native events or `scheduleMicrotask` for production timing. JS polling timers stay out of `source/`.
- Keep the legacy `com.focusguard` Kotlin package and `FocusGuard` Xcode target until a coordinated rename.
- Babel: React Compiler runs first for `source/`. Keep `react-native-worklets/plugin` last.
- iOS: keep `registerBackgroundTasks()` in `AppDelegate`; keep a single `startReactNative` in `SceneDelegate`; keep
  `KeeptMonitoringScheduler` out of the KeeptMonitor extension target.
- Android edge-to-edge: keep system bar colors transparent; use `SystemBarAppearance` plus JS `SafeArea` /
  `SystemChrome`.
- Android back: keep `enableOnBackInvokedCallback=true` and `MainActivity.stackBackCallback`.

# Keept

Keept is a phone app that helps a person notice distracting apps, get a warning before a limit, and have the app blocked
when the limit is reached. It runs on Android and iPhone. The interface and the in-app legal text are in English and
Russian.

The product name, store IDs, and links use **Keept**. This repository folder is still named `FocusGuard`. That older
name also remains in the Android code package and the Xcode project so existing builds keep working.

This file starts with a product overview. The engineering guide below is for people who build or review the code.

## Product overview

A person chooses which apps to watch, sets a warning and a hard limit for each one, and can turn monitoring on or off.
The home screen shows a score for the day and the apps that are using up their limits. A statistics screen shows usage
over time. Android also has a home-screen widget with the time left until the next block.

There is no account and no cloud copy of usage, selected apps, or limits. Those stay on the phone.

|                    | Android                                  | iPhone                                                                                                                                 |
| ------------------ | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Choosing apps      | List of apps installed on the phone      | Apple’s Screen Time picker. Apple does not give the app the real app ids, so Keept keeps its own labels for the apps the person picked |
| Warning            | A notification on the phone              | A notification on the phone                                                                                                            |
| Block              | A full-screen cover over the blocked app | An Apple Screen Time shield                                                                                                            |
| After restart      | Monitoring can resume                    | Monitoring can resume                                                                                                                  |
| Home-screen widget | Time until the next block                | Not available                                                                                                                          |

On Android, the block screen can offer five more minutes. Strict mode turns that pause off.

### What stays on the phone

- Selected apps, limits, monitoring state, and usage history are stored on the device.
- That app store is encrypted with a key that is created on the device and is not put in the app or uploaded. Android
  keeps the key in the Android Keystore. iPhone keeps it in the Keychain.
- iPhone monitoring extensions also keep a local copy in an Apple shared container (`group.com.keept.shared`) so they
  can run when the main app is closed. That container is on the device. It is not the encrypted app store, and it is not
  uploaded.
- Release builds may send crash reports to Google Firebase Crashlytics (stack trace, device model, OS version, app
  version). Those reports do not include usage history, selected apps, or limits. Debug builds do not send crash
  reports.
- Keept does not collect contacts, messages, photos, or browsing history, does not sell usage data, and does not use
  usage data for advertising.

The in-app Data Privacy and Terms & Privacy screens are the wording a user sees. They live in
`source/screen/Legal/data/`.

### Access the app asks for

People can turn these off in system settings. A feature that needs one of them stops working without it.

| Access                                                       | Why                                                                                                             |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Android Usage Access                                         | Read how long the selected apps have been in the foreground                                                     |
| Android “Display over other apps”                            | Show the block screen                                                                                           |
| Android notification                                         | Optional limit warnings                                                                                         |
| Android battery exemption and a visible ongoing notification | Keep monitoring running after the person leaves Keept or restarts the phone                                     |
| Android installed-apps list                                  | Show apps that can be given a limit                                                                             |
| iPhone Screen Time                                           | Let the person pick apps and apply the limits they set. This is self-control only, not a parent-control profile |
| iPhone notifications                                         | Optional limit warnings                                                                                         |

### Versions in this repository

These three numbers are not the same today. Store releases should treat them as separate until they are aligned.

|                                 | Value                     |
| ------------------------------- | ------------------------- |
| JavaScript package              | 1.1.2                     |
| Android store version           | 1.1.5 (build 20)          |
| iPhone store version            | 1.0.0 (build 1)           |
| Android / iPhone application id | `com.keept`               |
| In-app support address          | `dzezelomihail@gmail.com` |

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

| Layer          | Choices                                                                 |
| -------------- | ----------------------------------------------------------------------- |
| UI             | React 19, TypeScript 6, Reanimated 4, React Navigation 7 (static stack) |
| State          | Zustand 5 + `react-native-mmkv` 4 (Nitro Modules)                       |
| i18n           | i18next 27, react-i18next, react-native-localize (en / ru)              |
| Crashlytics    | `@react-native-firebase` 27 (iOS Firebase via SPM + dynamic frameworks) |
| Android native | Kotlin, FGS, overlay manager, Turbo Module, App Widget                  |
| iOS native     | Swift, Family Controls, DeviceActivity + Report extensions, UIScene     |
| Quality        | ESLint, Prettier, Husky, lint-staged, Jest                              |

**Requirements:** Node **^22.22.1 / ^24.3 / ≥26** (RN 0.89 + lint-staged 17), JDK **17** (Android), Xcode **16+** with
UIScene support (iOS), CocoaPods. Min iOS **16.0** (app + pods; Podfile pins every pod `IPHONEOS_DEPLOYMENT_TARGET` to
16.0 for Xcode 27). Reanimated **4.9** requires Worklets **0.15.x**.

## Project layout

```
FocusGuard/                          # repo folder (product / store ID: Keept)
├── index.js                         # entry: crashlytics + keeptTurboModule event bootstrap
├── app.json                         # RN app name registered with AppRegistry
├── package.json                     # codegenConfig → KeeptTurboModuleSpec
├── babel.config.js / metro.config.js / tsconfig.json
├── jest.config.js / jest.setup.js
├── firebase.json                    # Crashlytics mapping
├── .cursor/rules/                   # native-events architecture (agent guidance)
│
├── source/                          # TypeScript / React application (@/* alias)
│   ├── App.tsx                      # root providers + navigation shell
│   ├── assets/                      # fonts, svg icons
│   ├── components/                  # ErrorBoundary, GlobalUsageHistorySync, AppUsageRow, …
│   ├── constants/                   # app display name + version (per platform)
│   ├── context/                     # CoreStoresHydrationProvider, SelectedDashboardAppRowsProvider
│   ├── crashlytics/                 # bootstrapCrashlytics, reportError
│   ├── domain/                      # permissions, catalogs, reconcile, app keys, usage loaders
│   ├── hooks/                       # useTrackedAppRows, useScreenRefresh, useUsageHistorySync, …
│   ├── i18n/                        # locales (en/ru), legal copy
│   ├── layout/                      # tablet column width metrics
│   ├── list/                        # FlatList key extractors + render helpers
│   ├── navigation/                  # stack, linking, lazyScreens, RootNavigationGate, sync hooks
│   ├── runtime/                     # appForegroundBus (shared AppState subscription)
│   ├── screen/                      # feature screens
│   │   ├── Onboarding/
│   │   ├── EnablePermissions/
│   │   ├── Dashboard/
│   │   ├── TrackedApps/
│   │   ├── ManageApps/              # FamilyActivityPicker on iOS; installed-apps catalog on Android
│   │   ├── ConfigureLimits/
│   │   ├── Statistics/              # gifted-charts trend + usage/saved bars
│   │   ├── Settings/
│   │   └── Legal/
│   ├── setup/                       # Reanimated logger config
│   ├── specs/                       # Turbo Module codegen + typed bridge wrappers
│   │   ├── NativeKeeptTurboModule*.ts   # RN codegen schema (do not import from app code)
│   │   ├── keeptTurboModuleApi.*         # permissions, catalogs, monitor, events
│   │   ├── keeptTurboModuleClient.*      # thin TurboModuleRegistry accessors
│   │   ├── keeptUiThemeClient.*          # native theme bridge
│   │   └── createNativeEventHub.ts       # event hub with retry + fan-out
│   ├── store/                       # Zustand + MMKV persist
│   │   ├── persistSchema.ts         # cross-platform storage contract
│   │   ├── *Store.ts                # selected apps, limits, monitoring, usage history, …
│   │   ├── trackedUsageStore.ts     # coalesced native usage refresh
│   │   ├── usageDayChangeCoordinator.ts
│   │   ├── syncNativeSnapshot.ts    # shared dedupe + Turbo/MMKV snapshot writer
│   │   └── native*Snapshot.ts       # monitoring / settings / tracking sync wrappers
│   ├── testing/                     # testIDs + Jest fixtures
│   ├── theme/                       # ThemeProvider, palettes, typography
│   └── utils/                       # usage math, permissions, scheduleMicrotask
│
├── __tests__/                       # Jest (34 suites; mirrors source/ layout)
│   ├── architecture/                # productionTimers guard (no JS polling)
│   ├── domain/ / store/ / hooks/ / navigation/ / specs/
│   └── screen/                      # screen-level hook + component tests
│
├── android/app/src/main/java/
│   ├── com/focusguard/              # legacy Kotlin namespace
│   │   ├── TrackingEngine.kt      # poll loop, block evaluation
│   │   ├── DailyUsageRepository.kt  # incremental queryEvents cursor
│   │   ├── LiveUsageEstimator.kt    # multi-session live overlay (split-screen / PiP)
│   │   ├── ForegroundAppDetector.kt # sticky cache for foreground + open sessions
│   │   ├── apps/                    # InstalledAppsRepository, AppIconCache
│   │   ├── crashlytics/             # NativeErrorReporter
│   │   ├── monitor/                 # FGS helper, ForegroundPollWake, OpenSessionTracker
│   │   ├── overlay/                 # BlockOverlayManager, snooze + warning stores
│   │   ├── permissions/             # system settings intents
│   │   ├── react/                   # TurboModuleEventDispatchers, KeeptUiThemeModule
│   │   ├── receiver/                # boot, midnight alarm, timezone
│   │   ├── service/                 # FocusGuardMonitorService
│   │   ├── storage/                 # MMKV, PersistSchema, native snapshot
│   │   ├── usage/                   # DailyUsageAggregator, LocalDayChangeScheduler
│   │   └── widget/                  # home-screen next-block widget
│   └── com/keept/turbomodule/       # KeeptTurboModule (codegen entry)
│
└── ios/
    ├── FocusGuard/                  # main app target (legacy name)
    │   ├── AppDelegate.swift        # Firebase + BG task registration (before scenes)
    │   ├── SceneDelegate.swift      # UIScene: start React Native ("Keept") + lifecycle
    │   ├── KeeptTurboModule/        # RCTKeeptTurboModule
    │   ├── KeeptUiTheme/            # theme bridge
    │   └── ScreenTime/              # Family Controls, picker, usage reports
    ├── KeeptMonitor/                # DeviceActivityMonitor extension
    ├── KeeptReport/                 # DeviceActivity report extension
    └── Shared/                      # App Group stores, schedulers, event dispatchers
```

Platform-specific TypeScript resolves via Metro / `moduleSuffixes`: `.ios.ts`, `.android.ts`, `.native.ts`. Path alias:
`@/*` → `source/*`. Import the native bridge from `@/specs`, not `NativeKeeptTurboModule*.ts` directly.

## Identity

| Layer                         | Value                                                                    |
| ----------------------------- | ------------------------------------------------------------------------ |
| Product name                  | Keept                                                                    |
| npm / JS version              | `1.1.2` (`package.json`; in-app version on iOS)                          |
| Android store version         | `1.1.4` (`versionName` in `android/app/build.gradle`)                    |
| Android build number          | `19` (`versionCode` in `android/app/build.gradle`)                       |
| iOS marketing version         | `1.0.0` (`MARKETING_VERSION` in Xcode)                                   |
| iOS build number              | `1` (`CURRENT_PROJECT_VERSION` — first App Store cut may stay at 1)      |
| Store bundle / application ID | `com.keept`                                                              |
| Android namespace (Kotlin)    | `com.focusguard` (legacy)                                                |
| iOS App Group                 | `group.com.keept.shared`                                                 |
| Monitor extension             | `com.keept.monitor`                                                      |
| Report extension              | `com.keept.report`                                                       |
| Deep links                    | `keept://dashboard`, `keept://tracked-apps`, `keept://configure/:appKey` |

> **Version sources:** Keep `package.json`, Android `versionName`, and iOS `MARKETING_VERSION` on the same marketing
> version (currently drifted: JS `1.1.2` / Android `1.1.4` / iOS `1.0.0`). Play Store uses `versionCode`; App Store uses
> `CURRENT_PROJECT_VERSION`. In-app version: Android reads native build config; iOS reads `package.json` via
> `source/constants/appVersion.ios.ts`.

## Getting started

```sh
npm ci
npm start          # Metro (separate terminal)
npm run android    # or: npm run ios
```

If Reanimated/Worklets throws a version mismatch after upgrading deps, restart Metro with a clean cache:

```sh
npx react-native start --reset-cache
```

### Android

1. Device or emulator with API 24+ (target SDK 37).
2. Firebase Crashlytics stub for local/CI builds:
   ```sh
   cp android/app/google-services.ci.json android/app/google-services.json
   ```
   For Play Store builds, use the real `google-services.json` from Firebase Console for `com.keept`.
3. Grant special permissions in-app (Usage Access, Display over other apps, battery exemption). Notifications are
   optional but improve limit warnings.

**Release builds**

```sh
cp android/keystore.properties.example android/keystore.properties   # gitignored
# Edit passwords/alias; place upload keystore in android/keystores/
npm run android:release:check   # requires keystore.properties + full npm check
cd android
./gradlew bundleRelease     # Play Store AAB
./gradlew assembleRelease   # APK
```

Release builds enable R8 minify and resource shrinking (`minifyEnabled` / `shrinkResources`).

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

Screen Time uses Family Controls (self-control / `.individual` auth mode). Launch uses the UIScene path:

| Phase           | File                      | Responsibility                                                                                                        |
| --------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Process launch  | `AppDelegate`             | `FirebaseApp.configure()`, `KeeptLocalDayChangeScheduler.registerBackgroundTasks()` (must run before launch finishes) |
| Scene connect   | `SceneDelegate`           | Start React Native module `"Keept"` once; refresh notification auth cache; `KeeptAppLifecycleBridge.start()`          |
| Foreground / TZ | `KeeptAppLifecycleBridge` | Re-arm midnight `BGAppRefreshTask`, day-change notify, emit `onPermissionsChanged`                                    |

`Info.plist` → `UIApplicationSceneManifest` points at `$(PRODUCT_MODULE_NAME).SceneDelegate`. Deep links are handled on
the scene (`RCTLinkingManager`), not AppDelegate.

```sh
cp ios/FocusGuard/GoogleService-Info.ci.plist ios/FocusGuard/GoogleService-Info.plist
cd ios && pod install && cd ..
npm run ios
```

Compile smoke (no codesign):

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

Family Controls entitlement is required on a paid Apple Developer team for physical devices. Simulator works with a free
team. **CI does not build iOS** — run Xcode locally.

## Architecture

### Design principles

```
Background / blocking / day rollover  →  native loop, AlarmManager, or FGS
React UI state                        →  Turbo Module event emitters
Caches                                →  event invalidation + short TTL safety net
JavaScript                            →  subscriptions only (no production timers)
```

Agent rule with frozen native components: `.cursor/rules/native-events-architecture.mdc`.

### JavaScript ↔ native bridge

Three naming layers (same module, different concerns):

| Layer              | Name / path                                                      | Role                                      |
| ------------------ | ---------------------------------------------------------------- | ----------------------------------------- |
| Native runtime     | **`KeeptTurboModule`**                                           | Turbo Module name on the bridge           |
| Codegen spec files | **`NativeKeeptTurboModule*.ts`**                                 | RN codegen schema (`Native*.ts` required) |
| App imports        | **`@/specs`** → `keeptTurboModuleApi` / `keeptTurboModuleClient` | Typed wrappers + event hub bootstrap      |

`KeeptTurboModule` exposes permissions, catalogs, monitor control, and flat snapshot writers: `syncTrackingConfig` /
`syncMonitoringState` / `syncSettingsConfig`.

App bootstrap (`index.js`):

1. Crashlytics bootstrap
2. `bootstrapKeeptTurboModuleEvents()` — registers native listeners via `createNativeEventHub`

Event subscriptions (production):

| Event                          | Native emitters (Android / iOS)                          | JS consumers                                    |
| ------------------------------ | -------------------------------------------------------- | ----------------------------------------------- |
| `onPermissionsChanged`         | MainActivity / lifecycle bridge, auth callbacks          | `usePermissionsSync`, `useNotificationsSetting` |
| `onLocalDayChanged`            | AlarmManager / BGAppRefresh, timezone, foreground        | `useScreenRefresh` (hard on day change)         |
| `onMonitorServiceStateChanged` | FGS start/stop / `KeeptMonitoringScheduler` (app target) | `useMonitoringServiceSync`                      |
| `onTrackedUsageChanged`        | TrackingEngine poll (Android), usage report (iOS)        | `useTrackedAppRows`                             |

Import `@/specs` in app code, not codegen files directly.

`appForegroundBus` (`source/runtime/`) is a shared `AppState` subscription for UI-only foreground refresh (language,
monitoring reconcile) — not a substitute for missing native events.

### Navigation

Static native stack (`createStaticNavigation` + `RootStack`). Entry route is chosen after MMKV rehydration:

| Condition                | Initial screen      |
| ------------------------ | ------------------- |
| Onboarding not confirmed | `Onboarding`        |
| Permissions missing      | `EnablePermissions` |
| Ready                    | `Dashboard`         |

**Lazy loading** (`createLazyScreen` → `lazyScreens.ts`): secondary screens are code-split and fetched on first
navigation, not at cold start. This keeps the main bundle smaller and defers heavy UI (e.g. `react-native-gifted-charts`
on Statistics, large Manage Apps lists) until the user opens them.

| Bundle        | Screens                                                                                   |
| ------------- | ----------------------------------------------------------------------------------------- |
| Eager (main)  | `Onboarding`, `EnablePermissions`, `Dashboard`                                            |
| Lazy (chunks) | `ManageApps`, `TrackedApps`, `Statistics`, `ConfigureLimits`, `Settings`, `LegalDocument` |

Deep links (`source/navigation/linking.ts`): `keept://dashboard`, `keept://tracked-apps`, `keept://configure/:appKey`.
Cold-start targets stack `Dashboard` underneath so back navigation returns to the hub.

Android predictive back is on (`enableOnBackInvokedCallback=true`). From API 33 the system does not call
`Activity.onBackPressed`, and React Native's own callback turns itself off before JavaScript can pop the stack, which
closes the app. `MainActivity` registers `stackBackCallback` (API 33+) that stays enabled, forwards the press to the
navigation stack, and is disabled only when JavaScript asks to leave the app. Back on Dashboard still exits. Do not
remove that callback or set the manifest flag to `false`.

`RootNavigationGate` wires splash, catalog prefetch, permission guard, monitoring restore, usage history sync
(`GlobalUsageHistorySync`), and native snapshot sync. `CoreStoresHydrationProvider` shares one MMKV hydration
subscription set across dashboard-related hooks.

**Monitoring sync (three layers):**

1. Native — FGS emits `onMonitorServiceStateChanged`; pending events replay on JS resume.
2. `useMonitoringServiceSync` — reconciles drift when app returns to foreground (`restoreMonitoringSession`).
3. `monitoringStore` health check — settles the dashboard toggle while Android FGS starts asynchronously.

**Usage refresh policy:** soft refresh on screen focus (`useScreenRefresh`); hard refresh on pull-to-refresh, local day
change, and Configure Limits day rollover. `trackedUsageStore` coalesces concurrent refreshes into one native load.

### Storage

```text
Zustand persist ──► MMKV "keept-storage" (AES-128, device-bound key)
                         │
                         ├── native-*-snapshot (via createNativeSnapshotSync → Turbo sync*)
                         │     tracking / monitoring / settings flat JSON
                         └── Zustand JSON blobs (selected apps, limits, monitoring, …)

Android FGS reads flat snapshots + MMKV persist keys (in-process memory cache on the poll path).
The same key is stored in Android Keystore and applied in Application.onCreate before JS starts.
iOS JS reads the key from the Keychain. iOS extensions do not open this MMKV file; they read App Group UserDefaults.
```

JS MMKV uses `mode: 'multi-process'` and `compareBeforeSet: true` (skips identical Zustand/history rewrites). The first
open of an existing plaintext file encrypts it once. Later opens pass the device key.

JS writers share `source/store/syncNativeSnapshot.ts` (`createNativeSnapshotSync`): dedupe identical JSON, then Turbo
Module write, or MMKV fallback if the module is unavailable. Keep the three Kotlin/Swift snapshot stores separate —
monitoring/settings still migrate legacy Zustand blobs; tracking does not.

Contract source of truth: `source/store/persistSchema.ts` ↔ `android/.../PersistSchema.kt` ↔
`ios/Shared/KeeptAppGroup.swift`.

### Android runtime

| Component                     | Role                                                                                      |
| ----------------------------- | ----------------------------------------------------------------------------------------- |
| `FocusGuardMonitorService`    | Foreground service host                                                                   |
| `TrackingEngine`              | Poll loop (1s active / 2.5s idle); one usage map per poll for evaluate / widget / JS emit |
| `TrackingEnginePollRecovery`  | Retries transient poll failures; stops FGS after 5 consecutive errors                     |
| `DailyUsageRepository`        | Incremental `queryEvents` cursor — appends `[cursor+1, now]` per read                     |
| `LiveUsageEstimator`          | Multi-session live overlay so split-screen / PiP tracked apps accrue in parallel          |
| `ForegroundAppDetector`       | Sticky cache for last-resumed + open-session scans (skips redundant `queryEvents`)        |
| `ForegroundPollWake`          | API 35+ idle wait slices (500ms) — early wake, no second scanner                          |
| `BlockOverlayManager`         | Hard block UI                                                                             |
| `WidgetUpdater`               | Home-screen widget (throttled + deferred coalescing)                                      |
| `LocalDayChangeScheduler`     | `AlarmManager` midnight + clock/timezone receivers                                        |
| `TurboModuleEventDispatchers` | Routes native signals to Turbo Module listeners                                           |

### iOS runtime

| Component                          | Role                                                                                     |
| ---------------------------------- | ---------------------------------------------------------------------------------------- |
| `AppDelegate`                      | Firebase + one-time `BGTaskScheduler` registration at process launch                     |
| `SceneDelegate`                    | UIWindowScene host; single `startReactNative` for module `"Keept"`                       |
| `KeeptAppLifecycleBridge`          | Foreground / timezone observers; re-schedules midnight `BGAppRefreshTask`                |
| `KeeptNotificationAuthorization`   | Cached auth on any thread; never semaphore-waits on main (async refresh if cold on main) |
| `KeeptMonitoringScheduler`         | DeviceActivity schedule (app target only — not compiled into KeeptMonitor)               |
| `KeeptUsageReportCollector`        | Mounts `DeviceActivityReport`; skips remount for ~45s when day + selection unchanged     |
| `KeeptMonitor` extension           | Warnings + ManagedSettings shields                                                       |
| `KeeptReport` extension            | Daily usage into App Group                                                               |
| `KeeptTurboModuleEventDispatchers` | Locked listener lists; main-queue coalesce (aligned with Android `Handler.post`)         |
| `KeeptLocalDayChangeScheduler`     | `BGAppRefreshTask` (`com.keept.local-day-change`) + significant time change              |

## npm scripts

| Script                            | Description                              |
| --------------------------------- | ---------------------------------------- |
| `npm start`                       | Metro bundler                            |
| `npm run android` / `npm run ios` | Run on device / simulator                |
| `npm run check`                   | CI gate: lint, format, types, tests      |
| `npm test`                        | Jest                                     |
| `npm run test:e2e`                | Maestro UI flows; needs a debug build    |
| `npm run android:release:check`   | Requires `keystore.properties` + `check` |

Release artifacts (from `android/`): `./gradlew bundleRelease` (AAB), `./gradlew assembleRelease` (APK).

**Git hooks:** pre-commit runs lint-staged on staged files; pre-push runs Jest `--findRelatedTests` for changed TS/JS
only (full gate is in CI).

## Testing

```sh
npm test              # local (34 suites)
npm run check         # lint + format + types + Jest (CI gate)
cd android && ./gradlew assembleDebug :app:testDebugUnitTest   # app Kotlin unit tests only
npm run test:e2e      # Maestro UI flows (debug build on a booted device; not in CI)
maestro test .maestro/android-smoke.yaml    # optional single smoke (not in CI)
```

**`__tests__/` layout** mirrors `source/`: `domain/`, `store/`, `hooks/`, `navigation/`, `specs/`, `screen/`, plus
`architecture/productionTimers.test.js` (guards against JS polling timers).

**Kotlin tests** (`android/app/src/test/`): `DailyUsageAggregator`, `LocalDayKey`, `LocalDayChangeNotifier`,
`DailyWarningStore`, `NextBlockResolver`, `ForegroundStabilizer`, `TrackingEnginePoll`, `OpenSessionTracker`,
`LiveUsageEstimator`, `TrackedUsageChangeEmitter`, `UsageAccess`, `UsageAccessGrantStore`, `TurboModuleEventDispatchers`
— Robolectric with in-memory MMKV via `RobolectricKeeptTestCase`.

Jest defaults to `.ios.ts` resolution; Android-specific modules are imported explicitly in tests.

## Localization

English and Russian via i18next (`source/i18n/`). Settings → Language (`system` | `en` | `ru`). Legal documents live
under `source/screen/Legal/data/` (EN/RU + Android/iOS in one builder per document).

## CI

GitHub Actions (`.github/workflows/ci.yml`), New Architecture enabled:

1. **check** — `npm run check` on Node 22
2. **android** — `assembleDebug` + `:app:testDebugUnitTest` (API 37), only after **check**. The project pins NDK
   `28.2.13676358` in `android/build.gradle`. The workflow still installs NDK `27.1.12297006`.

Gradle is scoped to **`:app`** unit tests. Dependency modules (notably `@react-native-firebase/app`) ship Robolectric
suites that fail when `compileSdk` 37 exceeds Robolectric 4.14’s max API 35 — do not run unscoped `testDebugUnitTest` in
CI. Maven Central HTTP **429** on shared Actions egress is mitigated via Gradle repository retries
(`android/gradle.properties`) plus a CI-only backoff retry when the log shows rate limiting.

Runs on every PR once (not also on the branch push), and on push to `main` / `dev` / `release/**`. iOS is local-only
(see above). Husky is disabled in CI (`HUSKY=0`).

SDK platform **37** is published as `platforms;android-37.0`; CI symlinks that folder to `android-37` so AGP
`compileSdk=37` resolves. Keep the symlink step until Google/AGP ship a plain `android-37` platform path.

## Device QA (post-upgrade / release)

Run on a physical Android 14+ device (and one Android 15+ if available) before store cuts:

1. Monitoring ON → force-stop → reboot → open Keept → FGS / monitoring resumes (`MonitoringResume`).
2. Install over previous build (package-replace) with monitoring ON → open app → FGS resumes; no “UI ON / service OFF”
   drift.
3. Overlay block + “5 more minutes” snooze; BlockFallback activity if overlay permission revoked mid-block.
4. Notification permission prompt: settings toggle stays ON while system dialog is open; revoke/grant syncs UI.
5. Light/dark theme switch: status/nav bar icon contrast + `windowBackground` under transparent system bars
   (edge-to-edge).
6. System back from Settings, Manage Apps, or a deep link returns to the previous screen (Dashboard for a cold-start
   link). Back on Dashboard leaves the app. Repeat after sending the app to the background and opening it again.
7. iOS: Screen Time auth, shield, midnight rollover; Crashlytics dSYM upload script does not fail the build.

## Follow-ups (intentional tech debt)

| Item                                                      | Notes                                                                                                                                                              |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Firebase iOS SPM + `use_frameworks! :linkage => :dynamic` | Required for RNFB 27+ / Firebase Apple SDK 13+. Duplicate `FirebaseCore` per dynamic consumer is expected; do not set `$RNFirebaseDisableSPM` or switch to static. |
| `android.builtInKotlin=false` / `android.newDsl=false`    | AGP 9 opt-outs; remove when migrating to AGP 10+.                                                                                                                  |
| Legacy Zustand → flat migrate                             | Monitoring/settings native reads use flat snapshots; one-time migrate from Zustand blobs remains until installs without flat keys are gone.                        |
| Legacy namespaces                                         | `com.keept` app id vs `com.focusguard` Kotlin / `FocusGuard` Xcode target — keep until coordinated rename.                                                         |
| `source/types/react-native-codegen.d.ts`                  | Ambient types for Strict API + codegen deep import; drop when RN exports public CodegenTypes.                                                                      |
| CI NDK vs project NDK                                     | `android/build.gradle` pins NDK 28.2.13676358. `.github/workflows/ci.yml` still installs 27.1.12297006.                                                            |
| No iOS CI                                                 | Pods/Xcode/Firebase regressions stay local-only.                                                                                                                   |
| Instrumented `androidTest` suite                          | Unit + Robolectric cover native stores; full device instrumentation still optional.                                                                                |

Native flat snapshots keep an in-process memory cache (skip MMKV `decodeString` on the FGS poll path); updates must go
through Turbo `sync*`; write populates cache. Android system back is handled by `MainActivity.stackBackCallback` (see
Navigation).

Expected FGS `background_start_blocked` (API 34+) is breadcrumb-only in Crashlytics — not recorded as non-fatals from
`MonitorServiceHelper` / JS `monitoringStore` restore & toggle.

## Contributing notes

- Bump persist versions in `persistSchema.ts` and native counterparts when stored shapes change.
- Prefer `syncNativeTrackingSnapshot()` / `syncNativeMonitoringSnapshot()` / `syncNativeSettingsSnapshot()` (built on
  `createNativeSnapshotSync`) over writing MMKV snapshot keys from JS. Do not merge the three native snapshot store
  types — monitoring/settings still migrate legacy Zustand; tracking does not.
- Turbo Module codegen files must be named `Native*.ts` and keep `TurboModuleRegistry.get` in the same file as `Spec`.
- Import the module in app code via `@/specs` (`keeptTurboModuleApi`), not `NativeKeeptTurboModule*.ts` directly.
- Do not add JS polling timers — use native events or `scheduleMicrotask`.
- Do not rename legacy `com.focusguard` Kotlin package or `FocusGuard` Xcode target without a coordinated migration.
- Babel: keep `react-native-worklets/plugin` last in the effective plugin list (production console strip must come
  before it).
- iOS: keep `registerBackgroundTasks()` in `AppDelegate` (before launch returns); keep a single `startReactNative` in
  `SceneDelegate`; do not cancel midnight BG refresh from Turbo `invalidate` (lifecycle bridge re-schedules on
  start/foreground). Keep `KeeptMonitoringScheduler` out of the KeeptMonitor extension target.
- Android edge-to-edge: keep system bar colors transparent; use `SystemBarAppearance` + JS `SafeArea` / `SystemChrome`
  (barStyle only).
- Android back: keep `enableOnBackInvokedCallback=true` and `MainActivity.stackBackCallback`. Do not rely on
  `Activity.onBackPressed` or React Native's callback alone.

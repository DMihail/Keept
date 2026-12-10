#import "RCTKeeptTurboModule.h"

#import <ReactCommon/RCTTurboModule.h>
#import <ReactCodegen/KeeptTurboModuleSpecJSI.h>
#import <React/RCTBridgeModule.h>
#import <React_RCTAppDelegate/RCTDefaultReactNativeFactoryDelegate.h>

#import "FocusGuard-Swift.h"

@implementation RCTKeeptTurboModule {
  BOOL _eventCallbacksRegistered;
  NSObject *_permissionsChangedToken;
  NSObject *_localDayChangedToken;
  NSObject *_monitorServiceStateToken;
  NSObject *_trackedUsageChangedToken;
}

- (void)ensureEventCallbacksRegistered
{
  if (_eventCallbacksRegistered) {
    return;
  }

  _eventCallbacksRegistered = YES;
  __weak __typeof__(self) weakSelf = self;

  _permissionsChangedToken = [KeeptTurboModuleEventDispatchers registerPermissionsChanged:^{
    __typeof__(self) strongSelf = weakSelf;
    if (!strongSelf) {
      return;
    }

    [strongSelf emitOnPermissionsChanged:@{
      @"changedAtMs" : @((NSInteger)(NSDate.date.timeIntervalSince1970 * 1000)),
    }];
  }];

  _localDayChangedToken = [KeeptTurboModuleEventDispatchers registerLocalDayChanged:^(NSString *dayKey) {
    __typeof__(self) strongSelf = weakSelf;
    if (!strongSelf) {
      return;
    }

    [strongSelf emitOnLocalDayChanged:@{
      @"dayKey" : dayKey,
      @"changedAtMs" : @((NSInteger)(NSDate.date.timeIntervalSince1970 * 1000)),
    }];
    [KeeptLocalDayChangeNotifier markDayChangeNotified:dayKey];
  }];

  _monitorServiceStateToken = [KeeptTurboModuleEventDispatchers registerMonitorServiceState:^(BOOL isRunning) {
    __typeof__(self) strongSelf = weakSelf;
    if (!strongSelf) {
      return;
    }

    [strongSelf emitOnMonitorServiceStateChanged:@{
      @"isRunning" : @(isRunning),
      @"changedAtMs" : @((NSInteger)(NSDate.date.timeIntervalSince1970 * 1000)),
    }];
  }];

  _trackedUsageChangedToken = [KeeptTurboModuleEventDispatchers registerTrackedUsageChanged:^(NSArray *packages) {
    __typeof__(self) strongSelf = weakSelf;
    if (!strongSelf) {
      return;
    }

    [strongSelf emitOnTrackedUsageChanged:@{
      @"changedAtMs" : @((NSInteger)(NSDate.date.timeIntervalSince1970 * 1000)),
      @"packages" : packages ?: @[],
    }];
  }];

  [KeeptAppLifecycleBridge start];
}

- (void)invalidate
{
  // Keep the midnight BG refresh armed across Turbo remounts; lifecycle bridge
  // re-schedules on start()/foreground. Stopping here left a gap until the next
  // significant-time event if the app stayed backgrounded.
  if (_permissionsChangedToken != nil) {
    [KeeptTurboModuleEventDispatchers unregisterPermissionsChanged:_permissionsChangedToken];
    _permissionsChangedToken = nil;
  }

  if (_localDayChangedToken != nil) {
    [KeeptTurboModuleEventDispatchers unregisterLocalDayChanged:_localDayChangedToken];
    _localDayChangedToken = nil;
  }

  if (_monitorServiceStateToken != nil) {
    [KeeptTurboModuleEventDispatchers unregisterMonitorServiceState:_monitorServiceStateToken];
    _monitorServiceStateToken = nil;
  }

  if (_trackedUsageChangedToken != nil) {
    [KeeptTurboModuleEventDispatchers unregisterTrackedUsageChanged:_trackedUsageChangedToken];
    _trackedUsageChangedToken = nil;
  }

  _eventCallbacksRegistered = NO;
}

- (NSNumber *)checkForPermission
{
  [self ensureEventCallbacksRegistered];
  return @(KeeptScreenTimeBridge.isScreenTimeAuthorized);
}

- (NSNumber *)checkForSystemAlertWindowPermission
{
  return @YES;
}

- (NSNumber *)checkForNotificationsPermission
{
  [self ensureEventCallbacksRegistered];
  return @(KeeptScreenTimeBridge.areNotificationsAuthorized);
}

- (NSNumber *)checkForIgnoreBatteryOptimizationsPermission
{
  return @YES;
}

- (NSNumber *)checkForManifestMonitorPermissions
{
  return @YES;
}

- (NSDictionary *)startMonitorService
{
  [self ensureEventCallbacksRegistered];
  return [KeeptScreenTimeBridge startMonitorService];
}

- (void)stopMonitorService
{
  [KeeptScreenTimeBridge stopMonitorService];
}

- (NSNumber *)isMonitorServiceRunning
{
  return @([KeeptScreenTimeBridge isMonitorServiceRunning]);
}

- (void)requestUsageStatsPermission
{
  [KeeptScreenTimeBridge requestScreenTimeAuthorization:^(id result) {
    [KeeptTurboModuleEventDispatchers emitPermissionsChanged];
  }
                                       reject:^(NSString *code, NSString *message, NSError *error) {
                                         (void)code;
                                         (void)message;
                                         (void)error;
                                       }];
}

- (void)requestSystemAlertWindowPermission
{
}

- (void)requestNotificationsPermission
{
  [KeeptScreenTimeBridge requestNotificationsAuthorization:^(id result) {
    [KeeptTurboModuleEventDispatchers emitPermissionsChanged];
  }
                                          reject:^(NSString *code, NSString *message, NSError *error) {
                                            (void)code;
                                            (void)message;
                                            (void)error;
                                          }];
}

- (void)openNotificationsSettings
{
  [KeeptScreenTimeBridge openNotificationsSettings];
}

- (void)requestIgnoreBatteryOptimizationsPermission
{
}

- (void)getPackagesUsageToday:(NSArray *)packageNames
                      resolve:(RCTPromiseResolveBlock)resolve
                       reject:(RCTPromiseRejectBlock)reject
{
  [KeeptScreenTimeBridge getPackagesUsageToday:packageNames
                                       resolve:resolve
                                        reject:reject];
}

- (void)getInstalledApplications:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  (void)reject;
  [KeeptScreenTimeBridge getSelectedApplications:resolve
                                          reject:^(NSString *code, NSString *message, NSError *error) {
                                            (void)code;
                                            (void)message;
                                            (void)error;
                                          }];
}

- (NSString *)getAppDisplayName
{
  return @"Keept";
}

- (NSString *)getAppVersion
{
  return [[NSBundle mainBundle] objectForInfoDictionaryKey:@"CFBundleShortVersionString"] ?: @"";
}

- (NSString *)getMmkvEncryptionKey
{
  return [KeeptMmkvKeychain encryptionKey];
}

- (BOOL)isMmkvEncrypted
{
  return [KeeptMmkvKeychain isEncrypted];
}

- (void)captureMmkvPlaintextBackup
{
  [KeeptMmkvMigration capturePlaintextBackup];
}

- (void)markMmkvEncrypted
{
  [KeeptMmkvMigration commitEncrypted];
}

- (void)invalidateNativeInstalledAppsCache
{
  [KeeptScreenTimeBridge invalidateNativeInstalledAppsCache];
}

- (void)invalidateNativeUsageCache
{
  [KeeptScreenTimeBridge invalidateNativeUsageCache];
}

- (void)syncTrackingConfig:(NSString *)snapshotJson
{
  [KeeptScreenTimeBridge syncTrackingConfig:snapshotJson];
}

- (void)syncMonitoringState:(NSString *)snapshotJson
{
  // Android-only flat snapshot for FGS / boot resume; iOS uses Screen Time schedules.
  (void)snapshotJson;
}

- (void)syncSettingsConfig:(NSString *)snapshotJson
{
  // Android-only flat snapshot for widgets / notification gates.
  (void)snapshotJson;
}

- (void)requestScreenTimeAuthorization:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [KeeptScreenTimeBridge requestScreenTimeAuthorization:resolve reject:reject];
}

- (void)presentFamilyActivityPicker:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [KeeptScreenTimeBridge presentFamilyActivityPicker:resolve reject:reject];
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  [self ensureEventCallbacksRegistered];
  return std::make_shared<facebook::react::NativeKeeptTurboModuleSpecJSI>(params);
}

@end

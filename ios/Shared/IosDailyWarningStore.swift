import Foundation

enum IosDailyWarningStore {
  static func wasWarningShownToday(tokenId: String) -> Bool {
    KeeptAppGroup.defaults?.bool(forKey: storageKey(for: tokenId)) ?? false
  }

  static func markWarningShownToday(tokenId: String) {
    KeeptAppGroup.defaults?.set(true, forKey: storageKey(for: tokenId))
  }

  private static func storageKey(for tokenId: String) -> String {
    "\(KeeptAppGroup.StorageKey.dailyWarningPrefix)\(IosDailyUsageStore.currentDayKey())-\(tokenId)"
  }
}

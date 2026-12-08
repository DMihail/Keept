import Foundation

/** Throttles tracked-usage change signals to JS while monitoring is active. */
enum KeeptTrackedUsageChangeEmitter {
  private static let minEmitInterval: TimeInterval = 2.0
  private static let usageDeltaThresholdMs: Int64 = 1_000
  private static var lastEmittedAt: TimeInterval = 0
  private static var lastEmittedUsageMsByTokenId: [String: Int64] = [:]

  static func maybeEmit() {
    guard let snapshot = IosTrackingSnapshotStore.read() else {
      return
    }

    let usageMsByTokenId = IosDailyUsageStore.currentUsageMsByTokenId()
    var trackedUsage: [String: Int64] = [:]
    for tokenId in snapshot.trackedAppTokenIds {
      trackedUsage[tokenId] = usageMsByTokenId[tokenId] ?? 0
    }

    let now = Date().timeIntervalSince1970
    let hasMeaningfulChange = trackedUsage.contains { tokenId, usageMs in
      abs(usageMs - (lastEmittedUsageMsByTokenId[tokenId] ?? 0)) >= usageDeltaThresholdMs
    }

    if !hasMeaningfulChange || now - lastEmittedAt < minEmitInterval {
      return
    }

    lastEmittedAt = now
    lastEmittedUsageMsByTokenId = trackedUsage

    let packages = trackedUsage.map { tokenId, usageMs in
      ["packageName": tokenId, "usageMs": NSNumber(value: usageMs)]
    }
    KeeptTurboModuleEventDispatchers.emitTrackedUsageChanged(packages as NSArray)
  }

  static func onLocalDayChanged() {
    lastEmittedAt = 0
    lastEmittedUsageMsByTokenId = [:]
  }
}

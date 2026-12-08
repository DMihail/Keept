import Foundation

enum KeeptUsageReader {
  static func buildPayload(packageNames: [String]) -> [[String: Any]] {
    let usageMsByTokenId = IosDailyUsageStore.currentUsageMsByTokenId()

    return packageNames.map { tokenId in
      [
        "packageName": tokenId,
        "usageMs": NSNumber(value: usageMsByTokenId[tokenId] ?? 0),
      ]
    }
  }
}

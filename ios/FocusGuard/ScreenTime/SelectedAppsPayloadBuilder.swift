import FamilyControls
import Foundation

enum SelectedAppsPayloadBuilder {
  static func build(from selection: FamilyActivitySelection) -> [[String: String]] {
    IosTokenCatalog.assignStableIds(for: selection).enumerated().map { index, resolved in
      [
        "tokenId": resolved.tokenId,
        "packageName": resolved.tokenId,
        "appName": "Selected App \(index + 1)",
        "appImage": "",
        "category": "Other",
      ]
    }
  }
}

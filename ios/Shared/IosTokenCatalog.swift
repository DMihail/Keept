import FamilyControls
import Foundation

/// Stable Screen Time identity. `ApplicationToken.hashValue` is salted per process, so the app,
/// monitor extension, and report extension must share an app-group id instead of a hash sort.
enum IosTokenCatalog {
  static let tokenIdPrefix = "ios-token-"

  static func assignStableIds(for selection: FamilyActivitySelection) -> [(tokenId: String, token: ApplicationToken)] {
    var registry = loadRegistry()
    var resolved: [(tokenId: String, token: ApplicationToken)] = []

    for token in selection.applicationTokens {
      if let existing = registry.first(where: { decode($0.value) == token }) {
        resolved.append((existing.key, token))
        continue
      }

      let tokenId = "\(tokenIdPrefix)\(UUID().uuidString.lowercased())"
      guard let encoded = encode(token) else {
        continue
      }

      registry[tokenId] = encoded
      resolved.append((tokenId, token))
    }

    saveRegistry(registry)
    return resolved.sorted { $0.tokenId < $1.tokenId }
  }

  static func token(for tokenId: String, in selection: FamilyActivitySelection) -> ApplicationToken? {
    guard let stored = storedToken(for: tokenId) else {
      return nil
    }

    return selection.applicationTokens.first { $0 == stored } ?? stored
  }

  static func tokenId(for token: ApplicationToken, in selection: FamilyActivitySelection) -> String? {
    _ = selection
    return loadRegistry().first { decode($0.value) == token }?.key
  }

  private static func storedToken(for tokenId: String) -> ApplicationToken? {
    guard let encoded = loadRegistry()[tokenId] else {
      return nil
    }

    return decode(encoded)
  }

  private static func loadRegistry() -> [String: String] {
    KeeptAppGroup.defaults?.dictionary(forKey: KeeptAppGroup.StorageKey.tokenIdentity) as? [String: String] ?? [:]
  }

  private static func saveRegistry(_ registry: [String: String]) {
    KeeptAppGroup.defaults?.set(registry, forKey: KeeptAppGroup.StorageKey.tokenIdentity)
  }

  private static func encode(_ token: ApplicationToken) -> String? {
    guard let data = try? JSONEncoder().encode(token) else {
      return nil
    }

    return data.base64EncodedString()
  }

  private static func decode(_ encoded: String) -> ApplicationToken? {
    guard let data = Data(base64Encoded: encoded) else {
      return nil
    }

    return try? JSONDecoder().decode(ApplicationToken.self, from: data)
  }
}

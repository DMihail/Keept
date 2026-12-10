import Foundation
import Security

/// App Group + storage keys shared with JS (`source/store/persistSchema.ts`).
enum KeeptAppGroup {
  static let identifier = "group.com.keept.shared"

  enum StorageKey {
    static let iosTrackingSnapshot = "ios-tracking-snapshot-v2"
    static let familyActivitySelection = "ios-family-activity-selection-v1"
    static let tokenIdentity = "ios-token-identity-v1"
    static let usageReportGeneration = "ios-usage-report-generation-v1"
    static let monitoringEnabled = "ios-monitoring-enabled-v1"
    static let blockSnoozePrefix = "ios-block-snooze-"
    static let dailyWarningPrefix = "ios-daily-warning-"
    static let iosDailyUsage = "ios-daily-usage-v1"
    static let pendingLocalDayChange = "ios-pending-local-day-change-v1"
    static let lastLocalDayKey = "last-local-day-key-v1"
  }

  /// Screen Time authorization mode for Keept — self-control only.
  static let screenTimeAuthMode = "individual"

  static var defaults: UserDefaults? {
    UserDefaults(suiteName: identifier)
  }
}

/// Device-bound AES-128 key for the JS `keept-storage` MMKV file. The key stays in the app Keychain.
@objc(KeeptMmkvKeychain)
final class KeeptMmkvKeychain: NSObject {
  private static let service = "com.keept.mmkv"
  private static let keyAccount = "encryption-key"
  private static let markerAccount = "encrypted"
  private static let keyLength = 16
  private static let alphabet = Array("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789")

  @objc static func encryptionKey() -> String {
    if let existing = read(account: keyAccount), existing.count == keyLength {
      return existing
    }

    if isEncrypted() {
      preconditionFailure("keept-storage is encrypted but the device key is missing")
    }

    let created = generateKey()
    write(account: keyAccount, value: created)
    return created
  }

  @objc static func isEncrypted() -> Bool {
    read(account: markerAccount) == "1"
  }

  @objc static func markEncrypted() {
    write(account: markerAccount, value: "1")
  }

  private static func generateKey() -> String {
    var bytes = [UInt8](repeating: 0, count: keyLength)
    let status = bytes.withUnsafeMutableBytes { buffer in
      SecRandomCopyBytes(kSecRandomDefault, buffer.count, buffer.baseAddress!)
    }
    if status != errSecSuccess {
      for index in bytes.indices {
        bytes[index] = UInt8.random(in: 0...UInt8.max)
      }
    }

    return String(bytes.map { alphabet[Int($0) % alphabet.count] })
  }

  private static func read(account: String) -> String? {
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: account,
      kSecReturnData as String: true,
      kSecMatchLimit as String: kSecMatchLimitOne,
    ]

    var item: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &item)
    guard status == errSecSuccess, let data = item as? Data, let value = String(data: data, encoding: .utf8) else {
      return nil
    }

    return value
  }

  private static func write(account: String, value: String) {
    let encoded = Data(value.utf8)
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: account,
      kSecAttrSynchronizable as String: false,
    ]
    let attributes: [String: Any] = [
      kSecValueData as String: encoded,
      kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
    ]

    let updateStatus = SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
    if updateStatus == errSecSuccess {
      return
    }

    var addQuery = query
    addQuery[kSecValueData as String] = encoded
    addQuery[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
    let addStatus = SecItemAdd(addQuery as CFDictionary, nil)
    if addStatus != errSecSuccess && addStatus != errSecDuplicateItem {
      preconditionFailure("Unable to store the MMKV encryption key (\(addStatus))")
    }
  }
}

import DeviceActivity
import FamilyControls
import Foundation

enum KeeptMonitoringScheduler {
  enum StartFailure: Error {
    case unauthorized
    case missingSnapshot
    case noTrackedApps
    case scheduleFailed
  }

  private static let center = DeviceActivityCenter()
  private static var appliedSignature: String?

  static var isRunning: Bool {
    !monitoredActivities.isEmpty
  }

  @discardableResult
  static func start() throws -> Bool {
    guard AuthorizationCenter.shared.authorizationStatus == .approved else {
      throw StartFailure.unauthorized
    }

    guard let snapshot = IosTrackingSnapshotStore.read() else {
      throw StartFailure.missingSnapshot
    }

    let selection = IosFamilyActivitySelectionStore.load()
    let events = buildEvents(snapshot: snapshot, selection: selection)

    guard !events.isEmpty else {
      throw StartFailure.noTrackedApps
    }

    let signature = eventSignature(snapshot)
    if isRunning, signature == appliedSignature {
      reapplyShields(snapshot: snapshot, selection: selection)
      return true
    }

    let shards = shard(events)
    if !monitoredActivities.isEmpty {
      center.stopMonitoring(monitoredActivities)
    }

    do {
      for (index, shardEvents) in shards.enumerated() {
        try center.startMonitoring(KeeptMonitoringNames.activity(shard: index), during: daySchedule, events: shardEvents)
      }
    } catch {
      throw StartFailure.scheduleFailed
    }

    appliedSignature = signature
    KeeptMonitoringStateStore.setEnabled(true)
    emitMonitorState(isRunning: true)
    reapplyShields(snapshot: snapshot, selection: selection)
    return true
  }

  static func stop() {
    let activities = monitoredActivities
    if !activities.isEmpty {
      center.stopMonitoring(activities)
    }

    appliedSignature = nil
    IosShieldStore.clearAll()
    KeeptMonitoringStateStore.setEnabled(false)
    emitMonitorState(isRunning: false)
  }

  static func rescheduleIfRunning() {
    guard isRunning else {
      return
    }

    do {
      try start()
    } catch {
      appliedSignature = nil
    }
  }

  private static var monitoredActivities: [DeviceActivityName] {
    center.activities.filter { KeeptMonitoringNames.isKeeptActivity($0) }
  }

  /// Covers the calendar day. The next repeat starts at midnight, where `intervalDidStart` rolls the day.
  private static let daySchedule = DeviceActivitySchedule(
    intervalStart: DateComponents(hour: 0, minute: 0, second: 0),
    intervalEnd: DateComponents(hour: 23, minute: 59, second: 59),
    repeats: true
  )

  private static func emitMonitorState(isRunning: Bool) {
    KeeptTurboModuleEventDispatchers.emitMonitorServiceState(isRunning: isRunning)
  }

  private static func buildEvents(
    snapshot: IosTrackingSnapshot,
    selection: FamilyActivitySelection
  ) -> [DeviceActivityEvent.Name: DeviceActivityEvent] {
    var events: [DeviceActivityEvent.Name: DeviceActivityEvent] = [:]

    for tokenId in snapshot.trackedAppTokenIds {
      guard
        let token = IosTokenCatalog.token(for: tokenId, in: selection),
        let limits = snapshot.limitsByTokenId[tokenId]
      else {
        continue
      }

      let warningMinutes = max(1, limits.warningMinutes)
      let hardBlockMinutes = max(warningMinutes, limits.hardBlockMinutes)

      events[KeeptMonitoringNames.warningEvent(for: tokenId)] = DeviceActivityEvent(
        applications: Set([token]),
        threshold: threshold(minutes: warningMinutes)
      )
      events[KeeptMonitoringNames.blockEvent(for: tokenId)] = DeviceActivityEvent(
        applications: Set([token]),
        threshold: threshold(minutes: hardBlockMinutes)
      )
    }

    return events
  }

  private static func threshold(minutes: Int) -> DateComponents {
    let total = max(1, minutes)
    return DateComponents(hour: total / 60, minute: total % 60)
  }

  private static func shard(
    _ events: [DeviceActivityEvent.Name: DeviceActivityEvent]
  ) -> [[DeviceActivityEvent.Name: DeviceActivityEvent]] {
    let pairs = events.sorted { $0.key.rawValue < $1.key.rawValue }
    let chunkSize = KeeptMonitoringNames.appsPerActivity * 2
    var shards: [[DeviceActivityEvent.Name: DeviceActivityEvent]] = []
    var index = 0

    while index < pairs.count {
      let end = min(index + chunkSize, pairs.count)
      var shard: [DeviceActivityEvent.Name: DeviceActivityEvent] = [:]
      for pair in pairs[index..<end] {
        shard[pair.key] = pair.value
      }
      shards.append(shard)
      index = end
    }

    return shards
  }

  private static func eventSignature(_ snapshot: IosTrackingSnapshot) -> String {
    snapshot.trackedAppTokenIds.sorted().map { tokenId in
      let limits = snapshot.limitsByTokenId[tokenId]
      let warning = limits?.warningMinutes ?? 0
      let block = limits?.hardBlockMinutes ?? 0
      let strict = limits?.strictMode ?? false
      return "\(tokenId):\(warning):\(block):\(strict)"
    }.joined(separator: "|")
  }

  private static func reapplyShields(snapshot: IosTrackingSnapshot, selection: FamilyActivitySelection) {
    var blocked: Set<ApplicationToken> = []

    for tokenId in snapshot.trackedAppTokenIds {
      guard
        let limits = snapshot.limitsByTokenId[tokenId],
        let token = IosTokenCatalog.token(for: tokenId, in: selection)
      else {
        continue
      }

      let usageMinutes = Int(IosDailyUsageStore.usageMs(for: tokenId) / 60_000)
      if usageMinutes >= limits.hardBlockMinutes {
        blocked.insert(token)
      }
    }

    IosShieldStore.replaceShields(with: blocked)
  }
}

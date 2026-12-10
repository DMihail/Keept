import FamilyControls
import SwiftUI
import UIKit

@MainActor
enum KeeptFamilyActivityPickerPresenter {
  typealias Completion = (Result<[[String: String]], Error>) -> Void

  private static var completion: Completion?
  private static let dismissWatcher = PickerDismissWatcher()

  static func present(_ onComplete: @escaping Completion) {
    if completion != nil {
      onComplete(.failure(PickerError.alreadyPresented))
      return
    }

    completion = onComplete

    guard let presenter = topViewController() else {
      onComplete(.failure(PickerError.missingPresenter))
      completion = nil
      return
    }

    let selection = IosFamilyActivitySelectionStore.load()
    let pickerView = FamilyActivityPickerSheet(
      selection: selection,
      onCancel: { dismiss(from: presenter, result: .failure(PickerError.cancelled)) },
      onDone: { updatedSelection in
        if !updatedSelection.categoryTokens.isEmpty || !updatedSelection.webDomainTokens.isEmpty {
          dismiss(from: presenter, result: .failure(PickerError.appsOnly))
          return
        }

        IosFamilyActivitySelectionStore.save(updatedSelection)
        let payload = SelectedAppsPayloadBuilder.build(from: updatedSelection)
        dismiss(from: presenter, result: .success(payload))
      },
    )

    let hostingController = UIHostingController(rootView: pickerView)
    hostingController.modalPresentationStyle = .formSheet
    dismissWatcher.onUserDismiss = {
      finish(.failure(PickerError.cancelled))
    }
    hostingController.presentationController?.delegate = dismissWatcher
    presenter.present(hostingController, animated: true)
    hostingController.presentationController?.delegate = dismissWatcher
  }

  private static func dismiss(from presenter: UIViewController, result: Result<[[String: String]], Error>) {
    presenter.dismiss(animated: true) {
      finish(result)
    }
  }

  private static func finish(_ result: Result<[[String: String]], Error>) {
    let callback = completion
    completion = nil
    callback?(result)
  }

  private static func topViewController() -> UIViewController? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let keyWindow = scenes.flatMap(\.windows).first { $0.isKeyWindow }
    var controller = keyWindow?.rootViewController

    while let presented = controller?.presentedViewController {
      controller = presented
    }

    return controller
  }

  enum PickerError: LocalizedError {
    case missingPresenter
    case cancelled
    case alreadyPresented
    case appsOnly

    var errorDescription: String? {
      switch self {
      case .missingPresenter:
        return "Unable to present the Screen Time app picker."
      case .cancelled:
        return "App picker cancelled."
      case .alreadyPresented:
        return "App picker is already open."
      case .appsOnly:
        return "Choose individual apps. Categories and websites can't be tracked."
      }
    }
  }
}

private final class PickerDismissWatcher: NSObject, UIAdaptivePresentationControllerDelegate {
  var onUserDismiss: (() -> Void)?

  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    onUserDismiss?()
  }
}

private struct FamilyActivityPickerSheet: View {
  @Environment(\.dismiss) private var dismiss
  @State private var selection: FamilyActivitySelection

  private let onCancel: () -> Void
  private let onDone: (FamilyActivitySelection) -> Void

  init(
    selection: FamilyActivitySelection,
    onCancel: @escaping () -> Void,
    onDone: @escaping (FamilyActivitySelection) -> Void
  ) {
    _selection = State(initialValue: selection)
    self.onCancel = onCancel
    self.onDone = onDone
  }

  var body: some View {
    NavigationStack {
      FamilyActivityPicker(selection: $selection)
        .navigationTitle("Choose Apps")
        .toolbar {
          ToolbarItem(placement: .cancellationAction) {
            Button("Cancel", action: onCancel)
          }
          ToolbarItem(placement: .confirmationAction) {
            Button("Done") {
              onDone(selection)
            }
          }
        }
    }
  }
}

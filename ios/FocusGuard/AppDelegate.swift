import Firebase
import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    FirebaseApp.configure()
    KeeptMmkvMigration.prepareForJavaScriptOpen()
    KeeptLocalDayChangeScheduler.registerBackgroundTasks()
    return true
  }
}

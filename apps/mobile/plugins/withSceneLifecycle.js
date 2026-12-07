/**
 * Tomatina — UIScene lifecycle for iOS 27 (see docs/decisions/0009).
 *
 * Apps linked against the iOS 27 SDK must adopt the UIScene lifecycle or
 * UIKit kills them at launch (SIGTRAP in
 * _UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption). Expo SDK
 * 54's AppDelegate template still creates its window in
 * didFinishLaunching, so we:
 *   1. declare a scene manifest in Info.plist pointing at SceneDelegate;
 *   2. append a SceneDelegate (same file, no Xcode project edits) that
 *      attaches the window Expo already created in didFinishLaunching to
 *      the scene (expo-dev-launcher fatalErrors if no window exists there),
 *      and forwards URLs / user activities to the AppDelegate so
 *      expo-dev-client deep links and RCTLinkingManager keep working.
 */
const { withAppDelegate, withInfoPlist } = require("@expo/config-plugins");

const MARK = "// tomatina-scene-lifecycle";

const SCENE_DELEGATE = `
${MARK}
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    UIApplication.tomatinaInstallOrientationFix()
    UIViewController.tomatinaInstallDeferBottomEdge()
    guard let windowScene = scene as? UIWindowScene,
          let appDelegate = UIApplication.shared.delegate as? AppDelegate,
          let window = appDelegate.window else { return }
    // Adopt the window Expo created in didFinishLaunching (expo-dev-client
    // needs it to exist there) instead of creating a second one.
    window.windowScene = windowScene
    window.frame = windowScene.coordinateSpace.bounds
    self.window = window
    window.makeKeyAndVisible()

    if let url = connectionOptions.urlContexts.first?.url {
      _ = appDelegate.application(UIApplication.shared, open: url, options: [:])
    }
    if let activity = connectionOptions.userActivities.first {
      _ = appDelegate.application(UIApplication.shared, continue: activity, restorationHandler: { _ in })
    }
  }

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    guard let appDelegate = UIApplication.shared.delegate as? AppDelegate else { return }
    for context in URLContexts {
      _ = appDelegate.application(UIApplication.shared, open: context.url, options: [:])
    }
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    guard let appDelegate = UIApplication.shared.delegate as? AppDelegate else { return }
    _ = appDelegate.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })
  }
}

// ViroKit (prebuilt) derives the AR camera transform from the deprecated
// UIApplication.statusBarOrientation, which is .unknown under the UIScene
// lifecycle: the camera feed renders rotated 90° and the world axes too.
// Fall back to the window scene's real orientation when it is unknown.
private var tomatinaOrientationLogged = false
extension UIApplication {
  @objc func tomatina_statusBarOrientation() -> UIInterfaceOrientation {
    // After the swap this calls the ORIGINAL implementation.
    let original = self.tomatina_statusBarOrientation()
    let sceneOrientation = connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .first?.interfaceOrientation ?? .portrait
    if !tomatinaOrientationLogged {
      tomatinaOrientationLogged = true
      NSLog("[tomatina] statusBarOrientation original=%d scene=%d", original.rawValue, sceneOrientation.rawValue)
    }
    return original == .unknown ? sceneOrientation : original
  }

  static func tomatinaInstallOrientationFix() {
    struct Once { static var done = false }
    guard !Once.done,
          let a = class_getInstanceMethod(UIApplication.self, NSSelectorFromString("statusBarOrientation")),
          let b = class_getInstanceMethod(UIApplication.self, #selector(UIApplication.tomatina_statusBarOrientation))
    else { return }
    Once.done = true
    method_exchangeImplementations(a, b)
  }
}

// The throw is an upward flick, which near the bottom edge triggers the iOS
// "go home" gesture (founder playtest). Like most games, defer the bottom
// edge: the first swipe only reveals the home bar, a second one leaves.
extension UIViewController {
  @objc func tomatina_preferredScreenEdgesDeferringSystemGestures() -> UIRectEdge {
    return .bottom
  }

  static func tomatinaInstallDeferBottomEdge() {
    struct Once { static var done = false }
    guard !Once.done,
          let a = class_getInstanceMethod(UIViewController.self, #selector(getter: UIViewController.preferredScreenEdgesDeferringSystemGestures)),
          let b = class_getInstanceMethod(UIViewController.self, #selector(UIViewController.tomatina_preferredScreenEdgesDeferringSystemGestures))
    else { return }
    Once.done = true
    method_exchangeImplementations(a, b)
  }
}
`;

function withSceneAppDelegate(config) {
  return withAppDelegate(config, (c) => {
    if (c.modResults.language !== "swift") {
      throw new Error("withSceneLifecycle: expected a Swift AppDelegate");
    }
    if (!c.modResults.contents.includes(MARK)) {
      c.modResults.contents += SCENE_DELEGATE;
    }
    return c;
  });
}

function withSceneManifest(config) {
  return withInfoPlist(config, (c) => {
    c.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: "Default Configuration",
            UISceneDelegateClassName: "$(PRODUCT_MODULE_NAME).SceneDelegate",
          },
        ],
      },
    };
    return c;
  });
}

module.exports = function withSceneLifecycle(config) {
  return withSceneManifest(withSceneAppDelegate(config));
};

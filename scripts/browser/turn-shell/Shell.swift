import UIKit
import WebKit

final class Page: UIViewController, WKScriptMessageHandler {
  var allowed: UIInterfaceOrientationMask = .portrait
  let web: WKWebView

  init() {
    let configuration = WKWebViewConfiguration()
    web = WKWebView(frame: .zero, configuration: configuration)
    super.init(nibName: nil, bundle: nil)
    let sampler = try! String(contentsOfFile: Bundle.main.path(forResource: "sampler", ofType: "txt")!, encoding: .utf8)
    web.configuration.userContentController.addUserScript(
      WKUserScript(source: sampler, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
    web.configuration.userContentController.add(self, name: "log")
  }
  required init?(coder: NSCoder) { fatalError() }

  override var supportedInterfaceOrientations: UIInterfaceOrientationMask { allowed }
  override func loadView() { view = web }
  override func viewDidLoad() {
    super.viewDidLoad()
    web.isInspectable = true
    web.isOpaque = true
    web.load(URLRequest(url: URL(string: ProcessInfo.processInfo.environment["PAGE_URL"]!)!))
    Task { await play() }
  }
  func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
    print("PAGE \(message.body)")
    fflush(stdout)
  }
  func mark(_ name: String) { print("MARK \(Date().timeIntervalSince1970 * 1000) \(name)"); fflush(stdout) }
  func wait(_ seconds: Double) async { try? await Task.sleep(nanoseconds: UInt64(seconds * 1e9)) }
  func turn(_ mask: UIInterfaceOrientationMask, _ name: String) async {
    allowed = mask
    setNeedsUpdateOfSupportedInterfaceOrientations()
    mark(name)
    view.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: mask)) { print("REFUSED \($0)") }
    await wait(3)
  }
  func play() async {
    await wait(15)
    let screens = try! String(contentsOfFile: Bundle.main.path(forResource: "screens", ofType: "txt")!, encoding: .utf8)
      .split(separator: "\n").map(String.init)
    for screen in screens {
      let result = try? await web.evaluateJavaScript(screen)
      mark("screen \(screen) -> \(String(describing: result))")
      await wait(4)
      await turn(.landscapeRight, "landscape")
      await turn(.portrait, "portrait")
    }
    mark("end")
  }
}

@main final class Shell: UIResponder, UIApplicationDelegate {
  func application(_ a: UIApplication, configurationForConnecting s: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
    let configuration = UISceneConfiguration(name: nil, sessionRole: s.role)
    configuration.delegateClass = Scene.self
    return configuration
  }
}

final class Scene: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?
  func scene(_ scene: UIScene, willConnectTo s: UISceneSession, options: UIScene.ConnectionOptions) {
    let window = UIWindow(windowScene: scene as! UIWindowScene)
    window.rootViewController = Page()
    window.makeKeyAndVisible()
    self.window = window
  }
}

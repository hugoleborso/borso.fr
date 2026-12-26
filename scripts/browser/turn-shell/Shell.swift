import ObjectiveC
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
    NotificationCenter.default.addObserver(forName: UIResponder.keyboardDidShowNotification, object: nil, queue: .main) { note in
      print("KEYBOARD \(note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] ?? "")")
    }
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
    await wait(2.5)
  }
  func measure() async -> String {
    let read = "JSON.stringify({ y: scrollY, view: [visualViewport.offsetTop, visualViewport.height, visualViewport.pageTop], root: document.getElementById('root').getBoundingClientRect().top, header: document.querySelector('header')?.getBoundingClientRect().top, nav: document.querySelector('nav')?.getBoundingClientRect().top, field: document.querySelector('input')?.getBoundingClientRect().top })"
    let page = try? await web.evaluateJavaScript(read)
    return "\(String(describing: page)) native \(web.scrollView.contentOffset) \(web.scrollView.adjustedContentInset)"
  }
  func allowFocusFromScript() {
    let name = sel_getUid("_elementDidFocus:userIsInteracting:blurPreviousNode:activityStateChanges:userObject:")
    guard let view = NSClassFromString("WKContentView"), let method = class_getInstanceMethod(view, name) else {
      print("NOFOCUS"); return
    }
    typealias Focus = @convention(c) (UnsafeRawPointer, Selector, UnsafeRawPointer, Bool, Bool, UInt, UnsafeRawPointer?) -> Void
    let original = unsafeBitCast(method_getImplementation(method), to: Focus.self)
    let block: @convention(block) (UnsafeRawPointer, UnsafeRawPointer, Bool, Bool, UInt, UnsafeRawPointer?) -> Void = {
      original($0, name, $1, true, $3, $4, $5)
    }
    method_setImplementation(method, imp_implementationWithBlock(block))
  }
  func play() async {
    let environment = ProcessInfo.processInfo.environment
    let styles = environment["PAGE_CSS"] ?? ""
    await wait(3)
    let add = "(() => { const s = document.createElement('style'); s.textContent = `\(styles)`; document.head.append(s) })()"
    _ = try? await web.evaluateJavaScript(add)
    let way = environment["PAGE_WAY"] ?? ""
    for tab in [0, 1, 2] {
      _ = try? await web.evaluateJavaScript("document.querySelectorAll('nav button')[\(tab)].click()")
      mark("screen \(way)-tab\(tab)")
      await wait(1.5)
      await turn(.landscapeRight, "landscape")
      await turn(.portrait, "portrait")
    }
    allowFocusFromScript()
    for round in 1...2 {
      mark("focus \(round) \(String(describing: try? await web.evaluateJavaScript("document.querySelector('input')?.focus(); document.activeElement.tagName")))")
      await wait(2.5)
      mark("open \(await measure())")
      web.endEditing(true)
      await wait(2)
      mark("closed \(await measure())")
    }
    _ = try? await web.evaluateJavaScript("const tall = document.createElement('div'); tall.style.cssText = 'height:3000px;flex:none'; document.querySelector('main').append(tall); (document.querySelector('[data-app-scroll]') ?? document.scrollingElement).scrollTop = 900")
    await wait(1)
    mark("screen \(way)-scrolled")
    await wait(1.5)
    await turn(.landscapeRight, "landscape")
    await turn(.portrait, "portrait")
    func dump(_ view: UIView) {
      if let scroll = view as? UIScrollView {
        print("SCROLLER \(type(of: scroll)) toTop \(scroll.scrollsToTop) offset \(scroll.contentOffset.y) content \(scroll.contentSize.height) frame \(scroll.frame.height)")
      }
      view.subviews.forEach(dump)
    }
    dump(web)
    _ = try? await web.evaluateJavaScript("(document.querySelector('[data-app-scroll]') ?? document.scrollingElement).scrollTop = 0; document.querySelector('header button').click()")
    mark("screen \(way)-sheet")
    await wait(1.5)
    await turn(.landscapeRight, "landscape")
    await turn(.portrait, "portrait")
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

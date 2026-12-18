import AppKit
import WebKit

let appID = "app.feather.tube"
let baseURL = URL(string: "https://\(appID)/")!
let probe = CommandLine.arguments.contains("--probe")
let signedHD = probe && CommandLine.arguments.contains("--retained") && CommandLine.arguments.contains("--signed-hd")
let loginStartURL = URL(string: "https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F")!

final class Host: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, NSWindowDelegate {
    var window: NSWindow!
    var view: WKWebView!
    var source = ""
    var normalFrame: NSRect?

    var workerWindow: NSWindow?
    var workerView: WKWebView?
    var workerSerial = 0

    var loginWindow: NSWindow?
    var loginView: WKWebView?

    private var browser: Browser?
    private var hiddenTabs = [Int: Browser]()
    private var lastCacheTrim: TimeInterval = -.infinity
    private func closeAllBrowsers() {
        closeBrowser()
        for tab in hiddenTabs.values { tab.close() }
        hiddenTabs.removeAll()
    }
    private let webSessions = WebSessions(temporary: probe)
    private lazy var facebookSessions = WebSessions(temporary: false)
    // Only the first Facebook tab of the explicit signed-in test can use the
    // app's main web profile. The shell, player and other tabs stay temporary.
    private func dataStore(_ ticket: Int, _ profile: String, url: URL? = nil) -> WKWebsiteDataStore? {
        if signedHD && ticket == 1 {
            guard profile == "main", url == nil || url?.absoluteString == "https://www.facebook.com/",
                  facebookSessions.persistent else { return nil }
            return facebookSessions.store(for: profile)
        }
        return webSessions.store(for: profile)
    }
    private func closeBrowser() {
        browser?.close()
        browser = nil
    }
    // Keep the player attached while tab content comes and goes above it.
    private func attachShell() {
        let container = NSView(frame: window.contentLayoutRect)
        window.contentView = container
        view.frame = container.bounds
        view.autoresizingMask = [.width, .height]
        container.addSubview(view)
        window.makeFirstResponder(view)
    }
    private func resetShell(_ initial: String) {
        closeAllBrowsers()
        closeWorker()
        closeLogin()
        let cfg = view.configuration
        view.navigationDelegate = nil
        view.uiDelegate = nil
        view.stopLoading()
        window.contentView = nil
        view = nil
        installView(cfg)
        attachShell()
        view.loadHTMLString(initial, baseURL: baseURL)
    }
    private func webCommand(_ message: String) {
        let parts = message.split(separator: ":", maxSplits: 3)
        guard parts.count >= 3, let ticket = Int(parts[1]), ticket > 0 else { return }
        if parts[2] == "close" { closeAllBrowsers(); return }
        if parts[2] == "forget" { hiddenTabs.removeValue(forKey: ticket)?.close(); return }
        let mode = parts[2].split(separator:"+")
        if mode.first == "resume" {
            guard browser == nil, mode.count >= 2, let tab = hiddenTabs[ticket],
                  tab.page.configuration.websiteDataStore === dataStore(ticket, String(mode[1])) else {
                view.evaluateJavaScript("webState(\(ticket),'',false,false,'error')")
                return
            }
            closeWorker()
            closeLogin()
            browser = hiddenTabs.removeValue(forKey: ticket)
            tab.setForeground(true)
            return
        }
        if let base = mode.first, ["go","goRaw"].contains(base), parts.count == 4 {
            guard let url = URL(string:String(parts[3])), Browser.allowed(url),
                  mode.count >= 2, let store = dataStore(ticket, String(mode[1]), url: url) else { return }
            closeWorker()
            closeLogin()
            if browser?.session != ticket || browser?.page.configuration.websiteDataStore !== store {
                closeBrowser()
                if mode.contains("ultra") && mode.contains("idle") {
                    WebSessions.trim(view.configuration.websiteDataStore)
                }
                // Bound resource-cache growth as new pages accumulate. Merely
                // switching between retained tabs never triggers a cache purge.
                let now = ProcessInfo.processInfo.systemUptime
                if mode.contains("ultra"), hiddenTabs.count >= 4, now - lastCacheTrim >= 15,
                   !(probe && CommandLine.arguments.contains("--attached")) {
                    lastCacheTrim = now
                    WebSessions.trim(store)
                }
                browser = Browser(session:ticket, shell:view, store:store, filter:!base.hasSuffix("Raw"), mobile:mode.contains("mobile"), saver:mode.contains("save"), ultra:mode.contains("ultra"), github:mode.contains("github") && url.host == "github.com")
            }
            browser?.navigate(url)
            return
        }
        guard let active = browser, active.session == ticket else { return }
        switch parts[2] {
        case "fbCheck":
            active.page.evaluateJavaScript("!!document.querySelector('video')", in:nil, in:.defaultClient) { [weak active] result in
                if case .success(let found as Bool) = result, !found { active?.report("fbMissing") }
            }
        case "capture": active.readOffset(test:false)
        case "measure" where probe: active.readOffset(test:true)
        case "document" where probe:
            guard let file = Bundle.main.url(forResource: "document", withExtension: "js"),
                  let js = try? String(contentsOf: file, encoding: .utf8) else { return }
            active.page.evaluateJavaScript(js, in:nil, in:.defaultClient) { [weak self] result in
                guard case .success(let values as [NSNumber]) = result,
                      self?.browser?.session == ticket else { return }
                self?.view.callAsyncJavaScript("benchDocument(ticket,values)",
                    arguments:["ticket":ticket,"values":values], in:nil, in:.page, completionHandler:nil)
            }
        case "restore":
            if parts.count == 4, let y = Int(parts[3]), (0...50000000).contains(y) {
                active.restore(y)
            }
        case "lite":
            guard parts.count == 4, let serial = UInt32(parts[3]) else { return }
            active.readPlaybackTime(serial)
        case "hold":
            active.setForeground(false)
            hiddenTabs[ticket] = active
            browser = nil
        case "sleep": closeBrowser()
        case "back": active.page.goBack()
        case "forward": active.page.goForward()
        case "reload": active.page.reload()
        default: break
        }
    }

    func floating(_ on: Bool) {
        if on, normalFrame == nil {
            if window.styleMask.contains(.fullScreen) {
                view.evaluateJavaScript("setFloat(false);statusText('Thoát toàn màn hình trước khi bật cửa sổ nổi.')")
                return
            }
            normalFrame = window.frame
            let screen = window.screen?.visibleFrame ?? window.frame
            window.styleMask.insert(.fullSizeContentView)
            window.titlebarAppearsTransparent = true
            window.titleVisibility = .hidden
            for btn: NSWindow.ButtonType in [.closeButton, .miniaturizeButton, .zoomButton] {
                window.standardWindowButton(btn)?.isHidden = true
            }
            window.contentMinSize = NSSize(width: 320, height: 180)
            window.contentAspectRatio = NSSize(width: 16, height: 9)
            window.level = .floating
            window.collectionBehavior.insert([.canJoinAllSpaces, .fullScreenAuxiliary])
            window.setContentSize(NSSize(width: 480, height: 270))
            window.setFrameOrigin(NSPoint(x: screen.maxX - window.frame.width - 20, y: screen.minY + 22))
        } else if !on, let saved = normalFrame {
            normalFrame = nil
            window.level = .normal
            window.collectionBehavior.remove([.canJoinAllSpaces, .fullScreenAuxiliary])
            window.styleMask.remove(.fullSizeContentView)
            window.titlebarAppearsTransparent = false
            window.titleVisibility = .visible
            for btn: NSWindow.ButtonType in [.closeButton, .miniaturizeButton, .zoomButton] {
                window.standardWindowButton(btn)?.isHidden = false
            }
            window.resizeIncrements = NSSize(width: 1, height: 1)
            window.contentMinSize = NSSize(width: 550, height: 410)
            window.setFrame(saved, display: true)
        }
    }

    private func makeYouTubeConfig() -> WKWebViewConfiguration {
        let cfg = WKWebViewConfiguration()
        if #available(macOS 14.0, *) { cfg.preferences.inactiveSchedulingPolicy = .none }
        cfg.websiteDataStore = probe ? .nonPersistent() : .default()
        cfg.mediaTypesRequiringUserActionForPlayback = .all
        let code = try! String(contentsOf: Bundle.main.url(forResource: "search", withExtension: "js")!, encoding: .utf8)
        let world = WKContentWorld.world(name: "ResultSelection")
        cfg.userContentController.add(self, contentWorld: world, name: "selection")
        cfg.userContentController.addUserScript(WKUserScript(source: code, injectionTime: .atDocumentStart, forMainFrameOnly: true, in: world))
        return cfg
    }

    private func closeWorker() {
        workerSerial += 1
        workerView?.stopLoading()
        workerView?.navigationDelegate = nil
        workerWindow?.contentView = nil
        workerWindow?.close()
        workerView = nil
        workerWindow = nil
    }

    private func closeLogin() {
        loginView?.stopLoading()
        loginView?.navigationDelegate = nil
        loginWindow?.contentView = nil
        loginWindow?.close()
        loginView = nil
        loginWindow = nil
    }

    private func openWorker(_ dest: URL) {
        closeWorker()
        let ticket = workerSerial
        let cfg = makeYouTubeConfig()
        let browser = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 800), configuration: cfg)
        browser.navigationDelegate = self
        let panel = NSWindow(contentRect: NSRect(x: -4000, y: -4000, width: 1280, height: 800), styleMask: [.borderless], backing: .buffered, defer: false)
        panel.isReleasedWhenClosed = false
        panel.contentView = browser
        panel.delegate = self
        panel.orderOut(nil)
        workerWindow = panel
        workerView = browser

        DispatchQueue.main.asyncAfter(deadline: .now() + 20) { [weak self] in
            guard let self = self, self.workerSerial == ticket, self.workerView != nil else { return }
            self.closeWorker()
            self.view.evaluateJavaScript("receiveBatch('e30=')")
        }
        browser.load(URLRequest(url: dest))
    }

    private func openLogin() {
        closeWorker()
        if let existing = loginWindow {
            existing.makeKeyAndOrderFront(nil)
            return
        }
        let cfg = makeYouTubeConfig()
        let browser = WKWebView(frame: .zero, configuration: cfg)
        browser.navigationDelegate = self
        browser.uiDelegate = self
        let panel = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 920, height: 680), styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
        panel.title = "Đăng nhập YouTube · Feather Tube"
        panel.isReleasedWhenClosed = false
        panel.contentView = browser
        panel.delegate = self
        panel.center()
        panel.makeKeyAndOrderFront(nil)
        loginWindow = panel
        loginView = browser
        browser.load(URLRequest(url: loginStartURL))
    }

    private func logoutYouTube() {
        closeWorker()
        closeLogin()
        let store = WKWebsiteDataStore.default()
        let types = WKWebsiteDataStore.allWebsiteDataTypes()
        store.fetchDataRecords(ofTypes: types) { [weak self] records in
            let ytRecords = records.filter { rec in
                let d = rec.displayName.lowercased()
                return d.contains("youtube") || d.contains("google") || d.contains("gstatic") || d.contains("ytimg")
            }
            store.removeData(ofTypes: types, for: ytRecords) {
                DispatchQueue.main.async {
                    self?.view.evaluateJavaScript("onAuthChanged(false)")
                }
            }
        }
    }

    private func search(_ query: String) {
        guard let q = query.removingPercentEncoding, !q.isEmpty, q.count <= 180 else { return }
        var url = URLComponents(string: "https://www.youtube.com/results")!
        url.queryItems = [URLQueryItem(name: "search_query", value: q)]
        guard let dest = url.url else { return }
        openWorker(dest)
    }

    private func related(_ videoId: String) {
        guard videoId.utf8.count == 11, videoId.range(of: "^[a-zA-Z0-9_-]{11}$", options: .regularExpression) != nil else { return }
        var url = URLComponents(string: "https://www.youtube.com/watch")!
        url.queryItems = [URLQueryItem(name: "v", value: videoId)]
        guard let dest = url.url else { return }
        openWorker(dest)
    }

    private func isAuthHost(_ host: String) -> Bool {
        let h = host.lowercased()
        return h == "youtube.com" || h.hasSuffix(".youtube.com")
            || h == "google.com" || h.hasSuffix(".google.com")
            || h.hasSuffix(".gstatic.com")
            || h == "youtu.be"
    }

    func windowWillClose(_ notification: Notification) {
        if notification.object as? NSWindow === workerWindow {
            workerView?.stopLoading()
            workerView?.navigationDelegate = nil
            workerWindow?.contentView = nil
            workerView = nil
            workerWindow = nil
        } else if notification.object as? NSWindow === loginWindow {
            loginView?.stopLoading()
            loginView?.navigationDelegate = nil
            loginWindow?.contentView = nil
            loginView = nil
            loginWindow = nil
        } else if notification.object as? NSWindow === window {
            closeAllBrowsers()
            closeWorker()
            closeLogin()
        }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let menu = NSMenu()
        for (title, items) in [
            ("Feather Tube", [("Thoát Feather Tube", "terminate:", "q")]),
            ("Sửa", [("Hoàn tác", "undo:", "z"), ("Cắt", "cut:", "x"), ("Sao chép", "copy:", "c"), ("Dán", "paste:", "v"), ("Chọn tất cả", "selectAll:", "a")]),
            ("Cửa sổ", [("Thu nhỏ", "performMiniaturize:", "m"), ("Đóng", "performClose:", "w")])
        ] {
            let sub = NSMenu(title: title)
            menu.addItem(withTitle: title, action: nil, keyEquivalent: "").submenu = sub
            for (label, action, key) in items { sub.addItem(withTitle: label, action: Selector(action), keyEquivalent: key) }
        }
        NSApp.mainMenu = menu
        let cfg = WKWebViewConfiguration()
        cfg.userContentController.add(self, name: "unloadPlayer")
        cfg.userContentController.add(self, name: "controls")
        if !webSessions.persistent {
            cfg.userContentController.addUserScript(WKUserScript(
                source: "window.featherTemporaryWeb=true", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        if let embedURL = Bundle.main.url(forResource: "embed", withExtension: "js"),
           let embedCode = try? String(contentsOf: embedURL, encoding: .utf8) {
            cfg.userContentController.addUserScript(
                WKUserScript(source: embedCode, injectionTime: .atDocumentStart, forMainFrameOnly: false, in: WKContentWorld.world(name: "CleanEmbed"))
            )
        }
        if let bridgeURL = Bundle.main.url(forResource: "embed-bridge", withExtension: "js"),
           let bridgeCode = try? String(contentsOf: bridgeURL, encoding: .utf8) {
            cfg.userContentController.addUserScript(
                WKUserScript(source: bridgeCode, injectionTime: .atDocumentStart, forMainFrameOnly: false)
            )
        }
        // On supported WebKit versions, keep the player interpreter-only.
        #if compiler(>=6.3)
        if #available(macOS 26.5, *), !CommandLine.arguments.contains("--standard") {
            cfg.defaultWebpagePreferences.securityRestrictionMode = .maximizeCompatibility
        }
        #endif
        cfg.preferences.isElementFullscreenEnabled = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        if probe {
            if #available(macOS 14.0, *) { cfg.preferences.inactiveSchedulingPolicy = .none }
            cfg.websiteDataStore = .nonPersistent()
            let scripts = cfg.userContentController
            let world = WKContentWorld.world(name: "PlaybackCheck")
            scripts.add(self, contentWorld: world, name: "stats")
            let probeCode = try! String(contentsOf: Bundle.main.url(forResource: "probe", withExtension: "js")!, encoding: .utf8)
            scripts.addUserScript(WKUserScript(source: probeCode, injectionTime: .atDocumentEnd, forMainFrameOnly: false, in: world))
        }
        installView(cfg)
        let compact = CommandLine.arguments.contains("--compact")
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: compact ? 720 : 960, height: compact ? 480 : 620),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.delegate = self
        window.appearance = NSAppearance(named: .darkAqua)
        window.title = "Feather Tube 1.0.1"
        window.contentMinSize = NSSize(width: 550, height: 410)
        attachShell()
        window.center()
        if probe {
            window.title = signedHD ? "Feather Tube · Đo RAM · Facebook Cá nhân" : "Feather Tube 1.0.1 · Tự đo RAM · Phiên tạm"
            if CommandLine.arguments.contains("--web-test") {
                window.ignoresMouseEvents = true
                window.level = NSWindow.Level(rawValue: NSWindow.Level.normal.rawValue - 1)
            }
            window.orderBack(nil)
        } else {
            window.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
        }
        source = try! String(contentsOf: Bundle.main.url(forResource: "index", withExtension: "html")!, encoding: .utf8)
        var initial = source
        if probe, CommandLine.arguments.contains("--switch") {
            let script = try! String(contentsOf: Bundle.main.url(forResource: "switch", withExtension: "js")!, encoding: .utf8)
            initial += "<script>\(script)</script>"
        } else if probe, let id = CommandLine.arguments.last, id.range(of: "^[a-zA-Z0-9_-]{11}$", options: .regularExpression) != nil {
            let float = CommandLine.arguments.contains("--floating") ? "setFloat(true)" : ""
            initial += "<script>probeAutoLite('\(id)');\(float)</script>"
        }
        view.loadHTMLString(initial, baseURL: baseURL)
    }

    private func installView(_ cfg: WKWebViewConfiguration) {
        view = WKWebView(frame: .zero, configuration: cfg)
        view.navigationDelegate = self
        view.uiDelegate = self
        view.underPageBackgroundColor = .black
    }

    private func extractBatch(_ value: String) -> (signedIn: Bool, data: String)? {
        let signedIn: Bool
        let data: String
        if value.hasPrefix("list:1:") {
            signedIn = true
            data = String(value.dropFirst(7))
        } else if value.hasPrefix("list:0:") {
            signedIn = false
            data = String(value.dropFirst(7))
        } else if value.hasPrefix("list:") {
            signedIn = false
            data = String(value.dropFirst(5))
        } else {
            return nil
        }
        guard data.utf8.count <= 131072, Data(base64Encoded: data) != nil else { return nil }
        return (signedIn, data)
    }

    func userContentController(_ u: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.frameInfo.isMainFrame, let value = message.body as? String {
            if message.name == "controls", message.webView === view {
                if probe, value.hasPrefix("stats:"), value.utf8.count < 1024 {
                    print(String(value.dropFirst(6))); fflush(stdout); return
                }
                if value.hasPrefix("web:") { webCommand(value); return }
                if value == "sizeCompact" || value == "sizeNormal" {
                    guard normalFrame == nil, !window.styleMask.contains(.fullScreen) else { return }
                    let top = NSPoint(x:window.frame.minX, y:window.frame.maxY)
                    window.setContentSize(value == "sizeCompact" ? NSSize(width:720,height:480) : NSSize(width:960,height:620))
                    window.setFrameTopLeftPoint(top)
                    window.setFrame(window.constrainFrameRect(window.frame, to:window.screen), display:true)
                    return
                }
                if value == "float" || value == "restore" { floating(value == "float") }
                else if value == "drag", normalFrame != nil, let event = NSApp.currentEvent { window.performDrag(with: event) }
                else if value == "minimize" { window.miniaturize(nil) }
                else if value == "cancelSearch" { closeWorker() }
                else if value == "home" { openWorker(URL(string: "https://www.youtube.com/")!) }
                else if value == "login" { openLogin() }
                else if value == "logout" { logoutYouTube() }
                else if value.hasPrefix("search:") { search(String(value.dropFirst(7))) }
                else if value.hasPrefix("related:") { related(String(value.dropFirst(8))) }
                return
            }
            if message.name == "selection" {
                guard let batch = extractBatch(value) else { return }
                if message.webView === workerView, workerView != nil {
                    closeWorker()
                    view.evaluateJavaScript("receiveBatch('\(batch.data)')")
                    return
                }
                if message.webView === loginView, loginView != nil, batch.signedIn {
                    closeLogin()
                    window.makeKeyAndOrderFront(nil)
                    view.evaluateJavaScript("receiveBatch('\(batch.data)')")
                    return
                }
            }
        }
        if message.name == "unloadPlayer", message.frameInfo.isMainFrame, message.webView === view {
            resetShell(source)
            return
        }
        if probe, let line = message.body as? String { print(line); fflush(stdout) }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if webView === workerView {
            if action.targetFrame?.isMainFrame == false { decisionHandler(.allow); return }
            guard let url = action.request.url else { decisionHandler(.cancel); return }
            if url.absoluteString == "about:blank" { decisionHandler(.allow); return }
            if url.scheme == "https", let host = url.host, host == "www.youtube.com" || host == "consent.youtube.com" {
                decisionHandler(.allow); return
            }
            decisionHandler(.cancel); return
        }
        if webView === loginView {
            if action.targetFrame?.isMainFrame == false { decisionHandler(.allow); return }
            guard let url = action.request.url else { decisionHandler(.cancel); return }
            if url.absoluteString == "about:blank" { decisionHandler(.allow); return }
            if url.scheme == "https", let host = url.host, isAuthHost(host) {
                decisionHandler(.allow); return
            }
            decisionHandler(.cancel); return
        }
        if action.targetFrame?.isMainFrame == false || action.request.url == baseURL || action.request.url?.absoluteString == "about:blank" {
            decisionHandler(.allow)
            return
        }
        if let url = action.request.url, url.scheme == "https", let host = url.host,
           host == "youtube.com" || host.hasSuffix(".youtube.com") || host == "youtu.be",
           action.navigationType == .linkActivated || action.targetFrame == nil {
            NSWorkspace.shared.open(url)
        }
        decisionHandler(.cancel)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if webView === workerView { closeWorker(); return }
        if webView === loginView { closeLogin(); return }
        closeAllBrowsers()
        floating(false)
        webView.loadHTMLString(source, baseURL: baseURL)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

let app = NSApplication.shared
let host = Host()
app.delegate = host
app.setActivationPolicy(.regular)
app.run()

import AppKit
import WebKit

let appID = "app.feather.tube"
let baseURL = URL(string: "https://\(appID)/")!
let probe = CommandLine.arguments.contains("--probe")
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
        cfg.websiteDataStore = .default()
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
        if let embedURL = Bundle.main.url(forResource: "embed", withExtension: "js"),
           let embedCode = try? String(contentsOf: embedURL, encoding: .utf8) {
            cfg.userContentController.addUserScript(
                WKUserScript(source: embedCode, injectionTime: .atDocumentStart, forMainFrameOnly: false, in: WKContentWorld.world(name: "CleanEmbed"))
            )
        }
        if let bridgeURL = Bundle.main.url(forResource: "embed-bridge", withExtension: "js"),
           let bridgeCode = try? String(contentsOf: bridgeURL, encoding: .utf8) {
            cfg.userContentController.addUserScript(
                WKUserScript(source: bridgeCode, injectionTime: .atDocumentEnd, forMainFrameOnly: false)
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
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1100, height: 730),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.delegate = self
        window.appearance = NSAppearance(named: .darkAqua)
        window.title = "Feather Tube 0.3"
        window.contentMinSize = NSSize(width: 550, height: 410)
        window.contentView = view
        window.center()
        if probe {
            window.title = "Feather Tube · Đo RAM 60 phút"
            window.orderBack(nil)
        } else {
            window.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
        }
        source = try! String(contentsOf: Bundle.main.url(forResource: "index", withExtension: "html")!, encoding: .utf8)
        var initial = source
        if probe, let id = CommandLine.arguments.last, id.range(of: "^[a-zA-Z0-9_-]{11}$", options: .regularExpression) != nil {
            let float = CommandLine.arguments.contains("--floating") ? "setFloat(true)" : ""
            initial += "<script>openVideo({id:'\(id)',start:0},true);\(float)</script>"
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
            let cfg = view.configuration
            view.stopLoading()
            window.contentView = nil
            view = nil
            installView(cfg)
            window.contentView = view
            view.loadHTMLString(source, baseURL: baseURL)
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

import AppKit
import WebKit

// Use WebKit's native context menu. Only a trusted right click can populate
// this isolated-world value. The page never gets a host message handler.
private final class LinkWebView: WKWebView {
    static let rememberContextLink = WKUserScript(source: """
        window.addEventListener('contextmenu', event => {
          if (!event.isTrusted) return
          const link = event.composedPath().find(e => e instanceof HTMLAnchorElement && e.hasAttribute('href'))
          globalThis.featherContextLink = link && !link.hasAttribute('download') ? link.href : ''
        }, true)
        """, injectionTime: .atDocumentStart, forMainFrameOnly: true, in: .defaultClient)

    override func willOpenMenu(_ menu: NSMenu, with event: NSEvent) {
        super.willOpenMenu(menu, with: event)
        guard menu.items.contains(where: { $0.identifier?.rawValue.contains("CopyLink") == true }) else { return }
        let item = NSMenuItem(title: "Mở liên kết trong tab mới", action: #selector(openLink), keyEquivalent: "")
        item.target = self
        menu.insertItem(item, at: 0)
    }

    @objc private func openLink() {
        evaluateJavaScript("globalThis.featherContextLink || ''", in: nil, in: .defaultClient) { [weak self] result in
            guard let browser = self?.navigationDelegate as? Browser,
                  case .success(let text as String) = result, !text.isEmpty, let url = URL(string: text) else { return }
            browser.openTab(URLRequest(url: url))
        }
    }
}

// No YouTube scripts, application message handlers or persistent account store.
final class Browser: NSObject, WKNavigationDelegate, WKUIDelegate {
    let session: Int
    let page: WKWebView
    weak var shell: WKWebView?
    private var observations = [NSKeyValueObservation]()
    private var status = "loading"

    private var targetHost = ""

    // Only follow a clicked GET. A new load has navigation type .other, so
    // a downgrade redirect from the HTTPS retry cannot trigger another retry.
    static func secureLink(_ request: URLRequest) -> URL? {
        guard request.httpMethod == "GET", let url = request.url,
              var parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
              parts.scheme?.lowercased() == "http", parts.port == nil || parts.port == 80
        else { return nil }
        parts.scheme = "https"
        parts.port = nil
        return allowed(parts.url) ? parts.url : nil
    }

    static func allowed(_ url: URL?) -> Bool {
        guard let url, url.scheme?.lowercased() == "https",
              let host = url.host, !host.isEmpty, url.user == nil, url.password == nil,
              host.lowercased().trimmingCharacters(in: CharacterSet(charactersIn: ".")) != appID,
              url.absoluteString.utf8.count <= 8192 else { return false }
        return true
    }

    private static var compiled = [String:WKContentRuleList]()
    private var pending: URL?
    private var preparing = false
    private var failed = false

    private func installFilter(filter: Bool, saver: Bool) {
        let key = "FeatherWeb-1-\(filter)-\(saver)"
        if let rules = Self.compiled[key] {
            page.configuration.userContentController.add(rules)
            return
        }
        guard let file = Bundle.main.url(forResource: "filters", withExtension: "txt"),
              let text = try? String(contentsOf: file, encoding: .utf8) else { failed = true; return }
        var rules: [[String:Any]] = text.split(whereSeparator: { $0.isWhitespace }).map { domain in
            let host = String(domain).replacingOccurrences(of: ".", with: "[.]")
            return ["trigger":["url-filter":"^https?://([^/]+[.])?" + host + "[/:]"],"action":["type":"block"]]
        }
        if !filter { rules.removeAll() }
        if saver {
            rules.append(["trigger":["url-filter":"^https?://","resource-type":["image","font"]],"action":["type":"block"]])
        }
        guard let data = try? JSONSerialization.data(withJSONObject:rules),
              let json = String(data:data,encoding:.utf8), !rules.isEmpty else { failed = true; return }
        preparing = true
        WKContentRuleListStore.default().compileContentRuleList(forIdentifier:key,encodedContentRuleList:json) { [weak self] list, error in
            guard let self, self.shell != nil else { return }
            self.preparing = false
            guard let list else { self.failed = true; self.report("filterError"); return }
            Self.compiled[key] = list
            self.page.configuration.userContentController.add(list)
            if let url = self.pending { self.pending = nil; self.navigate(url) }
        }
    }

    func readOffset(test: Bool) {
        let url = page.url
        page.evaluateJavaScript("Math.round(Math.max(0,window.scrollY))", in:nil, in:.defaultClient) { [weak self] result in
            guard let self, let shell = self.shell else { return }
            var y = -1
            if self.page.url == url, case .success(let number as NSNumber) = result,
               (0...50000000).contains(number.intValue) { y = number.intValue }
            let callback = test ? "benchOffset" : "finishPark"
            shell.evaluateJavaScript("\(callback)(\(self.session),\(y))")
        }
    }

    func restore(_ y: Int) {
        guard let file = Bundle.main.url(forResource:"scroll",withExtension:"js"),
              let script = try? String(contentsOf:file,encoding:.utf8) else { return }
        page.evaluateJavaScript(script.replacingOccurrences(of:"__OFFSET__",with:String(y)),in:nil,in:.defaultClient,completionHandler:nil)
    }

    // Only read the timestamp on an explicit player handoff. No remote IPC.
    func readPlaybackTime(_ serial: UInt32) {
        let source = page.url
        let script = """
(()=>{
  if(document.querySelector('#movie_player.ad-showing'))return -1
  const v=document.querySelector('#movie_player video.html5-main-video, #movie_player video')
  return v && v.readyState>0 && Number.isFinite(v.duration) && !v.ended ? Math.floor(v.currentTime) : -1
})()
"""
        page.evaluateJavaScript(script, in:nil, in:.defaultClient) { [weak self] result in
            guard let self, self.page.url == source else { return }
            var seconds = -1
            if case .success(let number as NSNumber) = result,
               (0...604800).contains(number.intValue) { seconds = number.intValue }
            self.shell?.callAsyncJavaScript("finishLite(ticket,serial,seconds)",
                arguments:["ticket":self.session, "serial":serial, "seconds":seconds],
                in:nil, in:.page, completionHandler:nil)
        }
    }

    func navigate(_ url: URL) {
        if failed { report("filterError"); return }
        if preparing { pending = url; return }
        page.load(URLRequest(url:url))
    }

    init(session: Int, shell: WKWebView, store: WKWebsiteDataStore, music: Bool, filter: Bool, mobile: Bool, saver: Bool) {
        self.session = session
        self.shell = shell
        let config = WKWebViewConfiguration()
        #if compiler(>=6.3)
        if #available(macOS 26.5, *), !CommandLine.arguments.contains("--standard") {
            config.defaultWebpagePreferences.securityRestrictionMode = .maximizeCompatibility
        }
        #endif
        config.websiteDataStore = store
        config.mediaTypesRequiringUserActionForPlayback = .all
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        let rect = shell.bounds
        let inset: CGFloat = music ? 260 : 0
        config.userContentController.addUserScript(LinkWebView.rememberContextLink)
        page = LinkWebView(frame: NSRect(x: inset, y: 0, width: rect.width-inset, height: max(0,rect.height-112)), configuration: config)
        super.init()
        page.autoresizingMask = [.width, .height]
        page.navigationDelegate = self
        page.uiDelegate = self
        page.allowsBackForwardNavigationGestures = true
        // Give each WKWebView its own region. Web content cannot cover the address bar.
        let container = NSView(frame: rect)
        shell.window?.contentView = container
        shell.frame = music ? rect : NSRect(x: 0, y: rect.height-112, width: rect.width, height:112)
        shell.autoresizingMask = music ? [.width,.height] : [.width,.minYMargin]
        container.addSubview(shell)
        container.addSubview(page)
        if mobile { page.customUserAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" }
        if filter || saver { installFilter(filter:filter, saver:saver) }
        observations = [
            page.observe(\.url) { [weak self] _,_ in self?.report() },
            page.observe(\.canGoBack) { [weak self] _,_ in self?.report() },
            page.observe(\.canGoForward) { [weak self] _,_ in self?.report() }
        ]
    }

    func close() {
        observations.removeAll()
        page.navigationDelegate = nil
        page.uiDelegate = nil
        page.stopLoading()
        page.removeFromSuperview()
        if let shell, let window = shell.window {
            shell.removeFromSuperview()
            shell.autoresizingMask = [.width, .height]
            window.contentView = shell
            window.makeFirstResponder(shell)
        }
        shell = nil
    }

    func report(_ state: String? = nil, destination: URL? = nil) {
        if let state {
            status = state
            targetHost = destination?.host ?? ""
        }
        let address = Self.allowed(page.url) ? page.url!.absoluteString : ""
        shell?.callAsyncJavaScript("webState(ticket,addr,back,next,state,host)",
            arguments: ["ticket":session,"addr":address,"back":page.canGoBack,"next":page.canGoForward,"state":status,"host":targetHost],
            in: nil, in: .page, completionHandler: nil)
    }

    fileprivate func openTab(_ request: URLRequest) {
        let destination = Self.allowed(request.url) ? request.url : Self.secureLink(request)
        guard request.httpMethod == "GET", let destination else {
            report("blocked", destination: request.url)
            return
        }
        shell?.callAsyncJavaScript("openLinkTab(ticket,href)",
            arguments: ["ticket":session, "href":destination.absoluteString],
            in:nil, in:.page, completionHandler:nil)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.targetFrame?.isMainFrame == false {
            let scheme = action.request.url?.scheme ?? ""
            decisionHandler(["https","about","blob","data"].contains(scheme) ? .allow : .cancel)
            return
        }
        let destination = action.request.url
        guard !action.shouldPerformDownload else {
            decisionHandler(.cancel)
            report("unsupported", destination: destination)
            return
        }
        if action.navigationType == .linkActivated, action.modifierFlags.contains(.command) {
            decisionHandler(.cancel)
            openTab(action.request)
            return
        }
        guard Self.allowed(destination) else {
            decisionHandler(.cancel)
            if action.navigationType == .linkActivated, action.sourceFrame.isMainFrame,
               let secure = Self.secureLink(action.request) {
                page.load(URLRequest(url: secure))
            } else if action.targetFrame != nil || action.navigationType == .linkActivated {
                let http = destination?.scheme?.lowercased() == "http"
                report(http ? "insecure" : "blocked", destination: destination)
            }
            return
        }
        if action.targetFrame == nil {
            decisionHandler(.cancel)
            if action.navigationType == .linkActivated { page.load(action.request) }
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        let ok = !response.isForMainFrame || (response.canShowMIMEType && Self.allowed(response.response.url))
        decisionHandler(ok ? .allow : .cancel)
        if !ok {
            report(Self.allowed(response.response.url) ? "unsupported" : "blocked", destination: response.response.url)
        }
    }
    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) { report("loading") }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        report("ready")
        if probe, ["www.facebook.com","github.com","example.com"].contains(page.url?.host ?? "") {
            // Record limited evidence from the public test page, never content from normal browsing.
            let ticket = session
            webView.evaluateJavaScript("({host:location.hostname,siteOK:/^(GitHub|Facebook|Example Domain)/i.test(document.title),chars:document.body?.innerText.length||0,login:!!document.querySelector('input[type=password]')})",in:nil,in:.defaultClient) { result in
                if case .success(var value as [String:Any]) = result {
                    value["ticket"] = ticket
                    if let data = try? JSONSerialization.data(withJSONObject:value) {
                        print(String(decoding:data,as:UTF8.self)); fflush(stdout)
                    }
                }
            }
        }
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled {
            report("error", destination: (error as NSError).userInfo[NSURLErrorFailingURLErrorKey] as? URL)
        }
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        self.webView(webView, didFail: navigation, withError: error)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { report("error") }
}

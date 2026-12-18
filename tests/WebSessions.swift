// macOS 14+. Run write, read, and logout in separate processes in that order.
// Offline fixture with a synthetic origin, never a logged-in user profile.
import AppKit
import WebKit

let appID = "app.feather.tube.session-test"
let probe = false

@main struct WebSessionTests {
    @MainActor static func main() async {
        do { try await run() }
        catch { print("Failed",error); exit(1) }
    }
    @MainActor static func run() async throws {
        _ = NSApplication.shared
        guard #available(macOS 14.0, *) else {
            precondition(!WebSessions(temporary: false).persistent)
            print("Temporary store fallback OK")
            return
        }
        let phase = CommandLine.arguments.last!
        let sessions = WebSessions(temporary: false)
        let key = "9999999999901"
        let store = sessions.store(for: key)!
        precondition(store === sessions.store(for: key) && store.isPersistent)
        precondition(store.identifier != nil && store.identifier != WebSessions.identifier("main"))
        precondition(sessions.store(for: "../bad") == nil && sessions.store(for: "") == nil)
        let other = sessions.store(for: "9999999999902")!
        let temporary = WebSessions(temporary: true).store(for: key)!
        precondition(!temporary.isPersistent && other.identifier != store.identifier)
        let url = URL(string:"https://feather-session-check.invalid/")!
        let loggedIn = "document.cookie.includes('ft_check=example') && localStorage.getItem('check') === 'yes'"
        let empty = "!document.cookie.includes('ft_check=example') && localStorage.getItem('check') === null"
        func verify(_ data: WKWebsiteDataStore, _ js: String, _ label: String) async throws {
            let config = WKWebViewConfiguration()
            config.websiteDataStore = data
            let page = WKWebView(frame: NSRect(x:0, y:0, width:400, height:320), configuration:config)
            page.loadHTMLString("<meta http-equiv='Content-Security-Policy' content=\"default-src 'none'\"><title>fixture</title>", baseURL:url)
            for _ in 0..<100 {
                try await Task.sleep(nanoseconds: 50_000_000)
                if !page.isLoading && page.url == url { break }
            }
            guard page.url == url, !page.isLoading else { throw TestError.failed("offline page") }
            let ok = try await page.evaluateJavaScript(js)
            guard ok as? Bool == true else { throw TestError.failed(label) }
            print("OK", label)
        }
        // Exercise the actual WKUserScript in an isolated world. This HTML never
        // navigates to the network or touches the persistent Facebook store.
        if phase == "read" {
            let config = WKWebViewConfiguration()
            config.websiteDataStore = .nonPersistent()
            let code = try String(contentsOfFile:"ui/ultra.js", encoding:.utf8)
            config.userContentController.addUserScript(WKUserScript(source:code, injectionTime:.atDocumentStart, forMainFrameOnly:true, in:.defaultClient))
            let page = WKWebView(frame:NSRect(x:0, y:0, width:400, height:320),configuration:config)
            let origin = URL(string:"https://www.facebook.com/")!
            page.loadHTMLString("""
                <meta http-equiv="Content-Security-Policy" content="default-src 'none'">
                <div role="feed"><div role="article"><video id="post" preload="auto"></video></div></div>
                <div role="dialog"><video id="call" preload="auto"></video></div>
                """, baseURL:origin)
            for _ in 0..<100 {
                try await Task.sleep(nanoseconds:50_000_000)
                if !page.isLoading && page.url == origin { break }
            }
            let applied = try await page.evaluateJavaScript("""
                document.querySelector('#post').preload === 'none' &&
                document.querySelector('#call').preload === 'auto' &&
                (!CSS.supports('content-visibility','auto') || document.querySelector('[role=article]').style.contentVisibility === 'auto')
                """)
            guard applied as? Bool == true else { throw TestError.failed("Ultra feed") }
            print("OK offline feed, isolated world and dialog")

            let container = NSView(frame:NSRect(x:0,y:0,width:700,height:600))
            let shell = WKWebView(frame:container.bounds, configuration:config)
            container.addSubview(shell)
            let tab = Browser(session:1,shell:shell,store:temporary,filter:false,mobile:false,saver:false,ultra:true)
            let html = """
                <!doctype html>
                <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
                <textarea id="draft"></textarea>
                <div id="list" style="overflow:auto;height:80px"><div style="height:1500px"></div></div>
                <div style="height:3000px"></div>
                """
            tab.page.loadHTMLString(html,baseURL:url)
            for _ in 0..<100 {
                try await Task.sleep(nanoseconds:50_000_000)
                if !tab.page.isLoading && tab.page.url == url { break }
            }
            _ = try await tab.page.evaluateJavaScript("""
                document.getElementById('draft').value='unsent';
                document.getElementById('list').scrollTop=311;
                window.scrollTo(0,637);
                history.pushState({step:3}, '', '#details');
                window.savedLength=history.length;
                window.volatileValue=12345;
                """)
            for _ in 0..<10 {
                tab.setForeground(false)
                guard tab.page.isHidden, tab.page.superview == nil else { throw TestError.failed("detach idle tab") }
                shell.frame.size.width += 4
                try await Task.sleep(nanoseconds:30_000_000)
                tab.setForeground(true)
                guard tab.page.superview === container, tab.page.frame.width == shell.bounds.width,
                      tab.page.frame.height == shell.bounds.height - 112 else { throw TestError.failed("reattach resized tab") }
            }
            let preserved = try await tab.page.evaluateJavaScript("""
                document.getElementById('draft').value==='unsent' &&
                document.getElementById('list').scrollTop===311 && window.scrollY===637 &&
                history.length===window.savedLength && location.hash==='#details' && window.volatileValue===12345
                """)
            guard !tab.page.isHidden, preserved as? Bool == true else { throw TestError.failed("live tab state") }
            tab.close()
            guard tab.page.superview == nil else { throw TestError.failed("release tab") }
            print("OK ten detach/resize cycles preserve draft, nested scroll, window scroll, JS and history")
            let regular = Browser(session:2,shell:shell,store:temporary,filter:false,mobile:false,saver:false,ultra:false)
            regular.setForeground(false)
            guard regular.page.isHidden, regular.page.superview === container else { throw TestError.failed("normal tab visibility") }
            regular.setForeground(true)
            regular.close()
            print("OK disabling Ultra keeps the hidden tab attached")
        }
        switch phase {
        case "write":
            try await verify(store, """
                document.cookie = "ft_check=example; Secure; SameSite=Lax; Path=/; Max-Age=900";
                localStorage.setItem('check','yes');
                \(loggedIn)
                """, "write fixture")
            await withCheckedContinuation { continuation in
                WebSessions.trim(store) { continuation.resume() }
            }
            try await verify(store, loggedIn, "recreate web tab after Ultra memory trim")
        case "read":
            try await verify(store, "localStorage.getItem('check') === 'yes'", "local storage after restart")
            try await verify(store, loggedIn, "cookie after restart")
            try await verify(other, empty, "isolate second profile")
            try await verify(temporary, empty, "isolate benchmark")
            try await verify(store, """
                document.cookie = "ft_check=; Secure; SameSite=Lax; Path=/; Max-Age=0";
                localStorage.removeItem('check');
                \(empty)
                """, "site sign-out")
        case "logout":
            try await verify(store, empty, "sign-out survives restart")
        default:
            throw TestError.failed("expected write, read, or logout")
        }
        try await Task.sleep(nanoseconds: 5_000_000_000)
    }
    enum TestError: Error { case failed(String) }
}

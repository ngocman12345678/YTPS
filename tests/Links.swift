// swiftc mac/Browser.swift tests/Links.swift -o /tmp/feather-link-test && /tmp/feather-link-test
import Foundation

let appID = "app.feather.tube"
let probe = false
@main enum Links {
    static func main() {
        func upgrade(_ raw: String, method: String = "GET") -> String? {
            var request = URLRequest(url: URL(string: raw)!)
            request.httpMethod = method
            return Browser.secureLink(request)?.absoluteString
        }
        assert(upgrade("http://example.com:80/x%2Fy?q=a%2Bb&foo=1#abc") == "https://example.com/x%2Fy?q=a%2Bb&foo=1#abc")
        assert(upgrade("http://example.com/", method: "POST") == nil)
        for raw in ["http://app.feather.tube./", "http://user:secret@example.com/",
                    "http://example.com:8080/", "https://example.com/", "file:///tmp/a",
                    "javascript:alert(1)", "data:text/html,hello", "http://example.com/" + String(repeating: "a", count: 8192)] {
            assert(upgrade(raw) == nil)
        }
        assert(!Browser.allowed(URL(string: "http://example.com")))
        assert(Browser.allowed(URL(string: "https://example.com")))
        print("Link checks passed")
    }
}

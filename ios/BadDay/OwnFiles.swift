import WebKit

/// Answers requests for bad-day-app://app/ with the app's own files.
final class OwnFiles: NSObject, WKURLSchemeHandler {
    static let scheme = "bad-day-app"
    static let home = URL(string: "\(scheme)://app/index.html")!

    private let root = Bundle.main.resourceURL!.appendingPathComponent("web", isDirectory: true).standardizedFileURL

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let file = root.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let type = file.pathExtension == "js" ? "text/javascript" : "text/html"
        let headers = ["Content-Type": "\(type); charset=utf-8", "Content-Length": "\(data.count)"]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

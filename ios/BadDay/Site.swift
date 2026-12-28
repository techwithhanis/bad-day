import WebKit

/// One visit to the website being tested, in a web view that cannot reach the app.
final class Site: NSObject, WKNavigationDelegate, WKUIDelegate {
    let view: WKWebView
    private let onLoad: String?
    private var opened: ((String?) -> Void)?

    /// `opened` is called once: with nothing when the page has loaded, or with what went wrong.
    init(url: URL, dark: Bool, onLoad: String?, opened: @escaping (String?) -> Void) {
        let setup = WKWebViewConfiguration()
        setup.websiteDataStore = .nonPersistent()
        setup.allowsInlineMediaPlayback = true
        setup.mediaTypesRequiringUserActionForPlayback = .all
        view = WKWebView(frame: .zero, configuration: setup)
        self.onLoad = onLoad
        self.opened = opened
        super.init()
        // Websites see dark mode through the style of the view that shows them.
        view.overrideUserInterfaceStyle = dark ? .dark : .light
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.navigationDelegate = self
        view.uiDelegate = self
        view.allowsBackForwardNavigationGestures = true
        view.load(URLRequest(url: url))
        // Some sites never stop loading. Test what is there.
        DispatchQueue.main.asyncAfter(deadline: .now() + 45) { [weak self] in self?.finish(nil) }
    }

    func close() {
        opened = nil
        view.stopLoading()
        view.removeFromSuperview()
    }

    private func finish(_ problem: String?) {
        opened?(problem)
        opened = nil
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        if let onLoad { webView.evaluateJavaScript(onLoad + ";0", in: nil, in: .defaultClient) }
        finish(nil)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let code = (error as? URLError)?.code
        if code == .cancelled { return }
        finish(code == .cannotFindHost
            ? "No website was found at that address. Check the spelling and your connection."
            : "The website did not open: \(error.localizedDescription)")
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let scheme = action.request.url?.scheme?.lowercased() ?? ""
        decisionHandler(["http", "https", "about", "blob", "data"].contains(scheme) ? .allow : .cancel)
    }

    /// Links that ask for a new window open in this one.
    func webView(_ webView: WKWebView, createWebViewWith setup: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, ["http", "https"].contains(url.scheme) { webView.load(URLRequest(url: url)) }
        return nil
    }
}

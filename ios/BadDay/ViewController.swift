import UIKit
import WebKit

/// Two web views. `screen` shows our own interface from the app's files and is the only one that can
/// talk to this class. The website being tested sits behind it, in `Site`, and gets nothing.
final class ViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    private let stage = UIView()
    private let liveBar = UIStackView()
    private let liveName = UILabel()
    private var screen: WKWebView!
    private var site: Site?
    private var artist: Artist?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Sky")

        liveName.font = .preferredFont(forTextStyle: .headline)
        liveName.textColor = .black
        let done = UIButton(type: .system, primaryAction: UIAction(title: "Done") { [weak self] _ in self?.closeLive() })
        done.titleLabel?.font = .preferredFont(forTextStyle: .headline)
        done.tintColor = .black
        done.setContentHuggingPriority(.required, for: .horizontal)
        liveBar.addArrangedSubview(liveName)
        liveBar.addArrangedSubview(done)
        liveBar.isLayoutMarginsRelativeArrangement = true
        liveBar.directionalLayoutMargins = NSDirectionalEdgeInsets(top: 8, leading: 16, bottom: 8, trailing: 16)
        liveBar.isHidden = true

        let column = UIStackView(arrangedSubviews: [liveBar, stage])
        column.axis = .vertical
        column.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(column)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            column.topAnchor.constraint(equalTo: safe.topAnchor),
            column.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            column.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            column.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor),
        ])

        let setup = WKWebViewConfiguration()
        setup.setURLSchemeHandler(OwnFiles(), forURLScheme: OwnFiles.scheme)
        setup.userContentController.add(self, name: "phone")
        setup.userContentController.addUserScript(WKUserScript(
            source: "window.Phone = { draws: true, ask: (id, what, data) => webkit.messageHandlers.phone.postMessage({ id, what, data }) }",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        #if DEBUG
        // Show problems on the screen, where a tester or a UI test can read them.
        setup.userContentController.addUserScript(WKUserScript(
            source: """
            const show = (text) => document.documentElement.append(Object.assign(document.createElement('p'), { textContent: 'Problem: ' + text }));
            addEventListener('error', (e) => show(e.message || (e.target.src || e.target.href) + ' did not load'), true);
            addEventListener('unhandledrejection', (e) => show(e.reason));
            addEventListener('securitypolicyviolation', (e) => show(e.violatedDirective + ' blocked ' + e.blockedURI));
            """,
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        #endif
        screen = WKWebView(frame: .zero, configuration: setup)
        screen.isOpaque = false
        screen.backgroundColor = UIColor(named: "Sky")
        screen.scrollView.contentInsetAdjustmentBehavior = .never
        screen.navigationDelegate = self
        screen.uiDelegate = self
        fill(stage, with: screen)
        screen.load(URLRequest(url: OwnFiles.home))
    }

    private func fill(_ parent: UIView, with child: UIView, at index: Int = 0) {
        child.frame = parent.bounds
        child.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        parent.insertSubview(child, at: index)
    }

    // MARK: Answers to the screen

    private func quoted(_ text: String) -> String {
        let data = try? JSONEncoder().encode(text)
        return data.flatMap { String(data: $0, encoding: .utf8) } ?? "\"\""
    }

    /// The value is already JSON.
    private func answer(_ id: Int, _ json: String = "true") {
        screen.evaluateJavaScript("badDay.answer(\(id),\(json))")
    }

    private func fail(_ id: Int, _ message: String) {
        screen.evaluateJavaScript("badDay.fail(\(id),\(quoted(message)))")
    }

    // MARK: Requests from the screen

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame,
              let body = message.body as? [String: Any],
              let id = body["id"] as? Int, let what = body["what"] as? String,
              let json = body["data"] as? String,
              let with = try? JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any]
        else { return }

        switch what {
        case "ready":
            answer(id, "\"\"")
        case "open":
            open(id, with)
        case "run":
            guard let site, let script = with["script"] as? String else { return fail(id, "The page was closed.") }
            site.view.evaluateJavaScript("JSON.stringify(\(script))", in: nil, in: .defaultClient) { [weak self] result in
                self?.answer(id, (try? result.get()) as? String ?? "null")
            }
        case "shot":
            shoot(id)
        case "close":
            closeSite()
            answer(id)
        case "live":
            liveName.text = with["name"] as? String
            liveBar.isHidden = false
            screen.isHidden = true
            view.layoutIfNeeded()
            open(id, with)
        case "stopLive":
            closeLive()
            answer(id)
        case "share":
            share(id, with["html"] as? String ?? "")
        default:
            fail(id, "Unknown request.")
        }
    }

    private func open(_ id: Int, _ with: [String: Any]) {
        closeSite()
        guard let text = with["url"] as? String, let url = URL(string: text), ["http", "https"].contains(url.scheme) else {
            return fail(id, "That does not look like a website address.")
        }
        let next = Site(url: url, dark: with["dark"] as? Bool ?? false, onLoad: with["script"] as? String) { [weak self] problem in
            if let problem { self?.fail(id, problem) } else { self?.answer(id) }
        }
        site = next
        fill(stage, with: next.view)
    }

    private func closeSite() {
        site?.close()
        site = nil
    }

    private func closeLive() {
        liveBar.isHidden = true
        screen.isHidden = false
        closeSite()
        screen.evaluateJavaScript("badDay.liveClosed()")
    }

    private func shoot(_ id: Int) {
        guard let site else { return fail(id, "The page was closed.") }
        let how = WKSnapshotConfiguration()
        how.snapshotWidth = NSNumber(value: 780 / Double(traitCollection.displayScale))
        site.view.takeSnapshot(with: how) { [weak self] image, _ in
            guard let data = image?.jpegData(compressionQuality: 0.82) else { self?.fail(id, "The page could not be photographed."); return }
            self?.answer(id, "\"\(data.base64EncodedString())\"")
        }
    }

    private func share(_ id: Int, _ html: String) {
        artist = Artist(html: html, in: view) { [weak self] png in
            guard let self else { return }
            self.artist = nil
            let file = FileManager.default.temporaryDirectory.appendingPathComponent("bad-day.png")
            guard let png, (try? png.write(to: file)) != nil else { return self.fail(id, "The picture could not be made.") }
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = self.view
            self.present(sheet, animated: true) { self.answer(id) }
        }
    }

    // MARK: The screen stays on our own files. Other links open in the browser.

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let scheme = action.request.url?.scheme
        decisionHandler(scheme == OwnFiles.scheme || scheme == "about" ? .allow : .cancel)
    }

    func webView(_ webView: WKWebView, createWebViewWith setup: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }
}

/// Draws a page of HTML into a 1600 by 900 PNG.
private final class Artist: NSObject, WKNavigationDelegate {
    private let canvas = WKWebView(frame: CGRect(x: 0, y: 0, width: 1600, height: 900))
    private let cover = UIView()
    private let done: (Data?) -> Void

    init(html: String, in parent: UIView, done: @escaping (Data?) -> Void) {
        self.done = done
        super.init()
        canvas.navigationDelegate = self
        canvas.isUserInteractionEnabled = false
        canvas.scrollView.contentInsetAdjustmentBehavior = .never
        // It has to be on the screen to be drawn, so it sits at the back with a cover over it.
        cover.frame = parent.bounds
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        cover.backgroundColor = parent.backgroundColor
        parent.insertSubview(canvas, at: 0)
        parent.insertSubview(cover, aboveSubview: canvas)
        canvas.loadHTMLString(html.replacingOccurrences(of: "<meta charset", with: "<meta name=\"viewport\" content=\"width=1600\"><meta charset"), baseURL: nil)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // The pictures are inside the page, but they still need a moment to be drawn.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [self] in
            let how = WKSnapshotConfiguration()
            how.snapshotWidth = NSNumber(value: 1600 / Double(webView.traitCollection.displayScale))
            webView.takeSnapshot(with: how) { image, _ in
                self.canvas.removeFromSuperview()
                self.cover.removeFromSuperview()
                self.done(image?.pngData())
            }
        }
    }
}

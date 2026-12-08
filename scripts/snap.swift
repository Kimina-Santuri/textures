// snap <url> <width> <out.png> [maxHeight] [cssSelector|-] [script] — renders a page off-screen in WebKit (Safari engine) and saves a
// full-page PNG of that page only (nothing else on screen). Headless Brave hangs on this Mac, so use this for
// visual QA: swiftc -O scripts/snap.swift -o /private/tmp/snap, serve mockups/ on 127.0.0.1, then
// /private/tmp/snap "http://127.0.0.1:8198/index.html?look=night" 390 night-phone.png
import AppKit
import WebKit

let a = CommandLine.arguments
guard a.count >= 4, let url = URL(string: a[1]), let width = Double(a[2]) else {
    print("usage: snap <url> <width> <out.png> [maxHeight]"); exit(2)
}
let out = URL(fileURLWithPath: a[3])
let maxH = a.count > 4 ? Double(a[4]) ?? 5000 : 5000
// Optional: crop to one element (e.g. "#gallery").
let selector = a.count > 5 && a[5] != "-" ? a[5] : nil
// Optional: script to run first (e.g. click something to open a dialog).
let prelude = a.count > 6 ? a[6] : nil

final class Snapper: NSObject, WKNavigationDelegate {
    let web: WKWebView
    let window: NSWindow
    init(width: Double) {
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .nonPersistent()
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: width, height: 900), configuration: cfg)
        window = NSWindow(contentRect: NSRect(x: -20000, y: -20000, width: width, height: 900), styleMask: [.borderless], backing: .buffered, defer: false)
        super.init()
        window.contentView = web
        web.navigationDelegate = self
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // Let scripts render and fonts settle (and run the optional prelude).
        if let prelude { webView.evaluateJavaScript(prelude) { _, _ in } }
        // SNAP_WAIT (seconds, default 1.5): longer for remote pages, so lazy images can arrive.
        let wait = Double(ProcessInfo.processInfo.environment["SNAP_WAIT"] ?? "") ?? 1.5
        DispatchQueue.main.asyncAfter(deadline: .now() + wait) {
            webView.evaluateJavaScript("Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)") { h, _ in
                let height = min(max((h as? Double) ?? 900, 600), maxH)
                self.window.setContentSize(NSSize(width: webView.frame.width, height: height))
                webView.frame = NSRect(x: 0, y: 0, width: webView.frame.width, height: height)
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) {
                    let js = selector.map { "(() => { const r = document.querySelector(\($0.debugDescription))?.getBoundingClientRect(); return r ? [r.left, r.top + scrollY, r.width, r.height] : null })()" } ?? "null"
                    webView.evaluateJavaScript(js) { box, _ in
                    let c = WKSnapshotConfiguration()
                    if let b = box as? [Double], b.count == 4 { c.rect = NSRect(x: b[0], y: b[1], width: b[2], height: b[3]) }
                    else { c.rect = NSRect(x: 0, y: 0, width: webView.frame.width, height: height) }
                    webView.takeSnapshot(with: c) { image, error in
                        guard let image, let tiff = image.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
                              let png = rep.representation(using: .png, properties: [:]) else {
                            print("snapshot failed: \(error?.localizedDescription ?? "?")"); exit(1)
                        }
                        try? png.write(to: out)
                        print("ok \(Int(webView.frame.width))x\(Int(height)) \(out.lastPathComponent)")
                        exit(0)
                    }
                    }
                }
            }
        }
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { print("failed: \(error)"); exit(1) }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { print("failed: \(error)"); exit(1) }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let s = Snapper(width: width)
s.web.load(URLRequest(url: url))
DispatchQueue.main.asyncAfter(deadline: .now() + 25 + (Double(ProcessInfo.processInfo.environment["SNAP_WAIT"] ?? "") ?? 0)) { print("timeout"); exit(1) }
app.run()

import XCTest

/// Uses the app the way a person would. Needs the demo site: `python3 -m http.server 8000 --directory demo`.
final class BadDayUITests: XCTestCase {
    private let app = XCUIApplication()

    private func shot(_ name: String) {
        let picture = XCUIScreen.main.screenshot()
        let keep = XCTAttachment(screenshot: picture)
        keep.name = name
        keep.lifetime = .keepAlways
        add(keep)
        if let folder = ProcessInfo.processInfo.environment["SHOTS"] {
            try? picture.pngRepresentation.write(to: URL(fileURLWithPath: folder).appendingPathComponent("\(name).png"))
        }
    }

    private func text(_ start: String) -> XCUIElement {
        app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@", start)).firstMatch
    }

    func testABadDay() {
        continueAfterFailure = false
        app.launch()
        let address = app.webViews.textFields.firstMatch
        let ready = address.waitForExistence(timeout: 90)
        if !ready { shot("0-not-ready") }
        XCTAssertTrue(ready, "The screen never opened. \(app.debugDescription)")
        // A slow simulator can drop keys typed before its keyboard is up.
        let site = "localhost:8000/before.html"
        for _ in 0..<3 where (address.value as? String) != site {
            address.tap()
            _ = app.keyboards.firstMatch.waitForExistence(timeout: 10)
            let typed = (address.value as? String) ?? ""
            if typed.hasPrefix("local") { address.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: typed.count)) }
            address.typeText(site)
        }
        XCTAssertEqual(address.value as? String, site, "The address never reached the box.")
        shot("1-ready")

        app.webViews.buttons["Ruin it"].tap()
        let finished = text("Done.").waitForExistence(timeout: 120)
        if !finished { shot("2-not-finished") }
        XCTAssertTrue(finished, "The test never finished. \(app.webViews.staticTexts.allElementsBoundByIndex.prefix(12).map(\.label))")
        shot("2-result")

        // The fourth button belongs to the cracked screen.
        let live = app.webViews.buttons.matching(identifier: "Try it live")
        XCTAssertEqual(live.count, 6)
        live.element(boundBy: 3).tap()
        XCTAssertTrue(app.buttons["Done"].waitForExistence(timeout: 20))
        XCTAssertTrue(text("Plants that forgive you").waitForExistence(timeout: 20))
        sleep(2)
        shot("3-live")
        app.buttons["Done"].tap()

        let save = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Save picture'")).firstMatch
        XCTAssertTrue(save.waitForExistence(timeout: 10))
        for _ in 0..<15 where !save.isHittable { app.swipeUp() }
        shot("4-history")
        save.tap()
        XCTAssertTrue(app.otherElements["ActivityListView"].waitForExistence(timeout: 90))
        sleep(2)
        shot("5-share")
    }
}

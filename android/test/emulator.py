"""Uses the app on a running emulator the way a person would. Run by .github/workflows/android.yml."""
import http.server
import pathlib
import re
import subprocess
import threading
import time
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = ROOT / "android/build/shots"
SHOTS.mkdir(parents=True, exist_ok=True)
APP = "com.techwithhanish.badday"


def adb(*args):
    return subprocess.run(["adb", *args], check=True, capture_output=True, timeout=120).stdout


def shot(name):
    (SHOTS / f"{name}.png").write_bytes(adb("exec-out", "screencap", "-p"))


def nodes():
    for _ in range(3):
        try:
            adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
            return list(ET.fromstring(adb("exec-out", "cat", "/sdcard/ui.xml")).iter("node"))
        except (subprocess.CalledProcessError, ET.ParseError):
            time.sleep(2)
    return []


def words(node):
    return f'{node.get("text", "")} {node.get("content-desc", "")}'.strip()


def find(pattern, wait=60, dismiss=True):
    end = time.time() + wait
    seen = []
    while time.time() < end:
        seen = nodes()
        for node in seen:
            if re.search(pattern, words(node)):
                return node
        for node in seen:  # a slow emulator sometimes complains about its own launcher
            if dismiss and words(node) in ("Wait", "Close app"):
                tap(node)
        time.sleep(1)
    shot("failed")
    raise SystemExit(f"Never saw {pattern!r}. On screen: {[words(n) for n in seen if words(n)]}")


def tap(node):
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
    adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))


class Demo(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=str(ROOT / "demo"))

    def log_message(self, *args):
        pass


threading.Thread(target=http.server.ThreadingHTTPServer(("0.0.0.0", 8000), Demo).serve_forever, daemon=True).start()

print("Share a page to the app")
adb("shell", f"am start -W -a android.intent.action.SEND -t text/plain -n {APP}/.MainActivity --es android.intent.extra.TEXT 'Look: http://10.0.2.2:8000/before.html'")
find(r"10\.0\.2\.2:8000/before\.html")
shot("1-ready")

print("Test it")
tap(find(r"^Ruin it$"))
find(r"^Done\.", wait=120)
shot("2-result")
text = [words(n) for n in nodes()]
total = next(int(m.group(1)) for t in text if (m := re.match(r"^(\d+)", t)))
print("Score", total)
assert 15 <= total <= 65, text
assert any("give up here" in t or "in the office" in t for t in text), text

print("Try it live")
for _ in range(6):
    if any(words(n) == "Cracked screen" for n in nodes()):
        break
    adb("shell", "input", "swipe", "500", "1500", "500", "700", "300")
    time.sleep(1)
adb("shell", "input", "swipe", "500", "1500", "500", "900", "300")
time.sleep(1)
shot("3-cards")
buttons = [n for n in nodes() if words(n) == "Try it live"]
assert buttons, "no live button on screen"
tap(buttons[-1])
find(r"^Done$")
time.sleep(3)
shot("4-live")
adb("shell", "input", "keyevent", "BACK")
find(r"Try it live|Ruin it")

print("Save the picture")
for _ in range(14):
    if any("Save picture" in words(n) for n in nodes()):
        break
    adb("shell", "input", "swipe", "500", "1700", "500", "500", "200")
    time.sleep(1)
shot("5-history")
tap(find(r"Save picture", wait=10))
time.sleep(6)
shot("6-share")
saved = adb("shell", "ls", "-la", "/sdcard/Pictures/Bad\\ Day").decode()
print(saved)
assert ".png" in saved

log = adb("logcat", "-d").decode(errors="replace")
bad = [line for line in log.splitlines() if "FATAL EXCEPTION" in line or ("chromium" in line and "Uncaught" in line and "bad-day.invalid" in line)]
assert not bad, bad
print("All good")

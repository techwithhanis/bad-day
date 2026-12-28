// Old web views cannot run the app. Say so instead of showing an empty screen.
if (!Element.prototype.checkVisibility) {
  document.body.textContent = 'Bad Day needs a newer Android System WebView. Update it in the Play Store, then open Bad Day again.';
  document.body.style.cssText = 'font:18px/1.5 sans-serif;padding:32px 24px';
}

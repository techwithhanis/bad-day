// The toolbar button opens Bad Day with the current page already filled in.
chrome.action.onClicked.addListener((tab) => {
  const site = /^https?:/.test(tab.url || '') ? `?url=${encodeURIComponent(tab.url)}` : '';
  chrome.tabs.create({ url: `app.html${site}`, index: tab.index + 1 });
});

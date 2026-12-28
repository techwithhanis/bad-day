/** Only websites. The apps must not be a way to open files on this device. */
export function siteUrl(input) {
  const text = String(input || '').trim();
  if (!text) throw new Error('Type a website address first.');
  const local = /^(localhost|127\.|\[::1\])/.test(text);
  let url;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `${local ? 'http' : 'https'}://${text}`); } catch { throw new Error('That does not look like a website address.'); }
  if (!/^https?:$/.test(url.protocol)) throw new Error('Only http and https addresses work here.');
  return url.href;
}

/** Turn a browser error into a sentence. */
export const plain = (error) => {
  const m = String(error.message).split('\n')[0];
  if (/ERR_NAME_NOT_RESOLVED/.test(m)) return 'No website was found at that address. Check the spelling.';
  if (/ERR_CONNECTION_REFUSED/.test(m)) return 'Nothing is running at that address. Start your site and try again.';
  if (/ERR_INTERNET_DISCONNECTED/.test(m)) return 'This device is offline.';
  return m.replace(/^.*?: (net::)?/, '');
};


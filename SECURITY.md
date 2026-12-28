# Security

Please do not report security problems in a public issue. Use **Report a vulnerability** on the [Security tab](https://github.com/techwithhanis/bad-day/security), or contact us through [techwithhanish.com](https://techwithhanish.com) if that button is missing. Tell us what you did, what happened and which version you used.

Only the latest version gets fixes.

## What Bad Day protects against

- **Terminal app:** the local server listens on 127.0.0.1 only. Every request needs a random key and the right host name, so other websites cannot drive it. It opens `http` and `https` addresses only.
- **Chrome extension:** the debugger is attached only to the window the extension opens.
- **Android app:** the website being tested runs in its own web view with no access to the app or to files on the phone.
- **Reports:** text taken from tested pages is escaped.

Bad Day runs the scripts of the sites you test, as any browser does. Only test sites you trust.

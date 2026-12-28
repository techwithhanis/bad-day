package com.techwithhanish.badday;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.ContextThemeWrapper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Two web views. "screen" shows our own interface from the app's files and is the only one that
 * can talk to this class. "site" holds the website being tested, behind the screen, and gets nothing.
 */
public class MainActivity extends Activity {
    /** Not a real host. Every request for it is answered from the app's own files. */
    private static final String HOME = "bad-day.invalid";
    private static final Pattern LINK = Pattern.compile("https?://\\S+");

    private final Handler main = new Handler(Looper.getMainLooper());
    private FrameLayout stage;
    private LinearLayout liveBar;
    private TextView liveName;
    private WebView screen;
    private WebView site;
    private int visit;
    private boolean ready;
    private String shared = "";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(getColor(R.color.sky));
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
            } else {
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });

        int pad = Math.round(16 * getResources().getDisplayMetrics().density);
        liveBar = new LinearLayout(this);
        liveBar.setGravity(Gravity.CENTER_VERTICAL);
        liveBar.setPadding(pad, 0, pad / 2, 0);
        liveBar.setVisibility(View.GONE);
        liveName = new TextView(this);
        liveName.setTextSize(17);
        liveName.setTextColor(Color.rgb(20, 24, 27));
        liveBar.addView(liveName, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        Button done = new Button(this);
        done.setText("Done");
        done.setAllCaps(false);
        done.setOnClickListener(v -> closeLive());
        liveBar.addView(done);
        root.addView(liveBar);

        stage = new FrameLayout(this);
        root.addView(stage, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);

        screen = new WebView(this);
        screen.setBackgroundColor(getColor(R.color.sky));
        WebSettings s = screen.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        screen.addJavascriptInterface(new Bridge(), "Phone");
        screen.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return HOME.equals(request.getUrl().getHost()) ? ownFile(request.getUrl().getPath()) : null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (HOME.equals(request.getUrl().getHost())) return false;
                openOutside(request.getUrl());
                return true;
            }
        });
        stage.addView(screen, full());
        shared = sharedLink(getIntent());
        screen.loadUrl("https://" + HOME + "/index.html");

        if (android.os.Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::goBack);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        shared = sharedLink(intent);
        if (ready && !shared.isEmpty()) toScreen("badDay.shared(" + JSONObject.quote(shared) + ")");
    }

    @Override
    protected void onDestroy() {
        closeSite();
        screen.destroy();
        super.onDestroy();
    }

    /** For Android 10 to 12. Newer versions use the callback registered in onCreate. */
    @Override
    @SuppressLint("GestureBackNavigation")
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        goBack();
    }

    private void goBack() {
        if (liveBar.getVisibility() == View.VISIBLE) {
            if (site != null && site.canGoBack()) site.goBack();
            else closeLive();
            return;
        }
        screen.evaluateJavascript("window.badDay && badDay.back()", closed -> {
            if (!"true".equals(closed)) moveTaskToBack(true);
        });
    }

    private static String sharedLink(Intent intent) {
        String text = intent != null && Intent.ACTION_SEND.equals(intent.getAction()) ? intent.getStringExtra(Intent.EXTRA_TEXT) : null;
        Matcher m = LINK.matcher(text == null ? "" : text);
        return m.find() ? m.group() : "";
    }

    private static FrameLayout.LayoutParams full() {
        return new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
    }

    private WebResourceResponse ownFile(String path) {
        try {
            String type = path.endsWith(".js") ? "text/javascript" : path.endsWith(".html") ? "text/html" : "application/octet-stream";
            return new WebResourceResponse(type, "utf-8", getAssets().open(path.substring(1)));
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
        }
    }

    private void openOutside(Uri uri) {
        if (!"https".equals(uri.getScheme()) && !"http".equals(uri.getScheme())) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException ignored) {
            // No browser on this phone.
        }
    }

    private void toScreen(String script) {
        screen.evaluateJavascript(script, null);
    }

    /** Give the screen its answer. The value is already JSON. */
    private void answer(int id, String json) {
        toScreen("badDay.answer(" + id + "," + json + ")");
    }

    private void fail(int id, String message) {
        toScreen("badDay.fail(" + id + "," + JSONObject.quote(message) + ")");
    }

    private void closeSite() {
        visit++;
        if (site == null) return;
        stage.removeView(site);
        site.destroy();
        site = null;
    }

    private void closeLive() {
        liveBar.setVisibility(View.GONE);
        screen.setVisibility(View.VISIBLE);
        closeSite();
        toScreen("badDay.liveClosed()");
    }

    /** Load the website in a fresh web view behind the screen. */
    private void openSite(int id, String url, boolean dark, String onLoad) {
        closeSite();
        int now = visit;
        // Websites see dark mode through the theme of the view that shows them.
        Configuration look = new Configuration(getResources().getConfiguration());
        look.uiMode = (look.uiMode & ~Configuration.UI_MODE_NIGHT_MASK) | (dark ? Configuration.UI_MODE_NIGHT_YES : Configuration.UI_MODE_NIGHT_NO);
        ContextThemeWrapper themed = new ContextThemeWrapper(this, dark ? R.style.Dark : R.style.App);
        themed.applyOverrideConfiguration(look);
        site = new WebView(themed);
        WebSettings s = site.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(true);
        boolean[] answered = {false};
        Runnable loaded = () -> {
            if (now != visit || answered[0]) return;
            answered[0] = true;
            answer(id, "true");
        };
        site.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String scheme = request.getUrl().getScheme();
                return !"https".equals(scheme) && !"http".equals(scheme);
            }

            @Override
            public void onPageFinished(WebView view, String finished) {
                if (now != visit) return;
                if (!onLoad.isEmpty()) view.evaluateJavascript(onLoad, null);
                loaded.run();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (now != visit || answered[0] || !request.isForMainFrame()) return;
                answered[0] = true;
                fail(id, error.getErrorCode() == ERROR_HOST_LOOKUP ? "No website was found at that address. Check the spelling and your connection." : "The website did not open: " + error.getDescription());
            }
        });
        stage.addView(site, 0, full());
        site.loadUrl(url);
        // Some sites never stop loading. Test what is there.
        main.postDelayed(loaded, 45_000);
    }

    /** What our own interface can ask for. Calls arrive on a background thread. */
    private class Bridge {
        @JavascriptInterface
        public void ask(int id, String what, String json) {
            main.post(() -> {
                try {
                    handle(id, what, new JSONObject(json));
                } catch (JSONException | IOException | RuntimeException e) {
                    fail(id, "Something went wrong: " + e.getMessage());
                }
            });
        }
    }

    private void handle(int id, String what, JSONObject with) throws JSONException, IOException {
        switch (what) {
            case "ready":
                ready = true;
                answer(id, JSONObject.quote(shared));
                break;
            case "open":
                openSite(id, with.getString("url"), with.optBoolean("dark"), "");
                break;
            case "run":
                if (site == null) fail(id, "The page was closed.");
                else site.evaluateJavascript(with.getString("script"), value -> answer(id, value == null ? "null" : value));
                break;
            case "shot":
                answer(id, JSONObject.quote(shot()));
                break;
            case "close":
                closeSite();
                answer(id, "true");
                break;
            case "live":
                liveName.setText(with.getString("name"));
                openSite(id, with.getString("url"), with.optBoolean("dark"), with.getString("script"));
                liveBar.setVisibility(View.VISIBLE);
                screen.setVisibility(View.INVISIBLE);
                break;
            case "stopLive":
                closeLive();
                answer(id, "true");
                break;
            case "share":
                share(with.getString("png"));
                answer(id, "true");
                break;
            default:
                fail(id, "Unknown request.");
        }
    }

    private String shot() {
        if (site == null || site.getWidth() == 0) return "";
        float k = Math.min(1f, 780f / site.getWidth());
        Bitmap bitmap = Bitmap.createBitmap(Math.round(site.getWidth() * k), Math.round(site.getHeight() * k), Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        canvas.drawColor(Color.WHITE);
        canvas.scale(k, k);
        canvas.translate(-site.getScrollX(), -site.getScrollY());
        site.draw(canvas);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        bitmap.compress(Bitmap.CompressFormat.JPEG, 82, out);
        bitmap.recycle();
        return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    }

    /** Save the picture to the gallery, then offer to share it. */
    private void share(String png) throws IOException {
        ContentValues about = new ContentValues();
        about.put(MediaStore.Images.Media.DISPLAY_NAME, "bad-day-" + System.currentTimeMillis() + ".png");
        about.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
        about.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Bad Day");
        Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, about);
        if (uri == null) throw new IOException("the gallery refused the picture");
        try (OutputStream out = getContentResolver().openOutputStream(uri)) {
            if (out == null) throw new IOException("the gallery refused the picture");
            out.write(Base64.decode(png.substring(png.indexOf(',') + 1), Base64.DEFAULT));
        }
        Intent send = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivity(Intent.createChooser(send, "Share your bad day"));
    }
}

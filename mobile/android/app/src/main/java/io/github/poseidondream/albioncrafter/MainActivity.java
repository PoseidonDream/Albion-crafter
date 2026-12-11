package io.github.poseidondream.albioncrafter;

import android.os.Build;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

/**
 * Albion Crafter for Android. The app shows its own copy of the site's pages (bundled in the app, served at
 * https://albion-crafter/), so it never loads the website: its Tracker records and settings are its own, and every
 * page opens without a connection. Online, the pages still fetch market prices from the Albion Online Data Project
 * and item pictures from Albion's own site, like the website does.
 *
 * Security (see SECURITY.md, "Android app"): only the app's own pages load in its window; web links open in the
 * browser and every other kind of link is refused (AppPlugin.shouldOverrideLoad). The WebView can't read files or
 * other apps' content, has no location, can't open windows by itself, and can't be inspected in a release build.
 */
public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppPlugin.class);
        super.onCreate(savedInstanceState);
        harden(getBridge().getWebView());
        UpdateCheck.start(this);
    }

    /** Turns off what Capacitor's WebView allows by default but the pages never use. */
    static void harden(WebView web) {
        WebSettings s = web.getSettings();
        s.setAllowFileAccess(false);                       // no file:// pages or reads
        s.setAllowContentAccess(false);                    // no content:// (other apps' files)
        s.setGeolocationEnabled(false);                    // the pages never ask where you are
        s.setJavaScriptCanOpenWindowsAutomatically(false); // no pop-ups
        s.setSupportMultipleWindows(false);                // target=_blank goes through the link check below
        s.setMediaPlaybackRequiresUserGesture(true);       // nothing plays sound by itself
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSaveFormData(false);
        if (Build.VERSION.SDK_INT >= 26) s.setSafeBrowsingEnabled(true);
        if (!BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(false);
    }
}

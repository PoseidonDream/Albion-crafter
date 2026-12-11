package io.github.poseidondream.albioncrafter;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URL;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.net.ssl.HttpsURLConnection;

/**
 * New versions. The app's build number is the site's version (version.json), so a few seconds after the app opens
 * (at most once every 12 hours) it reads the site's version.json over HTTPS. When the site is newer, it offers the
 * download page; pressing Download opens it in the browser, and installing the new .apk over this one keeps your
 * records (it must be signed with the same key: see mobile/README.md). The answer is only read as a number:
 * nothing from it is shown, run or opened. Nothing is sent but the request itself.
 */
final class UpdateCheck {
    static final String VERSION_URL = "https://poseidondream.github.io/Albion-crafter/version.json";
    static final String DOWNLOAD_PAGE = "https://poseidondream.github.io/Albion-crafter/app.html#android";
    private static final long EVERY = 12L * 60 * 60 * 1000;
    private static final Pattern V = Pattern.compile("^\\s*\\{\\s*\"v\"\\s*:\\s*(\\d{1,6})\\s*\\}\\s*$");

    private UpdateCheck() {}

    static void start(Activity a) {
        if (BuildConfig.DEBUG) return;
        SharedPreferences p = a.getSharedPreferences("updates", Context.MODE_PRIVATE);
        long now = System.currentTimeMillis();
        if (now - p.getLong("checked", 0) < EVERY && p.getLong("checked", 0) <= now) return;
        Thread t = new Thread(() -> {
            try {
                Thread.sleep(5000);
                int latest = fetch();
                p.edit().putLong("checked", System.currentTimeMillis()).apply();
                if (latest <= BuildConfig.VERSION_CODE || latest == p.getInt("skipped", 0)) return;
                a.runOnUiThread(() -> offer(a, p, latest));
            } catch (Exception e) {
                /* offline: try again next time */
            }
        }, "update-check");
        t.setDaemon(true);
        t.start();
    }

    private static int fetch() throws Exception {
        HttpsURLConnection c = (HttpsURLConnection) new URL(VERSION_URL).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(8000);
        c.setInstanceFollowRedirects(false);
        c.setUseCaches(false);
        try {
            if (c.getResponseCode() != 200) return 0;
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[256];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    if (out.size() > 256) return 0;   // version.json is a few bytes
                }
                Matcher m = V.matcher(out.toString("UTF-8"));
                return m.matches() ? Integer.parseInt(m.group(1)) : 0;
            }
        } finally {
            c.disconnect();
        }
    }

    private static void offer(Activity a, SharedPreferences p, int latest) {
        if (a.isFinishing() || a.isDestroyed()) return;
        new AlertDialog.Builder(a)
            .setTitle(R.string.update_title)
            .setMessage(R.string.update_text)
            .setPositiveButton(R.string.update_download, (d, w) -> {
                try {
                    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(DOWNLOAD_PAGE));
                    i.addCategory(Intent.CATEGORY_BROWSABLE);
                    a.startActivity(i);
                } catch (ActivityNotFoundException e) {
                    /* no browser */
                }
            })
            .setNegativeButton(R.string.update_later, (d, w) -> p.edit().putInt("skipped", latest).apply())
            .show();
    }
}

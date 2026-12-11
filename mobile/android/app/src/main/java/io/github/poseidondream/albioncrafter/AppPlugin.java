package io.github.poseidondream.albioncrafter;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * The app's own native part, reached from the pages through Capacitor's bridge as Capacitor.Plugins.AlbionCrafter.
 *  - save(): the pages' downloads (Tracker backups, CSV lists, settings). A WebView ignores download links, so the
 *    page hands the text here and Android's own "save as" screen asks you where to put it. Nothing is written
 *    anywhere you didn't pick, and the app needs no storage permission.
 *  - Which links may open (shouldOverrideLoad): the app's own pages stay in the app, http(s) links open in your
 *    browser, and any other kind of link (intent:, file:, content:, javascript:, data:, …) is refused.
 */
@CapacitorPlugin(name = "AlbionCrafter")
public class AppPlugin extends Plugin {

    static final String HOST = "albion-crafter";
    static final int MAX_SAVE = 20 * 1024 * 1024;   // 20 MB of text: far above any backup the Tracker makes
    private static final Pattern NAME = Pattern.compile("^[\\w][\\w .()-]{0,99}\\.(json|csv|txt)$");
    private static final Pattern MIME = Pattern.compile("^(application/json|text/csv|text/plain)(;\\s*charset=utf-8)?$", Pattern.CASE_INSENSITIVE);

    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        String scheme = url.getScheme() == null ? "" : url.getScheme().toLowerCase(Locale.ROOT);
        if (scheme.equals("https") && HOST.equals(url.getHost()) && url.getPort() == -1) return null;   // own pages
        if (scheme.equals("https") || scheme.equals("http")) {
            openInBrowser(url);
            return true;
        }
        return true;   // everything else: refused
    }

    private void openInBrowser(Uri url) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, url);
            i.addCategory(Intent.CATEGORY_BROWSABLE);   // only apps that open web links, never a hidden component
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (ActivityNotFoundException e) {
            /* no browser: nothing opens */
        }
    }

    private String pendingText;

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "");
        String mime = call.getString("mime", "");
        String text = call.getString("text");
        if (!NAME.matcher(name).matches() || !MIME.matcher(mime).matches() || text == null || text.length() > MAX_SAVE) {
            call.reject("That file can't be saved.");
            return;
        }
        pendingText = text;
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType(mime.split(";")[0].toLowerCase(Locale.ROOT));
        i.putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, i, "saved");
    }

    @ActivityCallback
    private void saved(PluginCall call, ActivityResult result) {
        String text = pendingText;
        pendingText = null;
        if (call == null) return;
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null || text == null) {
            JSObject r = new JSObject();
            r.put("saved", false);
            call.resolve(r);
            return;
        }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            if (out == null) throw new java.io.IOException("no stream");
            out.write(text.getBytes(StandardCharsets.UTF_8));
            JSObject r = new JSObject();
            r.put("saved", true);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("The file couldn't be saved.");
        }
    }
}

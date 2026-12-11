// Security checks for the Android app (mobile/) and the repository, read from the source files, so a later change
// that weakens one fails the tests. The finished .apk is checked too, by tools/check-apk.mjs on GitHub.
// Run: node --test tools/test-android.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(root, p), 'utf8');
const M = 'mobile/android/app/src/main/';
const manifest = read(M + 'AndroidManifest.xml');
const java = name => read(M + 'java/io/github/poseidondream/albioncrafter/' + name);

test('manifest: one permission, no backups, HTTPS only, only the launcher screen open to other apps', () => {
  const perms = [...manifest.matchAll(/<uses-permission android:name="([^"]+)"\s*\/>/g)].map(m => m[1]);
  assert.deepEqual(perms, ['android.permission.INTERNET']);
  assert.match(manifest, /uses-permission android:name="com\.google\.android\.gms\.permission\.AD_ID" tools:node="remove"/);
  assert.match(manifest, /android:allowBackup="false"/);
  assert.match(manifest, /android:fullBackupContent="false"/);
  assert.match(manifest, /android:dataExtractionRules="@xml\/data_extraction_rules"/);
  assert.match(manifest, /android:networkSecurityConfig="@xml\/network_security_config"/);
  assert.match(manifest, /android:usesCleartextTraffic="false"/);
  assert.doesNotMatch(manifest, /android:debuggable="true"/);
  const exported = [...manifest.matchAll(/<(activity|service|receiver|provider)[^>]*?android:exported="true"/gs)];
  assert.equal(exported.length, 1);
  assert.match(exported[0][0], /android:name="\.MainActivity"/);
  assert.doesNotMatch(manifest.replace(/<receiver\s+android:name="[^"]+"\s+tools:node="remove" \/>/g, ''), /<(service|receiver)\b/);
  assert.match(manifest, /androidx\.profileinstaller\.ProfileInstallReceiver"\s+tools:node="remove"/);
});

test('network: no plain http, and no certificates a user or another app added', () => {
  const n = read(M + 'res/xml/network_security_config.xml');
  assert.match(n, /<base-config cleartextTrafficPermitted="false">/);
  assert.match(n, /<certificates src="system" \/>/);
  assert.doesNotMatch(n, /src="user"|<domain-config|<debug-overrides/);
});

test('nothing is copied to cloud backups or a new phone', () => {
  const d = read(M + 'res/xml/data_extraction_rules.xml');
  for (const part of ['cloud-backup', 'device-transfer']) {
    const block = d.split(`<${part}>`)[1].split(`</${part}>`)[0];
    for (const domain of ['root', 'file', 'database', 'sharedpref', 'external']) assert.match(block, new RegExp(`<exclude domain="${domain}" path="\\." />`));
    assert.doesNotMatch(block, /<include/);
  }
});

test('file sharing reaches only the app\'s own cache', () => {
  const f = read(M + 'res/xml/file_paths.xml');
  assert.doesNotMatch(f, /external-path|external-files-path|root-path|files-path/);
});

test('Capacitor: own https origin, no mixed content, no debugging, no logs', () => {
  const c = JSON.parse(read('mobile/capacitor.config.json'));
  assert.equal(c.server.androidScheme, 'https');
  assert.equal(c.server.hostname, 'albion-crafter');
  assert.equal(c.server.cleartext, false);
  assert.equal(c.server.url, undefined, 'the app shows its own pages, never a website');
  assert.equal(c.server.allowNavigation, undefined, 'no other site may load in the app');
  assert.equal(c.android.allowMixedContent, false);
  assert.equal(c.android.webContentsDebuggingEnabled, false);
  assert.equal(c.loggingBehavior ?? c.android.loggingBehavior, 'none');
});

test('WebView: no files, no other apps\' content, no location, no pop-ups, no inspecting a release build', () => {
  const a = java('MainActivity.java');
  for (const line of ['setAllowFileAccess(false)', 'setAllowContentAccess(false)', 'setGeolocationEnabled(false)',
    'setJavaScriptCanOpenWindowsAutomatically(false)', 'setSupportMultipleWindows(false)',
    'setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW)', 'setSafeBrowsingEnabled(true)', 'setWebContentsDebuggingEnabled(false)']) assert.ok(a.includes(line), line);
  assert.doesNotMatch(a + java('AppPlugin.java') + java('UpdateCheck.java'), /addJavascriptInterface|setAllowFileAccessFromFileURLs\(true|setAllowUniversalAccessFromFileURLs\(true/);
});

test('links: own pages stay, http(s) opens in the browser, every other kind is refused', () => {
  const p = java('AppPlugin.java');
  const body = p.slice(p.indexOf('public Boolean shouldOverrideLoad'), p.indexOf('private void openInBrowser'));
  assert.match(body, /scheme\.equals\("https"\) && HOST\.equals\(url\.getHost\(\)\) && url\.getPort\(\) == -1\) return null/);
  assert.match(body, /return true;\s+\/\/ everything else: refused/);
  assert.match(p, /addCategory\(Intent\.CATEGORY_BROWSABLE\)/);
});

test('save(): only the pages\' own kinds of file, by a name without folders, up to 20 MB', () => {
  const p = java('AppPlugin.java');
  const name = new RegExp(p.match(/Pattern NAME = Pattern\.compile\("(.+)"\);/)[1].replace(/\\\\/g, '\\'));
  for (const ok of ['albion-tracker-2026-12-11.json', 'albion-crafts-europe-2026-12-11.csv', 'albion-missing-prices-west-2026-12-11.txt', 'albion-crafter-settings-2026-12-11.json']) assert.match(ok, name);
  for (const bad of ['../x.json', 'a/b.json', 'x.apk', 'x.html', '.hidden.json', 'x.json\n', '']) assert.doesNotMatch(bad, name);
  assert.match(p, /ACTION_CREATE_DOCUMENT/);
});

test('updates: HTTPS, no redirects, the answer read only as a number', () => {
  const u = java('UpdateCheck.java');
  assert.match(u, /VERSION_URL = "https:\/\/poseidondream\.github\.io\/Albion-crafter\/version\.json"/);
  assert.match(u, /HttpsURLConnection/);
  assert.match(u, /setInstanceFollowRedirects\(false\)/);
  assert.match(u, /Pattern\.compile\("\^\\\\s\*\\\\\{\\\\s\*\\"v\\"\\\\s\*:\\\\s\*\(\\\\d\{1,6\}\)/);
  assert.match(read('version.json'), /^\{"v": \d{1,6}\}\s*$/, 'version.json stays in the shape the app reads');
});

test('release build: shrunk, not debuggable, signed with a key from the environment only', () => {
  const g = read('mobile/android/app/build.gradle');
  assert.match(g, /minifyEnabled true/);
  assert.match(g, /shrinkResources true/);
  assert.match(g, /debuggable false/);
  assert.match(g, /System\.getenv\("AC_KEYSTORE"\)/);
  assert.doesNotMatch(g, /storePassword\s+["']|keyPassword\s+["']/, 'no password written in the build file');
});

test('pages: the Android app is recognised only on its own origin, and downloads go to the app', () => {
  const b = read('js/boot.js');
  assert.match(b, /location\.protocol === 'https:' && location\.host === 'albion-crafter'/);
  assert.match(b, /!androidApp && 'serviceWorker' in navigator/);
  assert.match(b, /URL.createObjectURL = function/);
  for (const page of ['index.html', 'refining.html', 'trade.html', 'laborers.html', 'tracker.html', 'profile.html', 'app.html']) {
    const csp = read(page).match(/Content-Security-Policy" content="([^"]+)"/)[1];
    assert.match(csp, /script-src 'self';/, page);
    assert.doesNotMatch(csp, /unsafe-eval|script-src[^;]*unsafe-inline/, page);
  }
});

const tracked = () => execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);

test('no signing keys or secrets in the repository', () => {
  const files = tracked();
  assert.deepEqual(files.filter(f => /\.(jks|keystore|p12|pfx|pem|key)$|(^|\/)\.env$|google-services\.json$/i.test(f)), []);
  const leaks = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}|\bsk-ant-[A-Za-z0-9_-]{20,}|\bAIza[0-9A-Za-z_-]{35}\b|\bxox[abp]-[A-Za-z0-9-]{10,}/;
  const found = [];
  for (const f of files) {
    if (/\.(png|jpe?g|gif|webp|ico|jar|zip|gz)$/i.test(f) || !existsSync(join(root, f))) continue;
    const text = readFileSync(join(root, f), 'utf8');
    if (leaks.test(text)) found.push(f);
  }
  assert.deepEqual(found, []);
  const ignore = read('mobile/.gitignore');
  for (const p of ['*.jks', '*.keystore', '*.p12']) assert.ok(ignore.includes(p), p);
});

// Checks the finished Android app (.apk) itself, after GitHub builds it: what Android will actually see, not only
// the source files tools/test-android.mjs reads. Needs the Android SDK's build tools (GitHub's runners have them).
// Run: node tools/check-apk.mjs mobile/dist/AlbionCrafter-android.apk
import { execFileSync } from 'node:child_process';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const apk = process.argv[2];
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (!apk || !existsSync(apk)) { console.error('Usage: node tools/check-apk.mjs <file.apk>'); process.exit(2); }
if (!sdk) { console.error('No Android SDK (ANDROID_HOME)'); process.exit(2); }
const bt = join(sdk, 'build-tools'), newest = readdirSync(bt).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).pop();
const tool = (name, args) => execFileSync(join(bt, newest, name), args, { encoding: 'utf8', maxBuffer: 1 << 24 });

const xml = tool('aapt2', ['dump', 'xmltree', '--file', 'AndroidManifest.xml', apk]);
const perms = [...xml.matchAll(/E: uses-permission[^\n]*\n\s+A: http:\/\/schemas.android.com\/apk\/res\/android:name\([^)]*\)="([^"]+)"/g)].map(m => m[1]);
// aapt2 writes a boolean as true/false or as (type 0x12)0xffffffff / (type 0x12)0x0, depending on its version
const TRUE = '(?:true|\\(type 0x12\\)0xffffffff)', FALSE = '(?:false|\\(type 0x12\\)0x0)\\b';
const is = (text, name, value) => new RegExp(`android:${name}\\([^)]*\\)=${value}`).test(text);
// Each component's block, to see which ones other apps can start
const blocks = xml.split(/\n\s+E: (?=activity|service|receiver|provider)/).slice(1);
const exported = blocks.filter(b => is(b, 'exported', TRUE)).map(b => (b.match(/android:name\([^)]*\)="([^"]+)"/) || [])[1]);

const fails = [];
const want = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };
// AndroidX adds one permission of the app's own (signature level: no other app can hold it) for its receivers
const own = /^io\.github\.poseidondream\.albioncrafter\.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION$/;
const others = perms.filter(p => !own.test(p));
want(others.length === 1 && others[0] === 'android.permission.INTERNET', `only the internet permission (has: ${perms.join(', ') || 'none'})`);
want(is(xml, 'allowBackup', FALSE), 'no backups of the app\'s storage (allowBackup false)');
want(!is(xml, 'debuggable', TRUE), 'not debuggable');
want(is(xml, 'usesCleartextTraffic', FALSE), 'no plain http (usesCleartextTraffic false)');
want(/networkSecurityConfig/.test(xml), 'has the network security config (HTTPS only, system certificates)');
want(exported.length === 1 && /MainActivity$/.test(exported[0]), `only the launcher screen can be started by other apps (exported: ${exported.join(', ') || 'none'})`);

const sig = tool('apksigner', ['verify', '--verbose', '--print-certs', apk]);
want(/Verified using v2 scheme \(APK Signature Scheme v2\): true/.test(sig), 'signed (APK Signature Scheme v2)');
console.log((sig.match(/Signer #1 certificate DN: .*/) || [''])[0]);

if (fails.length) { console.error('\nThe manifest as Android reads it:\n' + xml.split('\n').filter(l => /E: (manifest|application|activity|service|receiver|provider|uses-permission)|allowBackup|Cleartext|exported|debuggable|android:name/.test(l)).join('\n'));
  console.error(`\n${fails.length} check(s) failed`); process.exit(1); }
console.log('\nThe app passed every check.');

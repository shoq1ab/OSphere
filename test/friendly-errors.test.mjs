import test from 'node:test';
import assert from 'node:assert/strict';
import {explainError,describeFailure,nextStepText,redact,ERROR_CODES} from '../friendly-errors.mjs';

const cases=[
 ['Local Control could not find ares-package. Run npm.cmd install -g @webos-tools/cli, open a new terminal, and restart Local Control.','CLI_MISSING'],
 ['LG developer tools are unavailable. Follow App Hub setup first.','CLI_MISSING'],
 ['ares-device ERR! [syscall failure]: connect ECONNREFUSED 192.168.4.57:9922\nares-device ERR! [Tips]: Connection refused. Please check the device IP address or the port number','TV_REFUSED'],
 ['ares-install ERR! [syscall failure]: connect ETIMEDOUT 192.168.4.57:9922','TV_UNREACHABLE'],
 ['Port 9922 did not respond. Check the TV’s Developer Mode session and its saved IP.','TV_UNREACHABLE'],
 ['Command timed out','TV_UNREACHABLE'],
 ['ares-device ERR! [Tips]: No matched device <name> : livingroom','NOT_PAIRED'],
 ['No verified developer connection for this TV. Register it using the setup guide; confirm its IP in My TVs.','NOT_PAIRED'],
 ['More than one developer connection matches this TV. Choose the correct connection in My TVs.','MULTIPLE_CONNECTIONS'],
 ['Error: All configured authentication methods failed','KEY_REJECTED'],
 ['Could not retrieve the developer key. Turn on Key Server and check the TV passphrase.','KEY_REJECTED'],
 ['Developer key retrieved. The TV did not accept the connection. Check the passphrase and try again.','KEY_REJECTED'],
 ['ares-install ERR! Failed to install: FAILED_IPKG_INSTALL','INSTALL_FAILED'],
 ['ares-install exited with 1: Installation failed: not enough space on device','TV_STORAGE_FULL'],
 ['Build this TV’s current design, then review its package.','BUILD_STALE'],
 ['The saved design changed while building. Build it again before installing.','BUILD_STALE'],
 ['Kids app is not verified in the latest TV scan: youtube.leanback.v4. Scan this TV or remove that approval.','KIDS_APP_UNVERIFIED'],
 ['Jellyfin artwork cache is missing. Refresh media before building the TV launcher.','ARTWORK_MISSING'],
 ['No launcher IPK was produced','BUILD_FAILED'],
 ['Another task is active. Use Cancel current task if it is stuck.','BUSY'],
 ['Operation cancelled by user','CANCELLED'],
 ['No active private IPv4 LAN adapter detected. Connect the computer to the same network as your TVs.','NO_LAN'],
 ['Enter a valid private IPv4 TV address','BAD_IP'],
 ['This TV IP is already registered. Edit its name instead.','TV_ALREADY_ADDED'],
 ['Explicit TV-specific confirmation required','CONFIRM_REQUIRED'],
 ['npm ERR! Error: EACCES: permission denied, mkdir \'/usr/local/lib/node_modules\'','NPM_PERMISSION'],
];

test('raw CLI, network and build errors map to plain-language explanations',()=>{
 for(const [raw,code] of cases){
  const help=explainError(raw);
  assert.ok(help,'no explanation for: '+raw);
  assert.equal(help.code,code,raw);
  assert.ok(help.title.length>3&&help.message.length>10,code);
  assert.ok(help.steps.length>=1,code);
  for(const step of help.steps)assert.doesNotMatch(step,/ERR!|syscall|ECONN|ETIMEDOUT/,'steps must be plain language');
 }
});

test('every rule is reachable from at least one sample',()=>{
 const covered=new Set(cases.map(([,code])=>code));
 for(const code of ERROR_CODES)if(!['TV_NOT_REGISTERED'].includes(code))assert.ok(covered.has(code),'untested rule '+code);
 assert.equal(explainError('Select a registered TV.').code,'TV_NOT_REGISTERED');
});

test('unknown errors still get a next step and redacted detail',()=>{
 assert.equal(explainError('weird thing happened'),null);
 assert.equal(explainError(''),null);
 const failure=describeFailure(Error('weird thing happened passphrase: ABC123'));
 assert.equal(failure.code,'UNKNOWN');
 assert.ok(failure.steps.length);
 assert.doesNotMatch(failure.detail,/ABC123/);
 assert.equal(nextStepText('weird'),'');
 assert.match(nextStepText('connect ECONNREFUSED 1.2.3.4:9922'),/Developer Mode app/);
});

test('redaction hides keys, tokens and passphrases',()=>{
 const text=redact('sessionToken=abcdefghijklmnop key: ZZZZZZZZZZ -----BEGIN RSA PRIVATE KEY-----\nxyz\n-----END RSA PRIVATE KEY-----');
 assert.doesNotMatch(text,/abcdefghijklmnop|ZZZZZZZZZZ|xyz/);
 assert.ok(redact('x'.repeat(2000)).length<=600);
});

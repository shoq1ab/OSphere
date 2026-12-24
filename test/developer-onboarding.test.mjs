import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
test('complete beginner developer setup steps exist',()=>{for(const label of ['Get your TV ready','Create an LG Developer account','Already have an LG account?','LG Content Store','Sign in to the Developer Mode app','Dev Mode Status','Key Server','six-character Passphrase','EXTEND','https://webostv.developer.lge.com/login'])assert.ok(html.includes(label),label)});
test('developer setup keeps secrets local and links to official docs',()=>{assert.match(html,/Never paste it into OSphere/);assert.match(html,/webostv.developer.lge.com\/develop\/getting-started\/developer-mode-app/)});

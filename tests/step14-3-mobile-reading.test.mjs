import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const html=fs.readFileSync(new URL('BandUp-1.html',root),'utf8');
const reading=fs.readFileSync(new URL('js/reading.js',root),'utf8');

assert.match(html,/\.topbar\{position:relative;padding-left:56px\}\.mobile-menu-button\{position:absolute;left:0;top:0/);
assert.match(html,/\.mobile-nav,\.mobile-skill-menu\{width:min\(250px,calc\(100vw - 56px\)\)\}/);
assert.match(html,/\.cloud-status\{gap:4px;padding:4px 7px;font-size:10px\}/);

assert.match(html,/function firstDisplayName\(value\)/);
assert.match(html,/profileName\.textContent!==first/);
assert.match(html,/menuName\.textContent!==visible/);
assert.match(html,/\.profile-menu summary #profileName\{display:block;max-width:125px\}/);

assert.ok(!html.includes('Your target day'));
assert.match(html,/<h2>Your exam date<\/h2>/);

assert.match(reading,/data-reading-theme-toggle/);
assert.match(reading,/global\.toggleBandUpTheme/);
assert.match(html,/window\.toggleBandUpTheme=toggleTheme/);
assert.match(reading,/data-reading-focus-toggle/);
assert.match(reading,/function setFocusMode\(enabled\)/);
assert.match(html,/\.reading-exam\.is-focus-mode\{inset:0;z-index:70\}/);
assert.match(reading,/data-reading-timer-expand/);
assert.match(reading,/reading-timer-actions/);
assert.doesNotMatch(reading,/data-reading-hide-timer/);
assert.match(html,/\.reading-timer\.expanded \.reading-timer-actions\{display:flex\}/);
assert.match(html,/\.reading-exam-tools\{display:grid;grid-template-columns:minmax\(72px,1fr\) 34px auto auto/);

const focusBody=reading.match(/function setFocusMode\(enabled\)\{([^}]|\}(?!\n))*?\}\n/)?.[0]||'';
assert.doesNotMatch(focusBody,/markDirty|writeDraft|readingSave/,'Focus Mode must not mutate Reading progress');

const inline=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(Boolean);
for(const [index,script] of inline.entries())new vm.Script(script,{filename:`inline-${index}.js`});
new vm.Script(reading,{filename:'reading.js'});

console.log('Step 14.3 mobile navigation, account display and Reading controls validation passed.');

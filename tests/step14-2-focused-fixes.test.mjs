import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const html=fs.readFileSync(new URL('BandUp-1.html',root),'utf8');
const reading=fs.readFileSync(new URL('js/reading.js',root),'utf8');
const pack=JSON.parse(fs.readFileSync(new URL('js/reading-content.json',root),'utf8'));
const context={window:{BANDUP_READING_PACK:pack,addEventListener(){}}};
vm.createContext(context);vm.runInContext(reading,context,{filename:'reading.js'});
const api=context.window.BANDUP_READING_TEST_API;

const migrated=api.normaliseReadingProgress({settings:{defaultTheme:'dark'},articles:{one:{theme:'light'}}});
assert.equal(migrated.settings.defaultTheme,'system');
assert.equal(migrated.articles.one.theme,null);
assert.doesNotMatch(reading,/function themeControl/);
assert.doesNotMatch(reading,/data-reading-theme="light"/);
assert.match(reading,/global\.syncReadingAppTheme=syncReadingAppTheme/);
assert.match(html,/window\.syncReadingAppTheme\?\.\(\)/);
assert.match(html,/\.read-first-shell,\.read-first-shell\[data-reading-theme="dark"\]\{max-width:860px;margin:0 auto;padding:0/);
assert.match(html,/\.reading-exam\{inset:0 0 0 var\(--sidebar-width\);width:auto;height:100dvh;max-height:100dvh;overflow:hidden;grid-template-columns:minmax\(0,1fr\);grid-template-rows:auto minmax\(0,1fr\) auto/);
  assert.match(html,/\.reading-exam\{inset:0\}/);
assert.match(reading,/document\.body\.appendChild\(root\.firstElementChild\)/);
assert.match(html,/showViewWithoutScrollReset/);
assert.match(html,/\.main\{padding-top:18px;margin:0 auto;align-self:start\}\.topbar\{margin-bottom:18px\}/);

for(const id of ['customStudyHours','customStudyMinutePart','settingsCustomHours','settingsCustomMinutes'])assert.ok(html.includes(id),`missing ${id}`);
assert.match(html,/id="customStudyMinutePart"[^>]*step="10"/);
assert.match(html,/id="settingsCustomMinutes"[^>]*step="10"/);
assert.doesNotMatch(html,/id="customStudyMinutes"/);
assert.match(html,/function updateCustomStudyTime/);

assert.match(html,/next\.profile\.displayName/);
assert.match(html,/function cleanDisplayName/);
assert.match(html,/function saveDisplayName/);
assert.match(html,/maxlength="80"/);
assert.match(html,/Used for BandUp greetings/);
assert.match(html,/state\.profile\.displayName\|\|/);

for(const removed of ['Shape the recommendation around your real week.','BandUp maintains every skill','Set your preferences, then build the remaining plan.'])assert.ok(!html.includes(removed),`clutter remains: ${removed}`);
assert.match(html,/Changes ready\. Rebuild when convenient; completed work stays saved\./);
assert.match(html,/qs\('#settingsReadingTheme'\)\?\.closest\('label'\)\?\.remove\(\)/);

const inline=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(Boolean);
for(const [index,script] of inline.entries())new vm.Script(script,{filename:`inline-${index}.js`});
console.log('Step 14.2 Reading geometry, global theme, study time, account name and copy tests passed.');

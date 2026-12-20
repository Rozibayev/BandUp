import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const html=fs.readFileSync(new URL('BandUp-1.html',root),'utf8');
const source=fs.readFileSync(new URL('js/reading.js',root),'utf8');
const pack=JSON.parse(fs.readFileSync(new URL('js/reading-content.json',root),'utf8'));
const context={window:{BANDUP_READING_PACK:pack,addEventListener(){}}};
vm.createContext(context);vm.runInContext(source,context,{filename:'reading.js'});
const api=context.window.BANDUP_READING_TEST_API;

const baseline=api.blankProgress();
baseline.status='in-progress';baseline.mode='exam';baseline.phase='questions';baseline.answers={'c:1':'Saved answer'};
const same=structuredClone(baseline);
assert.equal(api.hasMeaningfulSessionChanges(same,baseline),false,'saved progress reopened unchanged must stay clean');
const changedAnswer=structuredClone(same);changedAnswer.answers['c:2']='New answer';
assert.equal(api.hasMeaningfulSessionChanges(changedAnswer,baseline),true,'a new answer must be dirty');
const shortTimer=structuredClone(same);shortTimer.elapsedSeconds=14;
assert.equal(api.hasMeaningfulSessionChanges(shortTimer,baseline),false,'brief timer mounting must not be dirty');
const meaningfulTimer=structuredClone(same);meaningfulTimer.elapsedSeconds=15;
assert.equal(api.hasMeaningfulSessionChanges(meaningfulTimer,baseline),true,'meaningful timer activity must be dirty');

assert.match(html,/:root\{--sidebar-width:260px/);
assert.match(html,/\.app\{grid-template-columns:var\(--sidebar-width\) minmax\(0,1fr\)\}/);
assert.match(html,/\.reading-exam\{left:var\(--sidebar-width\);right:0;top:0;bottom:0;inset:auto/);
assert.match(html,/@media\(max-width:900px\)[\s\S]*?\.reading-exam\{left:0\}/);
assert.match(html,/function closeAccountMenu\(\)/);
assert.match(html,/if\(!event\.target\.closest\('#profileMenu'\)\)closeAccountMenu\(\)/);
assert.match(html,/event\.key!=='Escape'/);
assert.match(html,/function openMobileDrawer\(\)/);
assert.match(html,/mobile-nav-backdrop/);
for(const level of ['B1–B2','B2–C1','C1–C2'])assert.ok(html.includes(level));
for(const width of ['360px','600px','900px'])assert.ok(html.includes(width),`responsive rule missing for ${width}`);

for(const marker of ['App mode','Light appearance','Dark appearance','Cream','White','Dark','Black','Use app theme'])assert.ok(html.includes(marker),`appearance UI missing ${marker}`);
assert.match(html,/data-palette="white"/);assert.match(html,/data-palette="black"/);
assert.match(source,/data-reading-palette/);
assert.match(source,/sessionDirty=hasMeaningfulSessionChanges\(\)/);
assert.match(source,/Math\.abs\(progress\.elapsedSeconds-\(Number\(sessionBaseline\?\.elapsedSeconds\)\|\|0\)\)>=15/);

const inline=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(Boolean);
for(const [index,script] of inline.entries())new vm.Script(script,{filename:`inline-${index}.js`});
console.log('Step 14.1 layout, menu, dirty-state, appearance and mobile regression tests passed.');

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const html=fs.readFileSync(new URL('BandUp-1.html',root),'utf8');
const reading=fs.readFileSync(new URL('js/reading.js',root),'utf8');

const inline=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(Boolean);
for(const [index,script] of inline.entries())new vm.Script(script,{filename:`inline-${index}.js`});

assert.doesNotMatch(html,/titles=\{[^}]*dashboard:'Good evening\.'/);
assert.match(html,/function greetingPeriod\(hour=new Date\(\)\.getHours\(\)\)/);
assert.match(html,/hour<12\?'morning':hour<18\?'afternoon':'evening'/);
assert.match(html,/window\.BANDUP_GREETING_TEST_API/);
assert.match(html,/const greetingCatalogue=/);
const catalogueEntries=[...html.matchAll(/\{text:/g)].length;
assert.ok(catalogueEntries>=20&&catalogueEntries<=30,`Expected about 20–30 greetings, found ${catalogueEntries}`);
assert.match(html,/firstVisit\?greetingGroups\.firstVisit:greetingGroups\.returning/);
assert.match(html,/if\(!value\|\|\/\^\(account\|bandup user\|null\|undefined\)\$\/i\.test\(value\)\)return''/);
assert.match(html,/const greetingSessionByOwner=new Map\(\)/);
assert.match(html,/greetingSessionByOwner\.has\(owner\)/);
assert.match(html,/Good morning, \{name\}/);assert.match(html,/Good afternoon, \{name\}/);assert.match(html,/Good evening, \{name\}/);
const greetingLogic=html.match(/const greetingGroups=\{[\s\S]*?function formatGreeting\(choice,name=''\)\{[^\n]+\}/)?.[0];
assert.ok(greetingLogic,'Greeting logic must be extractable for behavioral tests');
const greetingContext={};vm.createContext(greetingContext);vm.runInContext(`${greetingLogic};this.api={greetingCatalogue,greetingPeriod,chooseGreeting,formatGreeting}`,greetingContext);
const greetings=greetingContext.api;
assert.equal(greetings.greetingCatalogue.length,28);
assert.equal(greetings.greetingPeriod(8),'morning');assert.equal(greetings.greetingPeriod(14),'afternoon');assert.equal(greetings.greetingPeriod(21),'evening');
assert.match(greetings.formatGreeting(greetings.chooseGreeting({hour:8,seed:5}),'Aziz'),/^Good morning, Aziz\.$/);
assert.match(greetings.formatGreeting(greetings.chooseGreeting({hour:14,seed:5}),'Aziz'),/^Good afternoon, Aziz\.$/);
assert.match(greetings.formatGreeting(greetings.chooseGreeting({hour:21,seed:5}),'Aziz'),/^Good evening, Aziz\.$/);
assert.doesNotMatch(greetings.formatGreeting(greetings.chooseGreeting({firstVisit:true,hour:8,seed:0}),''),/back/i);
assert.match(greetings.formatGreeting(greetings.chooseGreeting({firstVisit:false,hour:8,seed:0}),'Aziz'),/Welcome back, Aziz/);
assert.doesNotMatch(greetings.formatGreeting(greetings.chooseGreeting({hour:8,seed:5}),''),/undefined|null|,\s*[.!?]/);

const dashboard=html.match(/<section class="view active" id="dashboardView">([\s\S]*?)<section class="view" id="speakingView">/)?.[1]||'';
assert.doesNotMatch(dashboard,/streak|flame|currentStreak|bestStreak/i);
assert.match(html,/function renderStreaks\(\).*if\(!currentElement\|\|!bestElement\|\|!countElement\)return/);
assert.doesNotMatch(html,/Practice saved — streak updated/);

assert.match(html,/class="nav-chevron"/);
assert.match(html,/class="nav-next">›/);
assert.match(html,/class="nav-level-popover"/);
for(const level of ['B1–B2','B2–C1','C1–C2'])assert.ok(html.includes(`'${level}'`));
assert.match(html,/data-reading-level-nav="\$\{level\}"/);
assert.match(html,/openReadingLevelFromNav\(level\).*showView\('reading'\);window\.openReadingLevel\(level\)/s);
assert.match(html,/data-mobile-articles-toggle/);assert.match(html,/mobile-level-list/);
assert.match(reading,/global\.openReadingLevel=openReadingLevel/);

assert.doesNotMatch(html,/three CEFR libraries/i);
assert.doesNotMatch(html,/Remember last CEFR level/i);
assert.doesNotMatch(html,/later step|future step|coming later|will be added later|not implemented yet/i);

for(const id of ['settingsAccountName','settingsExamDate','settingsDailyStudyTime','settingsTargetGrid','settingsReadingMode','settingsReadingTheme','settingsReadingTimer','settingsReadingExit','settingsAppTheme','settingsClearDrafts','settingsResetReading','settingsResetPlan','settingsResetAll'])assert.match(html,new RegExp(`id="${id}"`));
assert.match(reading,/defaultMode=\['ask','exam','read-first'\]/);
assert.match(reading,/defaultTheme='system'/);
assert.match(reading,/settings\.showTimer/);assert.match(reading,/settings\.confirmExit/);
assert.match(reading,/data-reading-show-timer/);assert.match(reading,/data-reading-timer-expand/);
assert.match(html,/function resetReadingProgress\(\).*state\.reading\.articles=\{\}/s);
assert.match(html,/function resetStudyPlanProgress\(\).*state\.planner=\{\};state\.tasks=\{\}/s);
assert.match(html,/Reset all BandUp progress.*This cannot be undone/);
assert.match(html,/\.page-heading h1\{overflow-wrap:anywhere\}/);
assert.match(html,/@media\(max-width:1100px\)/);assert.match(html,/@media\(max-width:900px\)/);assert.match(html,/@media\(max-width:650px\)/);

assert.match(html,/BANDUP_STATE_VERSION=3/);
assert.match(html,/next\.appearance\.appTheme/);
assert.match(html,/next\.greeting\.visitCount/);
console.log('Step 14 greeting, streak removal, nested navigation, settings and responsive polish validation passed.');

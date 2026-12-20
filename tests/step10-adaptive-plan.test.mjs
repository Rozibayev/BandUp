import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const source=fs.readFileSync(new URL('js/adaptive-plan.js',root),'utf8');
const html=fs.readFileSync(new URL('BandUp-1.html',root),'utf8');
const context={window:{}};
vm.createContext(context);
vm.runInContext(source,context,{filename:'adaptive-plan.js'});
const planner=context.window.BANDUP_ADAPTIVE_PLANNER;
const base={startDate:'2026-07-14',examDate:'2026-08-14',currentLevels:{Listening:7.5,Reading:7,Writing:6,Speaking:6.5},targets:{Listening:8.5,Reading:8.5,Writing:7,Speaking:8},priorities:{Listening:1,Reading:1,Writing:1.35,Speaking:1.7},evidence:{Listening:{weakness:0},Reading:{weakness:.1},Writing:{weakness:.25},Speaking:{weakness:.2}},generation:1};
const oneHour=planner.generatePlan({...base,dailyMinutes:60});
const fiveHours=planner.generatePlan({...base,dailyMinutes:300});
const oneHourToday=oneHour.days[base.startDate],fiveHourToday=fiveHours.days[base.startDate];

assert.equal(oneHourToday.plannedMinutes,60);
assert.equal(fiveHourToday.plannedMinutes,300);
assert.ok(oneHourToday.tasks.length<fiveHourToday.tasks.length,'Longer availability must produce more work, not compressed copies');
assert.ok(new Set(oneHourToday.tasks.map(task=>task.skill)).size<new Set(fiveHourToday.tasks.map(task=>task.skill)).size,'Longer plans must cover more skills');
for(const day of Object.values(fiveHours.days)){
  assert.equal(new Set(day.tasks.map(task=>task.id)).size,day.tasks.length,'Task IDs must be stable and unique within a day');
  for(const skill of new Set(day.tasks.map(task=>task.skill))){
    const skillTasks=day.tasks.filter(task=>task.skill===skill);
    assert.ok(skillTasks.some(task=>task.kind==='practice'),`${skill} needs a practice task`);
    assert.ok(skillTasks.some(task=>task.kind==='review'),`${skill} needs a separate review task`);
  }
}

const priorityPlan=planner.generatePlan({...base,dailyMinutes:60,currentLevels:{Listening:7,Reading:7,Writing:7,Speaking:7},targets:{Listening:8,Reading:8,Writing:8,Speaking:8},priorities:{Listening:.7,Reading:.7,Writing:.7,Speaking:1.7}});
assert.equal(priorityPlan.days[base.startDate].focus,'Speaking','Manual priority must influence the main focus');
const difficultGap=planner.skillNeed('Writing',6,8,1,{weakness:.2});
const easyGap=planner.skillNeed('Listening',7.5,8,1,{weakness:0});
assert.ok(difficultGap>easyGap,'Need scoring must include skill difficulty, band range, gap and evidence');

const far=planner.generatePlan({...base,startDate:'2026-01-01',examDate:'2026-04-30',dailyMinutes:120});
assert.equal(far.days['2026-01-01'].phase,'foundation');
const close=planner.generatePlan({...base,startDate:'2026-08-01',examDate:'2026-08-14',dailyMinutes:180});
assert.equal(close.days['2026-08-01'].phase,'intensive');
assert.equal(close.days['2026-08-13'].phase,'reset');
assert.ok(close.days['2026-08-13'].plannedMinutes<=60,'The day before the exam must be lighter');

assert.match(html,/planning\.currentLevels/);
assert.match(html,/Study time per day/i);
assert.match(html,/Skill priorities/);
assert.match(html,/Rebuild remaining plan/);
assert.match(html,/function mergeRebuiltDay\(/);
assert.match(html,/function renderToday\(/);
assert.match(html,/data-task-duration/);
assert.match(html,/data-task-choice/);
assert.match(html,/js\/adaptive-plan\.js/);

const inline=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(Boolean);
for(const [index,script] of inline.entries())new vm.Script(script,{filename:`inline-${index}.js`});
console.log('Step 10 adaptive planning engine and UI structure validation passed.');

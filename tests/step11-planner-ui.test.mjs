import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const html=fs.readFileSync(new URL('BandUp-1.html',root),'utf8');
const plannerSource=fs.readFileSync(new URL('js/adaptive-plan.js',root),'utf8');
const context={window:{}};
vm.createContext(context);
vm.runInContext(plannerSource,context,{filename:'adaptive-plan.js'});
const planner=context.window.BANDUP_ADAPTIVE_PLANNER;

const plan=planner.generatePlan({
  startDate:'2026-07-14',examDate:'2026-08-14',dailyMinutes:240,
  currentLevels:{Listening:7,Reading:5,Writing:7,Speaking:7},
  targets:{Listening:8,Reading:9,Writing:8,Speaking:8},
  priorities:{Listening:1,Reading:5,Writing:1,Speaking:1},
  evidence:{Listening:{weakness:0},Reading:{weakness:.4},Writing:{weakness:0},Speaking:{weakness:0}},generation:1
});
const tasks=Object.values(plan.days).flatMap(day=>day.tasks);
const hasDuration=(label,duration)=>tasks.some(item=>item.label===label&&item.duration===duration);
assert.ok(hasDuration('Full Reading test',60));
assert.ok(hasDuration('Full Listening test',35));
assert.ok(hasDuration('Timed Writing Task 1',20));
assert.ok(hasDuration('Timed Writing Task 2',40));
for(const item of tasks.filter(item=>item.kind==='review')){
  const [minimum,maximum]={Listening:[10,15],Reading:[15,25],Writing:[15,30],Speaking:[10,25]}[item.skill];
  assert.ok(item.duration>=minimum&&item.duration<=maximum,`${item.skill} review ${item.duration} is outside ${minimum}–${maximum} minutes`);
}

assert.doesNotMatch(html,/data-current-level/);
assert.match(html,/id="dailyStudyTime"/);
assert.match(html,/id="customTimeInline" hidden/);
assert.doesNotMatch(html,/custom-time-row/);
assert.match(html,/data-task-duration/);
assert.match(html,/data-task-remove/);
assert.match(html,/function recommendedTaskDuration\(/);
assert.doesNotMatch(html,/data-task-move/);
assert.doesNotMatch(html,/data-task-skip/);
assert.match(html,/>Remove<\/button>/);
for(const skill of ['speaking','listening','reading','writing'])assert.match(html,new RegExp(`id="${skill}View"`));
assert.match(html,/\['reading','Articles'\]/);
assert.match(html,/data-skill-destination="cuecards"/);
assert.match(html,/data-skill-destination="examPractice"/);
assert.match(html,/function mergeRebuiltDay\(/);

const inline=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(Boolean);
for(const [index,script] of inline.entries())new vm.Script(script,{filename:`inline-${index}.js`});
console.log('Step 11 planner timing, controls and skill-section validation passed.');

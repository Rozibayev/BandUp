import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const html=fs.readFileSync(new URL('BandUp-1.html',root),'utf8');
const content=fs.readFileSync(new URL('js/part3-content.js',root),'utf8');
const context={window:{}};
vm.createContext(context);
vm.runInContext(content,context,{filename:'part3-content.js'});
const topics=context.window.BANDUP_PART3_TOPICS;
const questions=topics.flatMap(topic=>topic.questions);

assert.equal(topics.length,66);
assert.equal(questions.length,364);
assert.ok(topics.filter(topic=>topic.part2Id).every(topic=>topic.questions.length>=4),'Every linked topic must support at least four exam questions');
for(const question of questions){
  const answer=question.answer.replace(/\[\[([^|]+)\|[^\]]+\]\]/g,'$1');
  const sentenceCount=answer.split(/[.!?]+(?:\s|$)/).filter(Boolean).length;
  const wordCount=answer.trim().split(/\s+/).length;
  assert.ok(sentenceCount>=4&&sentenceCount<=6,`${question.id} must have 4–6 natural spoken sentences`);
  assert.ok(wordCount>=35&&wordCount<=90,`${question.id} has an unsuitable Part 3 length`);
}

assert.match(html,/id="examPracticeView"/);
assert.match(html,/function createExamSession\(/);
assert.match(html,/function renderExamPractice\(/);
assert.match(html,/function renderExamReview\(/);
assert.match(html,/3–4 questions from 1–2 topics/);
assert.match(html,/4–6 questions linked to your cue card/);
assert.match(html,/Support content is hidden during the test/);
assert.match(html,/Finish or exit the exam practice first/);
assert.doesNotMatch(html,/Related to: \$\{escapeHtml\(related\.title\)\}/);
assert.doesNotMatch(html,/>Quick review</);
assert.match(html,/practice-detail-topbar/);
assert.match(html,/Part 3 discussion/);
assert.match(html,/Continue to Part 3 →/);

const inline=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(Boolean);
for(const [index,script] of inline.entries())new vm.Script(script,{filename:`inline-${index}.js`});

console.log('Step 9 content, UI and Real Exam Practice structural validation passed.');

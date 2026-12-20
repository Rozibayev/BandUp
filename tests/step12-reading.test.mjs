import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const html=fs.readFileSync(new URL('BandUp-1.html',root),'utf8');
const readingSource=fs.readFileSync(new URL('js/reading.js',root),'utf8');
const pack=JSON.parse(fs.readFileSync(new URL('js/reading-content.json',root),'utf8'));
const browserPack=fs.readFileSync(new URL('js/reading-content.js',root),'utf8');
assert.equal(browserPack,`window.BANDUP_READING_PACK=${JSON.stringify(pack)};\n`,'Browser content must remain an exact mechanical copy of the supplied JSON');

assert.equal(pack.articleCount,75);
assert.equal(pack.articles.length,75);
assert.equal(new Set(pack.articles.map(article=>article.id)).size,75);
for(const article of pack.articles){
  assert.ok(article.title&&article.article.length>2500,`${article.id} needs its full title and article`);
  assert.deepEqual(article.exercises.map(item=>item.type),['comprehension','inference','vocabulary_in_context','true_false_not_given','discussion']);
  assert.equal(article.exercises.find(item=>item.type==='comprehension').questions.length,5);
  assert.equal(article.exercises.find(item=>item.type==='inference').questions.length,2);
  assert.equal(article.exercises.find(item=>item.type==='vocabulary_in_context').items.length,6);
  assert.equal(article.exercises.find(item=>item.type==='true_false_not_given').statements.length,3);
  assert.equal(Object.keys(article.answerKey.comprehensionGuidance).length,5);
  assert.equal(Object.keys(article.answerKey.inference).length,2);
  assert.equal(Object.keys(article.answerKey.trueFalseNotGiven).length,3);
}

const context={window:{BANDUP_READING_PACK:pack}};
vm.createContext(context);vm.runInContext(readingSource,context,{filename:'reading.js'});
const api=context.window.BANDUP_READING_TEST_API,article=pack.articles[0],descriptors=api.questionDescriptors(article);
assert.equal(descriptors.length,17);
assert.deepEqual(Array.from(new Set(descriptors.map(item=>item.type))),['comprehension','inference','vocabulary','tfng','discussion']);
const allCorrect={answers:{'i:i1':'B','i:i2':'C','t:t1':'True','t:t2':'False','t:t3':'Not Given'}};
const result=api.objectiveResult(article,allCorrect);
assert.equal(result.correct,5);assert.equal(result.total,5);assert.ok(result.details.every(item=>item.status==='correct'));
const mixed=api.objectiveResult(article,{answers:{'i:i1':'A','t:t1':'True'}});
assert.equal(mixed.correct,1);assert.equal(mixed.details.filter(item=>item.status==='incorrect').length,1);assert.equal(mixed.details.filter(item=>item.status==='unanswered').length,3);

assert.doesNotMatch(html,/id="skillsView"/);
for(const skill of ['speaking','listening','reading','writing'])assert.match(html,new RegExp(`id="${skill}View"`));
assert.match(html,/class="nav-popover"/);assert.match(html,/@media\(max-width:900px\)\{\.nav-popover\{display:none\}/);
assert.doesNotMatch(html,/data-current-level/);assert.match(html,/data-target=/);
assert.match(html,/>Backup<\/span>/);assert.match(html,/title="Export backup"/);
assert.match(html,/compactDailyTime/);assert.match(html,/Today: \$\{todayDay\.focus/);
assert.match(html,/js\/reading-content\.js/);assert.match(html,/js\/reading\.js/);
assert.match(readingSource,/Exam Practice/);assert.match(readingSource,/Read First/);assert.match(readingSource,/data-reading-submit/);
assert.match(readingSource,/graded answers correct/);assert.match(readingSource,/Answer guidance/);assert.match(readingSource,/Self-review/);
assert.match(readingSource,/show-passage/);assert.match(readingSource,/show-questions/);assert.match(readingSource,/data-reading-goto/);
for(const width of [1150,900,600])assert.match(html,new RegExp(`@media\\(max-width:${width}px\\)`));
assert.match(html,/data-open-reading/);

const inline=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(Boolean);
for(const [index,script] of inline.entries())new vm.Script(script,{filename:`inline-${index}.js`});
console.log('Step 12 reading content, scoring, navigation and UI structure validation passed.');

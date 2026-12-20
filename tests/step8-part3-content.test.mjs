import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const projectRoot = new URL('../', import.meta.url);
const source = fs.readFileSync(new URL('js/part3-content.js', projectRoot), 'utf8');
const html = fs.readFileSync(new URL('BandUp-1.html', projectRoot), 'utf8');
const context = { window: {} };
vm.createContext(context);
vm.runInContext(source, context, { filename: 'part3-content.js' });

const topics = context.window.BANDUP_PART3_TOPICS;
assert.ok(Array.isArray(topics), 'Part 3 content must be exposed as an array');
assert.equal(topics.length, 66, 'There must be 66 Part 3 topics');

const linked = topics.filter(topic => topic.part2Id !== null);
const standalone = topics.filter(topic => topic.part2Id === null);
assert.equal(linked.length, 65, 'Exactly 65 topics must link to Part 2');
assert.deepEqual([...linked.map(topic => topic.part2Id)].sort((a,b) => a-b), Array.from({length:65},(_,i)=>i+1));
assert.equal(standalone.length, 1, 'There must be one standalone topic');
assert.equal(standalone[0].title, 'Watching TV');

const questions = topics.flatMap(topic => topic.questions.map(question => ({topic, question})));
assert.equal(questions.length, 364, 'Cleaned Part 3 bank must contain 364 questions');
assert.equal(new Set(topics.map(topic => topic.id)).size, topics.length, 'Topic IDs must be unique');
assert.equal(new Set(questions.map(({question}) => question.id)).size, questions.length, 'Question IDs must be unique');
assert.equal(new Set(questions.map(({question}) => question.text.toLowerCase().trim())).size, questions.length, 'Exact duplicate questions are not allowed');

for (const {topic, question} of questions) {
  assert.ok(question.text.endsWith('?'), `${question.id} must be a question`);
  assert.ok(question.vocabulary.length >= 10, `${question.id} needs a broad vocabulary bank`);
  assert.equal(new Set(question.vocabulary.map(item => item.toLowerCase())).size, question.vocabulary.length, `${question.id} vocabulary must be unique`);
  assert.ok(question.ideas.length >= 2 && question.ideas.length <= 5, `${question.id} needs 2–5 idea groups`);
  for (const group of question.ideas) {
    assert.ok(group.heading && !/^route\s+[a-z]/i.test(group.heading), `${question.id} needs a meaningful idea heading`);
    assert.ok(Array.isArray(group.points) && group.points.length >= 2, `${question.id} idea groups need supporting points`);
  }
  const answerText = question.answer.replace(/\[\[([^|]+)\|[^\]]+\]\]/g, '$1');
  const words = answerText.trim().split(/\s+/).length;
  const sentences = answerText.split(/[.!?]+(?:\s|$)/).filter(Boolean).length;
  assert.ok(words >= 20 && words <= 80, `${question.id} answer length is unsuitable (${words} words)`);
  assert.ok(sentences >= 3 && sentences <= 5, `${question.id} answer must have 3–5 developed sentences`);
  const highlightedItems = [...question.answer.matchAll(/\[\[/g)].length;
  assert.ok(question.vocabulary.length > highlightedItems, `${question.id} vocabulary must be broader than its answer`);
  assert.ok(topic.title && topic.questions.length > 0);
}

assert.match(html, /js\/part3-content\.js/);
assert.match(html, /data-speaking-part="part3"/);
assert.match(html, /id="part3Library"/);
assert.match(html, /function openRelatedPart3\(/);
assert.match(html, /function openRelatedPart2\(/);
assert.match(html, /function setPracticeView\(/);
assert.match(html, /bandupSpeakingViewsV1/);
assert.match(html, /Continue to Part 3/);
assert.match(html, /Back to Part 2/);

console.log(`Step 8 Part 3 validation passed: ${topics.length} topics, ${questions.length} questions, 65 links, 1 standalone topic.`);

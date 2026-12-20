import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../js/part1-content.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../BandUp-1.html', import.meta.url), 'utf8');
const context = { window: {} };
vm.createContext(context);
new vm.Script(source, { filename: 'part1-content.js' }).runInContext(context);

const topics = context.window.BANDUP_PART1_TOPICS;
const questions = topics.flatMap(topic => topic.questions);
const normalise = value => value.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

assert.equal(topics.length, 48, 'All 48 source topic categories must be present');
assert.equal(questions.length, 237, 'The curated bank must contain 237 questions');
assert.equal(new Set(topics.map(topic => topic.id)).size, topics.length, 'Topic IDs must be unique');
assert.equal(new Set(questions.map(question => question.id)).size, questions.length, 'Question IDs must be unique');
assert.equal(new Set(questions.map(question => normalise(question.text))).size, questions.length, 'Exact duplicate question wording is not allowed');

for (const topic of topics) {
  assert.ok(topic.title && topic.season, `${topic.id} needs title and season metadata`);
  assert.ok(topic.questions.length >= 3, `${topic.id} should not remain an unusably thin topic`);
  for (const question of topic.questions) {
    assert.ok(/[?.]$/.test(question.text), `${question.id} must be a complete examiner prompt`);
    assert.ok(question.vocabulary.length >= 8, `${question.id} needs a broad vocabulary bank`);
    assert.ok(question.ideas.length >= 2 && question.ideas.length <= 5, `${question.id} needs 2–5 idea groups`);
    assert.ok(question.ideas.every(group => group.heading && group.points.length >= 2), `${question.id} has an incomplete idea group`);
    assert.ok(question.ideas.every(group => !/^route\s+[a-z]/i.test(group.heading)), `${question.id} reintroduced route labels`);
    const cleanAnswer = question.answer.replace(/\[\[([^|\]]+)\|[^\]]+\]\]/g, '$1');
    const sentenceCount = (cleanAnswer.match(/[.!?](?:\s|$)/g) || []).length;
    const wordCount = cleanAnswer.trim().split(/\s+/).length;
    const highlightedCount = (question.answer.match(/\[\[/g) || []).length;
    assert.ok(sentenceCount >= 2 && sentenceCount <= 4, `${question.id} sample must be 2–4 sentences`);
    assert.ok(wordCount >= 15 && wordCount <= 70, `${question.id} sample length is unsuitable for Part 1`);
    assert.ok(question.vocabulary.length > highlightedCount, `${question.id} vocabulary must be broader than its sample`);
  }
}

const allText = questions.map(question => question.text).join('\n');
assert.ok(!allText.includes('Does happy music make you feel more excited?\nDoes happy music make you feel more excited?'), 'Music duplicate returned');
assert.equal(questions.filter(question => /ambitious person/i.test(question.text)).length, 1, 'Ambition near-duplicate returned');
assert.equal(questions.filter(question => /favourite teacher help/i.test(question.text)).length, 1, 'Teacher near-duplicate returned');
assert.match(html, /<script src="\.\/js\/part1-content\.js"><\/script>/, 'Part 1 content module must load before the app script');
assert.match(html, /function renderPart1Topics\(/, 'Part 1 topic renderer is missing');
assert.match(html, /function renderPart1Detail\(/, 'Part 1 question renderer is missing');
assert.match(html, /part1ActiveTab=button\.dataset\.part1Tab;renderPart1Detail\(\)/, 'Tab switching must preserve the shared reveal state');
assert.match(html, /class="vocab-highlight"/, 'Existing answer highlighting style must remain in use');
assert.match(html, /id="part2Library"/, 'Part 2 library must remain present');

console.log('BandUp Step 7 Part 1 content and interface integrity tests passed.');

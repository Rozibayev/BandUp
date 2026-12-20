import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const html=fs.readFileSync(new URL('BandUp-1.html',root),'utf8');
const source=fs.readFileSync(new URL('js/reading.js',root),'utf8');
const pack=JSON.parse(fs.readFileSync(new URL('js/reading-content.json',root),'utf8'));
const browserPack=fs.readFileSync(new URL('js/reading-content.js',root),'utf8');
assert.equal(browserPack,`window.BANDUP_READING_PACK=${JSON.stringify(pack)};\n`);

assert.equal(pack.articleCount,75);
assert.deepEqual(pack.levels,[
  {level:'B1–B2',articleCount:25},
  {level:'B2–C1',articleCount:25},
  {level:'C1–C2',articleCount:25}
]);
assert.equal(new Set(pack.articles.map(article=>article.id)).size,75);
for(const level of ['B1–B2','B2–C1','C1–C2'])assert.equal(pack.articles.filter(article=>article.level===level).length,25);
for(const article of pack.articles){
  assert.ok(article.standfirst,`${article.id} needs a standfirst`);
  const words=article.standfirst.trim().split(/\s+/).length;
  assert.ok(words>=5&&words<=15,`${article.id} standfirst has ${words} words`);
  assert.ok(article.article.length>2500,`${article.id} must retain its full body`);
  assert.equal(article.exercises.length,5);
  assert.ok(article.answerKey);
}

for(const [level,file] of [
  ['B1–B2','content-source/BandUp_25_B1-B2_Reading_Articles_FULL_LENGTH.json'],
  ['B2–C1','content-source/BandUp_25_B2-C1_Reading_Articles_FULL_LENGTH.json'],
  ['C1–C2','content-source/BandUp_25_C1-C2_Reading_Articles_STEP12.json']
]){
  const original=JSON.parse(fs.readFileSync(new URL(file,root),'utf8'));
  for(const article of original.articles){
    const combined=pack.articles.find(item=>item.id===article.id);
    assert.equal(combined.level,level);
    assert.equal(combined.article,article.article,`${article.id} body changed`);
    assert.deepEqual(combined.exercises,article.exercises,`${article.id} exercises changed`);
    assert.deepEqual(combined.answerKey,article.answerKey,`${article.id} answer key changed`);
  }
}

const context={window:{BANDUP_READING_PACK:pack,addEventListener(){}}};
vm.createContext(context);vm.runInContext(source,context,{filename:'reading.js'});
const api=context.window.BANDUP_READING_TEST_API;
const normalised=api.normaliseReadingProgress({articles:{one:{status:'broken',elapsedSeconds:-4,paused:true}}});
assert.equal(normalised.articles.one.status,'not-started');
assert.equal(normalised.articles.one.elapsedSeconds,0);
assert.equal(normalised.articles.one.paused,true);
assert.equal(api.formatElapsed(65),'01:05');

for(const marker of [
  'reading-level-grid','data-reading-level','data-reading-continue','data-reading-reset',
  'data-reading-timer-toggle','data-reading-timer-reset','data-reading-theme="dark"',
  'Save & Exit','Exit without saving','data-exit-cancel','bandup:reading-draft:v1',
  'renderArticleLanding(activeArticleId,true)','Reset progress for this article?'
])assert.ok(html.includes(marker)||source.includes(marker),`Missing Step 13 marker: ${marker}`);

assert.match(html,/\.sidebar\{z-index:20;overflow:visible\}/);
assert.match(html,/\.nav-group\.menu-open \.nav-popover/);
assert.match(html,/pointerenter/);assert.match(html,/pointerleave/);assert.match(html,/pointerdown/);
assert.match(html,/closeSkillMenus\(\)/);assert.match(html,/matchMedia\('\(hover: none\)'\)/);
assert.match(html,/reading-exam\[data-reading-theme="dark"\] \.reading-questions-panel/);
assert.match(html,/read-first-shell\[data-reading-theme="dark"\] \.reading-clock/);
assert.doesNotMatch(html,/later step|future step|coming later|will be added later|not implemented yet/i);
assert.match(source,/pushState/);assert.match(source,/popstate/);
assert.match(source,/delete reading\.articles\[id\]/);
assert.match(source,/sessionDirty&&readingState\(\)\.settings\.confirmExit/);
assert.match(source,/writeDraft\(\);showExitDialog\(\)/);

const inline=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(Boolean);
for(const [index,script] of inline.entries())new vm.Script(script,{filename:`inline-${index}.js`});
console.log('Step 13 article levels, content integrity, progress controls, timers, themes and navigation validation passed.');

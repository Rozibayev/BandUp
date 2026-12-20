import fs from 'node:fs';

const sources=[
  ['B1–B2','content-source/BandUp_25_B1-B2_Reading_Articles_FULL_LENGTH.json'],
  ['B2–C1','content-source/BandUp_25_B2-C1_Reading_Articles_FULL_LENGTH.json'],
  ['C1–C2','content-source/BandUp_25_C1-C2_Reading_Articles_STEP12.json']
];

const standfirsts={
  'why-walking-still-matters':'A simple daily activity can strengthen both health and community life.',
  'how-music-changes-the-way-we-feel':'Rhythm and melody can shape emotion, memory and social connection.',
  'why-some-people-keep-a-journal':'Writing privately can help people organise thoughts and understand experience.',
  'the-benefits-and-problems-of-online-learning':'Digital classes expand access while creating new challenges for learners.',
  'why-we-waste-so-much-food':'Everyday habits and supply systems send edible food needlessly to waste.',
  'how-trees-help-a-city':'Urban trees cool streets, support wildlife and improve daily life.',
  'why-reading-fiction-can-be-useful':'Stories can develop empathy, attention and a richer understanding of others.',
  'the-problem-of-too-much-screen-time':'Heavy device use can disrupt sleep, movement and face-to-face connection.',
  'why-people-volunteer':'Giving time to others can strengthen communities and personal wellbeing.',
  'how-public-transport-changes-a-city':'Reliable transport influences opportunity, pollution and the shape of neighbourhoods.',
  'why-breakfast-works-differently-for-different-people':'Morning meals affect people differently depending on health, habit and routine.',
  'the-value-of-learning-to-cook':'Basic cooking skills offer independence, healthier choices and cultural connection.',
  'why-small-habits-can-be-powerful':'Repeated modest actions often produce more change than occasional dramatic effort.',
  'how-weather-affects-daily-life':'Weather quietly shapes travel, work, health and everyday decisions.',
  'why-local-markets-matter':'Local markets connect producers, customers and the character of a community.',
  'the-importance-of-quiet-places':'Calm spaces give attention and the nervous system room to recover.',
  'how-pets-change-family-life':'Animals bring companionship and responsibility into the rhythms of home.',
  'why-learning-a-language-takes-time':'Language ability grows through repeated exposure, mistakes and meaningful practice.',
  'the-role-of-parks-in-healthy-communities':'Accessible green spaces support movement, connection and relief from urban pressure.',
  'why-people-need-hobbies':'Activities pursued for pleasure can restore energy and build identity.',
  'how-sleep-affects-learning':'Rest helps the brain store knowledge, focus and solve problems.',
  'why-recycling-is-not-the-whole-answer':'Managing waste requires reducing consumption as well as processing discarded materials.',
  'the-social-side-of-caf-s':'Cafés can provide informal meeting places between home and work.',
  'why-learning-first-aid-matters':'Simple emergency skills can protect life before professional help arrives.',
  'how-community-events-bring-people-together':'Shared occasions help neighbours meet, cooperate and feel they belong.',
  'why-some-cities-are-bringing-nature-back':'Urban planners are restoring ecosystems to make cities healthier and more resilient.',
  'the-hidden-cost-of-fast-fashion':'Cheap clothing carries environmental and human costs far beyond the shop.',
  'when-sleep-becomes-a-social-problem':'Modern schedules turn personal tiredness into a wider public-health concern.',
  'the-return-of-repair':'Repair culture challenges the convenience and waste of disposable consumption.',
  'why-public-libraries-are-changing':'Libraries are expanding their civic role while preserving access to knowledge.',
  'the-psychology-of-waiting':'Uncertainty and perceived fairness shape how long a delay seems.',
  'can-remote-work-revive-small-towns':'Flexible employment may redistribute opportunity beyond major urban centres.',
  'why-food-labels-can-confuse-us':'Simplified health claims can conceal the complexity of nutrition and choice.',
  'the-quiet-value-of-urban-noise-reduction':'Less noise can improve health even when residents barely notice the change.',
  'when-tourism-changes-the-place-it-sells':'Visitor economies can protect local culture while gradually transforming it.',
  'the-science-of-better-breaks':'Effective rest depends on timing, attention and genuine mental detachment.',
  'why-rivers-need-room':'Giving waterways space can reduce floods and restore damaged ecosystems.',
  'the-problem-with-perfect-productivity':'Constant optimisation can undermine creativity, resilience and sustainable performance.',
  'how-museums-decide-what-to-return':'Institutions face difficult questions about ownership, history and cultural repair.',
  'why-some-species-adapt-to-cities':'Urban survivors reveal how wildlife responds to rapid environmental change.',
  'the-limits-of-online-reviews':'Ratings can inform decisions while distorting quality, trust and consumer behaviour.',
  'why-schools-are-rethinking-homework':'Educators are reconsidering when work outside class genuinely improves learning.',
  'can-old-buildings-become-climate-assets':'Reusing existing structures may save carbon, history and urban character.',
  'why-maps-shape-what-we-notice':'Every map highlights certain realities while quietly leaving others out.',
  'the-rise-of-community-energy':'Local ownership is changing who benefits from the transition to clean power.',
  'why-memory-is-not-a-recording':'Remembering reconstructs the past rather than replaying a fixed mental archive.',
  'the-value-of-slow-science':'Careful research sometimes needs time that modern incentives refuse to allow.',
  'can-shared-gardens-build-community':'Collective growing spaces can cultivate trust alongside fruit and vegetables.',
  'why-we-underestimate-maintenance':'Invisible upkeep determines whether everyday systems remain reliable and safe.',
  'the-debate-over-digital-identity':'Digital credentials promise convenience while concentrating risks around privacy and exclusion.',
  'algorithmic-forecasts-behaviour':'Predictions can alter the very outcomes they were designed to anticipate.',
  'architecture-of-attention':'Digital environments compete to direct a limited and valuable human resource.',
  'cooling-paradox-cities':'Urban cooling can reduce heat while shifting energy use and inequality.',
  'ai-work-not-jobs':'Automation often reorganises individual tasks before it eliminates entire occupations.',
  'sleep-modern-economy':'Round-the-clock economies impose hidden costs on health, safety and judgment.',
  'memory-misinformation':'New evidence shows how confidently remembered events can still be wrong.',
  'biodiversity-in-cities':'Cities can support surprising wildlife when design makes room for coexistence.',
  'ai-education-judgment':'Artificial intelligence is forcing education to reconsider the purpose of student work.',
  'languages-disappear':'The loss of a language can erase knowledge, identity and ways of seeing.',
  'loneliness-urban-design':'Streets, housing and public space can either connect or isolate residents.',
  'food-climate-resilience':'Long supply chains make abundant food systems unexpectedly vulnerable to disruption.',
  'placebo-nocebo':'Belief and expectation can measurably influence symptoms, treatment and recovery.',
  'value-of-time':'Control over one’s hours is becoming a powerful marker of inequality.',
  'remote-work-cities':'Remote employment is reshaping commutes, neighbourhoods and urban economic life.',
  'antibiotics-last-line':'Drug resistance threatens to make routine infections difficult to treat again.',
  'microplastics-everywhere':'Tiny plastic particles are spreading faster than science can assess their effects.',
  'ageing-societies':'Longer lives require social systems that recognise varied needs and capabilities.',
  'digitising-heritage':'Digital preservation protects access while raising questions about context and ownership.',
  'renewable-grid':'Clean electricity demands networks able to balance variable sources and demand.',
  'risk-perception':'Human intuition often responds more strongly to vividness than statistical danger.',
  'space-debris':'Crowded orbits are turning past launches into risks for future missions.',
  'citizen-science':'Public participation is expanding what researchers can observe at scale.',
  'medicine-automation':'Clinical algorithms can support doctors without replacing responsibility and human judgment.',
  'migration-innovation':'Newcomers can reshape economies through enterprise, knowledge and unexpected connections.',
  'archaeology-climate':'Ancient settlements reveal how earlier societies adapted to environmental pressure.'
};

const levels=sources.map(([level,path])=>{
  const source=JSON.parse(fs.readFileSync(path,'utf8'));
  if(source.articleCount!==25||source.articles.length!==25)throw new Error(`${level} must contain exactly 25 articles`);
  return {level,articles:source.articles.map(article=>({...article,level,standfirst:standfirsts[article.id]}))};
});
const articles=levels.flatMap(group=>group.articles);
if(articles.length!==75||new Set(articles.map(article=>article.id)).size!==75)throw new Error('Combined article IDs must be unique');
for(const article of articles){
  const words=String(article.standfirst||'').trim().split(/\s+/).length;
  if(words<5||words>15)throw new Error(`${article.id} has an invalid ${words}-word standfirst`);
}
const pack={version:'13.0',packTitle:'BandUp Reading Library',articleCount:75,levels:levels.map(group=>({level:group.level,articleCount:group.articles.length})),articles};
const json=`${JSON.stringify(pack,null,2)}\n`;
fs.writeFileSync('js/reading-content.json',json);
fs.writeFileSync('js/reading-content.js',`window.BANDUP_READING_PACK=${JSON.stringify(pack)};\n`);
console.log(`Built ${articles.length} articles across ${levels.length} CEFR levels.`);

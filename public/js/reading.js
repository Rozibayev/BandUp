(function initialiseReadingExperience(global){
  'use strict';

  const pack=global.BANDUP_READING_PACK||{articles:[]};
  const articles=Array.isArray(pack.articles)?pack.articles:[];
  const levels=['B1–B2','B2–C1','C1–C2'];
  const qs=selector=>document.querySelector(selector),qsa=selector=>[...document.querySelectorAll(selector)];
  const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[character]));
  const clone=value=>JSON.parse(JSON.stringify(value));
  const appState=()=>global.bandUpReadingBridge?.getState?.();
  let screen='levels',selectedLevel='',activeArticleId='',mobilePanel='questions',timerHandle=null,searchTerm='',sessionProgress=null,sessionBaseline=null,sessionDirty=false,historyEnabled=true,scrollDraftHandle=null,timerExpanded=false,focusMode=false;

  function blankProgress(){return{status:'not-started',mode:null,phase:null,answers:{},flagged:{},elapsedSeconds:0,paused:false,result:null,theme:null,timerVisible:null,scrollPosition:{passage:0,questions:0},questionNumber:1}}
  function normaliseReadingProgress(value){
    const next=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
    next.articles=next.articles&&typeof next.articles==='object'&&!Array.isArray(next.articles)?next.articles:{};
    next.preferenceTheme=next.preferenceTheme==='dark'?'dark':'light';
    next.settings=next.settings&&typeof next.settings==='object'&&!Array.isArray(next.settings)?next.settings:{};
    next.settings.defaultMode=['ask','exam','read-first'].includes(next.settings.defaultMode)?next.settings.defaultMode:'ask';
    next.settings.defaultTheme='system';
    next.settings.showTimer=next.settings.showTimer!==false;
    next.settings.confirmExit=next.settings.confirmExit!==false;
    Object.entries(next.articles).forEach(([id,item])=>{
      const progress=item&&typeof item==='object'&&!Array.isArray(item)?item:blankProgress();
      progress.status=['not-started','in-progress','completed'].includes(progress.status)?progress.status:'not-started';
      progress.mode=['exam','read-first'].includes(progress.mode)?progress.mode:null;
      progress.phase=['reading','questions','review'].includes(progress.phase)?progress.phase:null;
      progress.answers=progress.answers&&typeof progress.answers==='object'&&!Array.isArray(progress.answers)?progress.answers:{};
      progress.flagged=progress.flagged&&typeof progress.flagged==='object'&&!Array.isArray(progress.flagged)?progress.flagged:{};
      progress.elapsedSeconds=Math.max(0,Number(progress.elapsedSeconds)||0);
      progress.paused=progress.paused===true;
      progress.theme=null;
      progress.timerVisible=typeof progress.timerVisible==='boolean'?progress.timerVisible:null;
      progress.scrollPosition=progress.scrollPosition&&typeof progress.scrollPosition==='object'?progress.scrollPosition:{passage:0,questions:0};
      progress.questionNumber=Math.max(1,Number(progress.questionNumber)||1);
      progress.result=progress.result&&typeof progress.result==='object'&&!Array.isArray(progress.result)?progress.result:null;
      next.articles[id]=progress;
    });
    return next;
  }

  function readingState(){const current=appState();if(!current)throw new Error('BandUp reading state is unavailable.');current.reading=normaliseReadingProgress(current.reading);return current.reading}
  function progressFor(id){const reading=readingState();if(!reading.articles[id])reading.articles[id]=blankProgress();return reading.articles[id]}
  function articleById(id){return articles.find(article=>article.id===id)||null}
  function exercise(article,type){return article.exercises.find(item=>item.type===type)}
  function readingSave(){if(global.bandUpReadingBridge?.save)global.bandUpReadingBridge.save();else global.bandUpReadingBridge?.saveLocal?.()}
  function statusLabel(progress){return progress?.status==='completed'?'Completed':progress?.status==='in-progress'?'In progress':'Not started'}
  function statusClass(progress){return progress?.status==='completed'?'completed':progress?.status==='in-progress'?'in-progress':'not-started'}
  function formatElapsed(seconds){const value=Math.max(0,Number(seconds)||0),minutes=Math.floor(value/60);return`${String(minutes).padStart(2,'0')}:${String(value%60).padStart(2,'0')}`}
  function articleParagraphs(article){return String(article.article||'').trim().split(/\n\s*\n/).filter(Boolean)}
  function systemReadingTheme(){return appState()?.theme||(global.matchMedia?.('(prefers-color-scheme: dark)').matches?'dark':'light')}
  function defaultReadingTheme(){return systemReadingTheme()}
  function currentTheme(){return systemReadingTheme()}
  function readingPalette(theme=currentTheme()){const appearance=appState()?.appearance||{};return theme==='dark'?(appearance.darkAppearance||'dark'):(appearance.lightAppearance||'cream')}
  function syncReadingAppTheme(){const shell=qs('.reading-exam,.read-first-shell');if(!shell)return;const theme=currentTheme(),dark=theme==='dark';shell.dataset.readingTheme=theme;shell.dataset.readingPalette=readingPalette(theme);const button=shell.querySelector('[data-reading-theme-toggle]');if(button){button.textContent=dark?'☀':'☾';button.setAttribute('aria-label',`Switch to ${dark?'day':'night'} appearance`);button.title=`Switch to ${dark?'day':'night'} appearance`}}
  function draftKey(id=activeArticleId){const uid=String(appState()?._cloud?.uid||'local').replace(/[^a-zA-Z0-9_-]/g,'_');return`bandup:reading-draft:v1:${uid}:${id}`}
  function readDraft(id){try{const value=JSON.parse(localStorage.getItem(draftKey(id))||'null');return value?.articleId===id&&value.progress?value:null}catch{return null}}
  function writeDraft(){if(!activeArticleId||!sessionProgress)return;try{localStorage.setItem(draftKey(),JSON.stringify({articleId:activeArticleId,progress:sessionProgress,dirty:sessionDirty,savedAt:new Date().toISOString()}))}catch{}}
  function clearDraft(id=activeArticleId){try{localStorage.removeItem(draftKey(id))}catch{}}
  function markDirty(){sessionDirty=true;if(sessionProgress?.status!=='completed')sessionProgress.status='in-progress';writeDraft()}
  function comparableMap(value={}){return Object.entries(value||{}).sort(([a],[b])=>a.localeCompare(b))}
  function hasMeaningfulSessionChanges(current=sessionProgress,baseline=sessionBaseline){
    if(!current||!baseline)return false;
    if(JSON.stringify(comparableMap(current.answers))!==JSON.stringify(comparableMap(baseline.answers)))return true;
    if(JSON.stringify(comparableMap(current.flagged))!==JSON.stringify(comparableMap(baseline.flagged)))return true;
    if(['phase','paused','timerVisible','questionNumber'].some(key=>JSON.stringify(current[key]??null)!==JSON.stringify(baseline[key]??null)))return true;
    if(Math.abs((Number(current.elapsedSeconds)||0)-(Number(baseline.elapsedSeconds)||0))>=15)return true;
    return ['passage','questions'].some(key=>Math.abs((Number(current.scrollPosition?.[key])||0)-(Number(baseline.scrollPosition?.[key])||0))>=160)
  }

  function questionDescriptors(article){
    const list=[],add=(type,key,prompt,data={})=>list.push({number:list.length+1,type,key,prompt,...data});
    (exercise(article,'comprehension')?.questions||[]).forEach(item=>add('comprehension',`c:${item.id}`,item.question,{id:item.id}));
    (exercise(article,'inference')?.questions||[]).forEach(item=>add('inference',`i:${item.id}`,item.question,{id:item.id,options:item.options||[]}));
    (exercise(article,'vocabulary_in_context')?.items||[]).forEach((item,index)=>add('vocabulary',`v:${index}`,item.expression,{index}));
    (exercise(article,'true_false_not_given')?.statements||[]).forEach(item=>add('tfng',`t:${item.id}`,item.statement,{id:item.id}));
    const discussion=exercise(article,'discussion');if(discussion?.question)add('discussion','d:discussion',discussion.question);
    return list;
  }

  function objectiveResult(article,progress){
    const details=[];
    questionDescriptors(article).filter(item=>item.type==='inference'||item.type==='tfng').forEach(item=>{
      const user=String(progress.answers[item.key]||'').trim();
      const correct=item.type==='inference'?String(article.answerKey?.inference?.[item.id]||''):String(article.answerKey?.trueFalseNotGiven?.[item.id]||'');
      const status=!user?'unanswered':user.toLowerCase()===correct.toLowerCase()?'correct':'incorrect';
      details.push({key:item.key,number:item.number,prompt:item.prompt,userAnswer:user,correctAnswer:correct,status});
    });
    return{correct:details.filter(item=>item.status==='correct').length,total:details.length,details,submittedAt:new Date().toISOString()}
  }

  function reviewDetail(progress,key){return progress.result?.details?.find(item=>item.key===key)||null}
  function answerPresent(progress,item){return String(progress.answers[item.key]??'').trim()!==''}
  function reviewClass(progress,item){const detail=reviewDetail(progress,item.key);return detail?`is-${detail.status}`:''}
  function renderPassage(article){return`<article class="reading-passage"><h1>${escapeHtml(article.title)}</h1><p class="reading-standfirst">${escapeHtml(article.standfirst)}</p>${articleParagraphs(article).map(paragraph=>`<p>${escapeHtml(paragraph)}</p>`).join('')}</article>`}

  function optionControls(article,progress,item,review){
    const current=String(progress.answers[item.key]||'');
    if(item.type==='inference')return`<div class="reading-options">${item.options.map((option,index)=>{const value=String.fromCharCode(65+index);return`<label><input type="radio" name="${escapeHtml(article.id+'-'+item.key)}" value="${value}" data-reading-answer="${escapeHtml(item.key)}" ${current===value?'checked':''} ${review?'disabled':''}><span><b>${value}.</b> ${escapeHtml(option)}</span></label>`}).join('')}</div>`;
    if(item.type==='tfng')return`<div class="reading-options">${['True','False','Not Given'].map(value=>`<label><input type="radio" name="${escapeHtml(article.id+'-'+item.key)}" value="${value}" data-reading-answer="${escapeHtml(item.key)}" ${current===value?'checked':''} ${review?'disabled':''}><span>${value}</span></label>`).join('')}</div>`;
    if(item.type==='vocabulary')return`<input class="reading-answer-short" type="text" value="${escapeHtml(current)}" data-reading-answer="${escapeHtml(item.key)}" aria-label="Contextual meaning of ${escapeHtml(item.prompt)}" ${review?'disabled':''} placeholder="Write a contextual paraphrase">`;
    return`<textarea class="reading-answer-text" data-reading-answer="${escapeHtml(item.key)}" aria-label="Answer to question ${item.number}" ${review?'disabled':''}>${escapeHtml(current)}</textarea>`
  }

  function reviewNote(article,progress,item){
    if(progress.phase!=='review')return'';
    if(item.type==='comprehension')return`<div class="reading-review-note"><b>Answer guidance</b>${escapeHtml(article.answerKey?.comprehensionGuidance?.[item.id]||'No guidance supplied.')}</div>`;
    if(item.type==='vocabulary')return`<div class="reading-review-note"><b>Self-review</b>${escapeHtml(article.answerKey?.vocabularyNote||'Review your paraphrase in context.')}</div>`;
    if(item.type==='discussion')return'<div class="reading-review-note"><b>Speaking extension</b>This response is not included in the reading score.</div>';
    const detail=reviewDetail(progress,item.key);if(!detail)return'';
    return`<div class="reading-review-note"><b>${detail.status==='correct'?'Correct':detail.status==='unanswered'?'Unanswered':'Incorrect'}</b>Your answer: ${escapeHtml(detail.userAnswer||'—')}<br>Correct answer: ${escapeHtml(detail.correctAnswer)}</div>`
  }

  function renderQuestion(article,progress,item){
    const label=item.type==='vocabulary'?`What does “${item.prompt}” mean in this article?`:item.prompt;
    return`<div class="reading-question ${reviewClass(progress,item)}" id="reading-question-${item.number}" data-reading-question="${item.number}" data-reading-key="${escapeHtml(item.key)}"><div class="reading-question-head"><div class="reading-question-number"><span>${item.number}</span><span>${escapeHtml(label)}</span></div>${progress.phase==='review'?'':`<button class="reading-flag ${progress.flagged[item.key]?'active':''}" type="button" data-reading-flag="${escapeHtml(item.key)}" aria-pressed="${progress.flagged[item.key]?'true':'false'}">⚑ Flag</button>`}</div>${optionControls(article,progress,item,progress.phase==='review')}${reviewNote(article,progress,item)}</div>`
  }
  function renderSection(article,progress,type,title){const items=questionDescriptors(article).filter(item=>item.type===type);if(!items.length)return'';const sourceType={comprehension:'comprehension',inference:'inference',vocabulary:'vocabulary_in_context',tfng:'true_false_not_given',discussion:'discussion'}[type],instructions=exercise(article,sourceType)?.instructions||'';return`<section class="reading-section-block"><h2>${escapeHtml(title)}</h2><p class="reading-instructions">${escapeHtml(instructions)}</p>${items.map(item=>renderQuestion(article,progress,item)).join('')}</section>`}
  function resultSummary(progress){if(progress.phase!=='review'||!progress.result)return'';const percentage=progress.result.total?Math.round(progress.result.correct/progress.result.total*100):0;return`<div class="reading-result" aria-live="polite"><strong>${progress.result.correct}/${progress.result.total} graded answers correct</strong><p>${percentage}% · Every graded answer is marked below. Open-ended responses include the supplied guidance for self-review.</p></div>`}
  function renderQuestionSet(article,progress){return`<div class="reading-question-set">${resultSummary(progress)}${renderSection(article,progress,'comprehension','Questions 1–5 · Comprehension')}${renderSection(article,progress,'inference','Questions 6–7 · Inference')}${renderSection(article,progress,'vocabulary','Questions 8–13 · Vocabulary in context')}${renderSection(article,progress,'tfng','Questions 14–16 · True / False / Not Given')}${renderSection(article,progress,'discussion','Question 17 · Discussion extension')}${progress.phase==='review'?`<div class="reading-submit"><button class="exam-plain-button" type="button" data-reading-landing>Back to article</button><button class="reading-primary" type="button" data-reading-retry>Reset & retry</button></div>`:`<div class="reading-submit"><span>Questions 6–7 and 14–16 are automatically graded.</span><button class="reading-primary" type="button" data-reading-submit>Submit answers</button></div>`}</div>`}
  function navButtons(article,progress){return questionDescriptors(article).map(item=>{const detail=reviewDetail(progress,item.key),classes=[answerPresent(progress,item)?'answered':'',progress.flagged[item.key]?'flagged':'',detail?.status||'',progress.questionNumber===item.number?'current':''].filter(Boolean).join(' ');return`<button type="button" class="reading-nav-number ${classes}" data-reading-goto="${item.number}" aria-label="Go to question ${item.number}">${item.number}</button>`}).join('')}

  function timerControls(progress){return progress.timerVisible?`<div class="reading-timer ${timerExpanded?'expanded':''}" aria-label="Reading timer"><button class="reading-clock" id="readingClock" type="button" data-reading-timer-expand aria-expanded="${timerExpanded?'true':'false'}" aria-label="${timerExpanded?'Hide':'Show'} timer controls">${formatElapsed(progress.elapsedSeconds)}</button><div class="reading-timer-actions"><button class="reading-tool-button" type="button" data-reading-timer-toggle aria-label="${progress.paused?'Resume':'Pause'} timer" title="${progress.paused?'Resume':'Pause'} timer">${progress.paused?'▶':'Ⅱ'}</button><button class="reading-tool-button" type="button" data-reading-timer-reset aria-label="Reset timer" title="Reset timer">↻</button></div></div>`:'<button class="reading-tool-button reading-show-timer" type="button" data-reading-show-timer>Show timer</button>'}
  function appearanceControl(){const dark=currentTheme()==='dark';return`<button class="reading-tool-button reading-appearance-toggle" type="button" data-reading-theme-toggle aria-label="Switch to ${dark?'day':'night'} appearance" title="Switch to ${dark?'day':'night'} appearance">${dark?'☀':'☾'}</button>`}
  function setFocusMode(enabled){focusMode=Boolean(enabled);document.body.classList.toggle('reading-focus-mode',focusMode);const shell=qs('.reading-exam');shell?.classList.toggle('is-focus-mode',focusMode);const button=qs('[data-reading-focus-toggle]');if(button){button.classList.toggle('active',focusMode);button.textContent=focusMode?'Exit focus':'Focus';button.setAttribute('aria-pressed',String(focusMode));button.setAttribute('aria-label',focusMode?'Exit Focus Mode':'Enter Focus Mode')}}
  function leaveWorkspaceChrome(){focusMode=false;timerExpanded=false;document.body.classList.remove('reading-focus-mode')}
  function removeExamWorkspace(){document.querySelector('body > .reading-exam')?.remove()}
  function renderExamWorkspace(article,progress){
    removeExamWorkspace();const root=qs('#readingRoot');root.innerHTML=`<div class="reading-exam show-${mobilePanel} ${focusMode?'is-focus-mode':''}" data-reading-theme="${currentTheme()}" data-reading-palette="${readingPalette(currentTheme())}"><header class="reading-exam-head"><div class="reading-exam-title"><b>${escapeHtml(article.title)}</b><small>${progress.mode==='exam'?'Exam Practice':'Read First · Questions'} · ${escapeHtml(article.level)}</small></div><div class="reading-exam-tools"><div class="reading-mobile-switch" role="group" aria-label="Reading workspace panel"><button class="exam-plain-button ${mobilePanel==='passage'?'active':''}" type="button" data-reading-panel="passage">Passage</button><button class="exam-plain-button ${mobilePanel==='questions'?'active':''}" type="button" data-reading-panel="questions">Questions</button></div>${timerControls(progress)}${appearanceControl()}<button class="exam-plain-button reading-focus-toggle ${focusMode?'active':''}" type="button" data-reading-focus-toggle aria-pressed="${focusMode?'true':'false'}" aria-label="${focusMode?'Exit Focus Mode':'Enter Focus Mode'}">${focusMode?'Exit focus':'Focus'}</button><button class="exam-plain-button reading-exit-button" type="button" data-reading-exit>Exit</button></div></header><main class="reading-panels"><section class="reading-panel reading-passage-panel" aria-label="Reading passage">${renderPassage(article)}</section><section class="reading-panel reading-questions-panel" aria-label="Reading questions">${renderQuestionSet(article,progress)}</section></main><footer class="reading-exam-foot" aria-label="Question navigation">${navButtons(article,progress)}</footer></div>`;document.body.appendChild(root.firstElementChild);setFocusMode(focusMode);
    bindWorkspace(article,progress);restoreScroll();startTimer(progress)
  }
  function renderReadFirst(article,progress){
    stopTimer();removeExamWorkspace();const root=qs('#readingRoot');root.innerHTML=`<div class="read-first-shell" data-reading-theme="${currentTheme()}" data-reading-palette="${readingPalette(currentTheme())}"><div class="read-first-actions"><button class="reading-workspace-button" type="button" data-reading-exit>← Article</button><div class="read-first-tools">${timerControls(progress)}${appearanceControl()}</div></div>${renderPassage(article)}<div class="read-first-actions"><span></span><button class="reading-workspace-button primary" type="button" data-reading-start-questions>Start questions →</button></div></div>`;
    bindCommonControls(progress);root.querySelector('[data-reading-exit]').onclick=requestExit;root.querySelector('[data-reading-start-questions]').onclick=()=>{progress.phase='questions';progress.status='in-progress';markDirty();mobilePanel='questions';renderReadingWorkspace(false)};restoreScroll();startTimer(progress)
  }

  function bindCommonControls(progress){
    qs('[data-reading-timer-expand]')?.addEventListener('click',()=>{timerExpanded=!timerExpanded;const timer=qs('.reading-timer'),trigger=qs('[data-reading-timer-expand]');timer?.classList.toggle('expanded',timerExpanded);trigger?.setAttribute('aria-expanded',String(timerExpanded));trigger?.setAttribute('aria-label',timerExpanded?'Hide timer controls':'Show timer controls')});
    qs('[data-reading-timer-toggle]')?.addEventListener('click',()=>toggleTimer(progress));
    qs('[data-reading-timer-reset]')?.addEventListener('click',()=>resetReadingTimer(progress));
    qs('[data-reading-show-timer]')?.addEventListener('click',()=>{progress.timerVisible=true;markDirty();renderReadingWorkspace(false)});
    qs('[data-reading-theme-toggle]')?.addEventListener('click',()=>{if(typeof global.toggleBandUpTheme==='function')global.toggleBandUpTheme();else qs('#themeBtn')?.click()});
  }
  function bindWorkspace(article,progress){
    bindCommonControls(progress);
    qsa('[data-reading-answer]').forEach(control=>{const event=control.type==='radio'?'change':'input';control.addEventListener(event,()=>{progress.answers[control.dataset.readingAnswer]=control.value;markDirty();updateNav(article,progress)})});
    qsa('[data-reading-flag]').forEach(button=>button.onclick=()=>{progress.flagged[button.dataset.readingFlag]=!progress.flagged[button.dataset.readingFlag];markDirty();button.classList.toggle('active',progress.flagged[button.dataset.readingFlag]);button.setAttribute('aria-pressed',String(Boolean(progress.flagged[button.dataset.readingFlag])));updateNav(article,progress)});
    qsa('[data-reading-goto]').forEach(button=>button.onclick=()=>{mobilePanel='questions';progress.questionNumber=Number(button.dataset.readingGoto);markDirty();const shell=qs('.reading-exam');shell?.classList.remove('show-passage');shell?.classList.add('show-questions');qsa('[data-reading-panel]').forEach(item=>item.classList.toggle('active',item.dataset.readingPanel==='questions'));qsa('[data-reading-goto]').forEach(item=>item.classList.toggle('current',item===button));qs(`#reading-question-${button.dataset.readingGoto}`)?.scrollIntoView({behavior:'smooth',block:'start'})});
    qsa('[data-reading-panel]').forEach(button=>button.onclick=()=>{mobilePanel=button.dataset.readingPanel;const shell=qs('.reading-exam');shell.classList.toggle('show-passage',mobilePanel==='passage');shell.classList.toggle('show-questions',mobilePanel==='questions');qsa('[data-reading-panel]').forEach(item=>item.classList.toggle('active',item===button));if(sessionDirty)writeDraft()});
    qs('[data-reading-focus-toggle]')?.addEventListener('click',()=>setFocusMode(!focusMode));
    qs('[data-reading-exit]')?.addEventListener('click',requestExit);qs('[data-reading-submit]')?.addEventListener('click',()=>submitReading(article,progress));qs('[data-reading-retry]')?.addEventListener('click',()=>resetArticle(article.id,true));qsa('[data-reading-landing]').forEach(button=>button.onclick=()=>renderArticleLanding(article.id,true));
    qsa('.reading-panel').forEach(panel=>panel.addEventListener('scroll',()=>captureScroll(panel),{passive:true}));
  }
  function captureScroll(panel){clearTimeout(scrollDraftHandle);scrollDraftHandle=setTimeout(()=>{if(!sessionProgress)return;const key=panel.classList.contains('reading-passage-panel')?'passage':'questions';sessionProgress.scrollPosition[key]=Math.round(panel.scrollTop);if(Math.abs(sessionProgress.scrollPosition[key]-(Number(sessionBaseline?.scrollPosition?.[key])||0))>=160)markDirty();else if(sessionDirty)writeDraft()},250)}
  function restoreScroll(){setTimeout(()=>{const passage=qs('.reading-passage-panel'),questions=qs('.reading-questions-panel'),shell=qs('.read-first-shell');if(passage)passage.scrollTop=Number(sessionProgress?.scrollPosition?.passage)||0;if(questions)questions.scrollTop=Number(sessionProgress?.scrollPosition?.questions)||0;if(shell&&sessionProgress?.scrollPosition?.passage)global.scrollTo?.(0,sessionProgress.scrollPosition.passage)},0)}
  function updateNav(article,progress){questionDescriptors(article).forEach(item=>{const button=qs(`[data-reading-goto="${item.number}"]`);if(!button)return;button.classList.toggle('answered',answerPresent(progress,item));button.classList.toggle('flagged',Boolean(progress.flagged[item.key]))})}

  function startTimer(progress){stopTimer();if(progress.phase==='review'||progress.paused)return;timerHandle=setInterval(()=>{progress.elapsedSeconds++;const clock=qs('#readingClock');if(clock)clock.textContent=formatElapsed(progress.elapsedSeconds);if(!sessionDirty&&Math.abs(progress.elapsedSeconds-(Number(sessionBaseline?.elapsedSeconds)||0))>=15)markDirty();else if(sessionDirty&&progress.elapsedSeconds%5===0)writeDraft()},1000)}
  function stopTimer(){if(timerHandle){clearInterval(timerHandle);timerHandle=null}}
  function toggleTimer(progress){progress.paused=!progress.paused;markDirty();if(progress.paused)stopTimer();renderReadingWorkspace(false)}
  function resetReadingTimer(progress){if(progress.elapsedSeconds>0&&!confirm(`Reset timer to 00:00?`))return;progress.elapsedSeconds=0;progress.paused=false;markDirty();renderReadingWorkspace(false)}

  function submitReading(article,progress){const preview=objectiveResult(article,progress),unanswered=preview.details.filter(item=>item.status==='unanswered').length;if(unanswered&&!confirm(`${unanswered} graded question${unanswered===1?' is':'s are'} unanswered. Submit anyway?`))return;progress.result=preview;progress.status='completed';progress.phase='review';progress.paused=true;progress.completedAt=new Date().toISOString();commitSession();stopTimer();renderReadingWorkspace(false)}
  function commitSession(){if(!activeArticleId||!sessionProgress)return;Object.assign(progressFor(activeArticleId),clone(sessionProgress));readingSave();sessionBaseline=clone(sessionProgress);sessionDirty=false;clearDraft()}
  function initialiseSession(article,useDraft=true){const official=progressFor(article.id),draft=useDraft?readDraft(article.id):null;sessionBaseline=clone(official);sessionProgress=clone(draft?.progress||official);sessionDirty=Boolean(draft?.dirty);sessionProgress.theme=null;if(sessionProgress.timerVisible===null)sessionProgress.timerVisible=readingState().settings.showTimer;return sessionProgress}

  function levelSummary(level){const group=articles.filter(article=>article.level===level),reading=appState()?.reading?.articles||{},completed=group.filter(article=>reading[article.id]?.status==='completed').length,inProgress=group.filter(article=>reading[article.id]?.status==='in-progress').length;return{completed,inProgress}}
  function setReadingHistory(view,{replace=false}={}){if(!historyEnabled||!global.history?.pushState)return;const state={bandupReading:true,view,level:selectedLevel,articleId:activeArticleId};global.history[replace?'replaceState':'pushState'](state,'',global.location?.href)}
  function renderLevelLibrary(push=false){
    leaveWorkspaceChrome();removeExamWorkspace();
    stopTimer();screen='levels';selectedLevel='';activeArticleId='';sessionProgress=null;const root=qs('#readingRoot');root.innerHTML=`<div class="section-head reading-library-head"><div><div class="eyebrow">Reading · Articles</div><h2>Choose your level</h2></div><span>${articles.length} articles</span></div><div class="reading-level-grid">${levels.map(level=>{const summary=levelSummary(level);return`<button class="reading-level-card" type="button" data-reading-level="${escapeHtml(level)}"><span class="reading-level-name">${escapeHtml(level)}</span><b>25 articles</b><small>${summary.completed?`${summary.completed} completed`:''}${summary.completed&&summary.inProgress?' · ':''}${summary.inProgress?`${summary.inProgress} in progress`:summary.completed?'':'Not started'}</small></button>`}).join('')}</div>`;qsa('[data-reading-level]').forEach(button=>button.onclick=()=>renderArticleList(button.dataset.readingLevel,true));if(push)setReadingHistory('levels')
  }
  function renderArticleList(level,push=false){
    leaveWorkspaceChrome();removeExamWorkspace();
    stopTimer();screen='articles';selectedLevel=level;activeArticleId='';const root=qs('#readingRoot'),current=appState(),matches=articles.filter(article=>article.level===level&&article.title.toLowerCase().includes(searchTerm.toLowerCase()));root.innerHTML=`<div class="section-head reading-library-head"><div><button class="reading-back-link" type="button" data-reading-levels>← All levels</button><div class="eyebrow">Reading · ${escapeHtml(level)}</div><h2>${escapeHtml(level)} articles</h2><span>Choose an article to view its details and reading modes.</span></div><span>25 articles</span></div><div class="reading-toolbar"><input id="readingSearch" type="search" value="${escapeHtml(searchTerm)}" placeholder="Search this level…" aria-label="Search ${escapeHtml(level)} articles"></div><div class="article-library">${matches.map(article=>{const progress=current?.reading?.articles?.[article.id];return`<button class="article-row" type="button" data-reading-article="${escapeHtml(article.id)}"><span><b>${escapeHtml(article.title)}</b><small>${progress?.status==='completed'?'Review available':progress?.status==='in-progress'?'Saved session available':'Choose a reading mode'}</small></span><span class="article-state ${statusClass(progress)}"><i></i>${statusLabel(progress)}</span></button>`}).join('')}</div>${matches.length?'':'<div class="reading-empty">No articles match that search.</div>'}`;qs('[data-reading-levels]').onclick=()=>renderLevelLibrary(true);qs('#readingSearch').oninput=event=>{searchTerm=event.target.value;renderArticleList(level,false)};qsa('[data-reading-article]').forEach(button=>button.onclick=()=>renderArticleLanding(button.dataset.readingArticle,true));if(push)setReadingHistory('articles')
  }
  function renderArticleLanding(id,push=false){
    leaveWorkspaceChrome();removeExamWorkspace();
    stopTimer();const article=articleById(id);if(!article)return;activeArticleId=id;selectedLevel=article.level;screen='landing';sessionProgress=null;sessionBaseline=null;sessionDirty=false;const progress=progressFor(id),settings=readingState().settings,defaultMode=settings.defaultMode,hasProgress=progress.status!=='not-started',hasContinue=progress.status==='in-progress'&&progress.mode&&progress.phase,completed=progress.status==='completed'&&progress.result,root=qs('#readingRoot');root.innerHTML=`<article class="card reading-landing"><button class="reading-back-link" type="button" data-reading-articles>← ${escapeHtml(article.level)} articles</button><div class="reading-landing-meta"><span>${escapeHtml(article.level)}</span><span class="article-state ${statusClass(progress)}"><i></i>${statusLabel(progress)}</span></div><h2>${escapeHtml(article.title)}</h2><p class="reading-landing-standfirst">${escapeHtml(article.standfirst)}</p>${completed?`<div class="reading-saved-result"><b>${progress.result.correct}/${progress.result.total} graded answers correct</b><span>Submitted result saved</span></div>`:''}${hasContinue?`<button class="reading-primary reading-continue" type="button" data-reading-continue>Continue</button>`:''}${!hasContinue&&defaultMode!=='ask'?`<button class="reading-primary reading-continue" type="button" data-reading-default-start>Start ${defaultMode==='exam'?'Exam Practice':'Read First'}</button>`:''}<div class="reading-mode-grid"><button class="reading-mode-option ${defaultMode==='exam'?'is-default':''}" type="button" data-reading-mode="exam"><b>Exam Practice${defaultMode==='exam'?'<small>Default</small>':''}</b><span>Read the passage and answer questions together.</span></button><button class="reading-mode-option ${defaultMode==='read-first'?'is-default':''}" type="button" data-reading-mode="read-first"><b>Read First${defaultMode==='read-first'?'<small>Default</small>':''}</b><span>Read without questions, then complete the exercises.</span></button></div><div class="reading-landing-actions">${completed?'<button class="button" type="button" data-reading-review>Review result</button>':''}${hasProgress?'<button class="button reading-reset-progress" type="button" data-reading-reset>Reset progress</button>':''}</div></article>`;
    qs('[data-reading-articles]').onclick=()=>renderArticleList(article.level,true);qs('[data-reading-continue]')?.addEventListener('click',()=>continueArticle(article));qs('[data-reading-default-start]')?.addEventListener('click',()=>startArticle(article,defaultMode));qs('[data-reading-review]')?.addEventListener('click',()=>reviewArticle(article));qsa('[data-reading-mode]').forEach(button=>button.onclick=()=>startArticle(article,button.dataset.readingMode));qs('[data-reading-reset]')?.addEventListener('click',()=>resetArticle(id,false));if(push)setReadingHistory('landing')
  }
  function startArticle(article,mode){
    const official=progressFor(article.id);if(official.status==='completed'&&!confirm('Start a new attempt? Your submitted result will be replaced only after you confirm this reset.'))return;if(official.status==='completed'){resetArticleData(article.id);}
    const progress=progressFor(article.id);progress.mode=mode;progress.phase=mode==='read-first'?'reading':'questions';progress.status='in-progress';progress.paused=false;progress.theme=null;if(progress.timerVisible===null)progress.timerVisible=readingState().settings.showTimer;progress.startedAt=progress.startedAt||new Date().toISOString();readingSave();initialiseSession(article,false);screen='workspace';mobilePanel=mode==='read-first'?'passage':'questions';setReadingHistory('workspace');renderReadingWorkspace(false)
  }
  function continueArticle(article){initialiseSession(article,true);screen='workspace';mobilePanel=sessionProgress.mode==='read-first'&&sessionProgress.phase==='reading'?'passage':'questions';setReadingHistory('workspace');renderReadingWorkspace(false)}
  function reviewArticle(article){initialiseSession(article,false);sessionProgress.phase='review';sessionProgress.paused=true;screen='workspace';setReadingHistory('workspace');renderReadingWorkspace(false)}
  function renderReadingWorkspace(push=false){const article=articleById(activeArticleId),progress=sessionProgress||article&&initialiseSession(article,true);if(!article||!progress){renderLevelLibrary(false);return}screen='workspace';if(push)setReadingHistory('workspace');if(progress.mode==='read-first'&&progress.phase==='reading')renderReadFirst(article,progress);else renderExamWorkspace(article,progress)}

  function showExitDialog(){
    const modal=document.createElement('div');modal.className='reading-dialog-backdrop';modal.innerHTML=`<div class="reading-dialog" role="dialog" aria-modal="true" aria-labelledby="readingExitTitle"><h2 id="readingExitTitle">Save your progress?</h2><p>Your current answers, timer and reading position can be saved for Continue.</p><div class="reading-dialog-actions"><button class="button primary" type="button" data-exit-save>Save & Exit</button><button class="button" type="button" data-exit-discard>Exit without saving</button><button class="button" type="button" data-exit-cancel>Cancel</button></div></div>`;document.body.appendChild(modal);modal.querySelector('[data-exit-save]').onclick=()=>{commitSession();modal.remove();renderArticleLanding(activeArticleId,true)};modal.querySelector('[data-exit-discard]').onclick=()=>{sessionProgress=clone(sessionBaseline);sessionDirty=false;clearDraft();modal.remove();renderArticleLanding(activeArticleId,true)};modal.querySelector('[data-exit-cancel]').onclick=()=>{modal.remove();startTimer(sessionProgress)};modal.querySelector('[data-exit-cancel]').focus()
  }
  function requestExit(){stopTimer();sessionDirty=hasMeaningfulSessionChanges();if(sessionDirty&&readingState().settings.confirmExit){writeDraft();showExitDialog()}else if(sessionDirty){commitSession();renderArticleLanding(activeArticleId,true)}else{clearDraft();renderArticleLanding(activeArticleId,true)}}
  function resetArticleData(id){const reading=readingState();delete reading.articles[id];clearDraft(id);readingSave()}
  function resetArticle(id,retry){const article=articleById(id);if(!article)return;if(!confirm(`Reset progress for this article?\n\nThis will remove saved answers, timer state, completion status and unfinished session progress.`))return;stopTimer();resetArticleData(id);sessionProgress=null;sessionBaseline=null;sessionDirty=false;renderArticleLanding(id,true);if(retry)setTimeout(()=>qs('[data-reading-mode="exam"]')?.focus(),0)}

  function renderReading(){
    const route=global.history?.state?.bandupReading?global.history.state:null;
    if(route?.articleId&&articleById(route.articleId)){activeArticleId=route.articleId;selectedLevel=articleById(route.articleId).level;if(route.view==='workspace'){initialiseSession(articleById(activeArticleId),true);renderReadingWorkspace(false)}else renderArticleLanding(activeArticleId,false)}
    else if(route?.view==='articles'&&levels.includes(route.level))renderArticleList(route.level,false);else{renderLevelLibrary(false);setReadingHistory('levels',{replace:true})}
  }
  function renderReadingLibrary(){renderLevelLibrary(false)}
  function openReadingArticle(id){renderArticleLanding(id,true)}
  function openReadingLevel(level){if(levels.includes(level))renderArticleList(level,true)}
  function clearRecoveryDrafts(){let removed=0;const prefix=draftKey('');try{for(let index=localStorage.length-1;index>=0;index--){const key=localStorage.key(index);if(key?.startsWith(prefix)){localStorage.removeItem(key);removed++}}}catch{}return removed}
  function pauseReading(){stopTimer();if(sessionProgress&&hasMeaningfulSessionChanges())writeDraft()}
  if(global.addEventListener)global.addEventListener('popstate',event=>{if(!event.state?.bandupReading)return;historyEnabled=false;const route=event.state;if(route.view==='levels')renderLevelLibrary(false);else if(route.view==='articles')renderArticleList(route.level,false);else if(route.articleId&&route.view==='landing')renderArticleLanding(route.articleId,false);else if(route.articleId&&route.view==='workspace'){activeArticleId=route.articleId;initialiseSession(articleById(route.articleId),true);renderReadingWorkspace(false)}historyEnabled=true});

  global.BANDUP_READING_ARTICLES=articles;
  global.normaliseReadingProgress=normaliseReadingProgress;
  global.renderReading=renderReading;
  global.renderReadingLibrary=renderReadingLibrary;
  global.openReadingArticle=openReadingArticle;
  global.openReadingLevel=openReadingLevel;
  global.clearReadingRecoveryDrafts=clearRecoveryDrafts;
  global.pauseReading=pauseReading;
  global.syncReadingAppTheme=syncReadingAppTheme;
  global.BANDUP_READING_TEST_API=Object.freeze({normaliseReadingProgress,questionDescriptors,objectiveResult,blankProgress,formatElapsed,statusLabel,hasMeaningfulSessionChanges});
})(window);

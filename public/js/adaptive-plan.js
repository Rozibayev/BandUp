(function initialiseAdaptivePlanner(global){
  'use strict';

  const SKILLS=['Listening','Reading','Writing','Speaking'];
  const roundFive=value=>Math.max(5,Math.round(value/5)*5);
  const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
  const dateKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  const atNoon=value=>new Date(`${value}T12:00:00`);

  function phaseFor(remaining){
    if(remaining===0)return'exam';
    if(remaining===1)return'reset';
    if(remaining<=7)return'final';
    if(remaining<=21)return'intensive';
    if(remaining<=42)return'building';
    return'foundation';
  }

  const phaseLabels={exam:'Exam day',reset:'Pre-exam reset',final:'Final stretch',intensive:'Intensive exam practice',building:'Skill-building phase',foundation:'Foundation and language growth'};

  function skillNeed(skill,current,target,priority,evidence={}){
    const numericCurrent=Number(current),hasCurrent=current!==null&&current!==''&&Number.isFinite(numericCurrent),gap=hasCurrent?Math.max(0,target-numericCurrent):0.6;
    const productive=skill==='Writing'?1.22:skill==='Speaking'?1.14:1;
    const highBand=1+Math.max(0,target-6.5)*(skill==='Writing'?0.2:skill==='Speaking'?0.17:0.12);
    const gapPressure=1+Math.min(3,gap)*0.72;
    const recent=1+clamp(Number(evidence.weakness)||0,0,0.45);
    return Math.max(0.5,productive*highBand*gapPressure*priority*recent);
  }

  function chooseSkills(needs,count,dayIndex){
    const ranked=SKILLS.slice().sort((a,b)=>needs[b]-needs[a]);
    if(count>=4)return ranked;
    const chosen=[ranked[0]],pool=[];
    ranked.slice(1).forEach(skill=>{const repeats=Math.max(1,Math.round(needs[skill]*2));for(let index=0;index<repeats;index++)pool.push(skill)});
    let cursor=dayIndex%Math.max(1,pool.length),guard=0;
    while(chosen.length<count&&guard<pool.length*3){const skill=pool[cursor%pool.length];if(skill&&!chosen.includes(skill))chosen.push(skill);cursor++;guard++}
    ranked.forEach(skill=>{if(chosen.length<count&&!chosen.includes(skill))chosen.push(skill)});
    return chosen;
  }

  function allocateMinutes(skills,needs,budget){
    const minimum=skills.length===1?budget:Math.min(45,Math.floor(budget/skills.length/5)*5),result={};
    skills.forEach(skill=>result[skill]=minimum);
    let remaining=budget-minimum*skills.length;
    const total=skills.reduce((sum,skill)=>sum+needs[skill],0);
    skills.forEach((skill,index)=>{if(index===skills.length-1){result[skill]+=remaining;return}const share=roundFive(remaining*(needs[skill]/total));const addition=Math.min(remaining,share);result[skill]+=addition;remaining-=addition});
    return result;
  }

  const practiceChoices={
    Listening:{foundation:['Podcast or documentary listening with focused notes','Targeted Listening section'],building:['Timed Listening sections 2–4','Full Listening test'],intensive:['Full Listening test','Timed weak-section practice'],final:['Selective timed Listening section','Targeted Listening weak-area drill'],reset:['Light familiar podcast or Listening Section 1'],exam:['Short English listening warm-up']},
    Reading:{foundation:['Read a quality article and write a short summary','Untimed Reading passage with careful analysis'],building:['Two timed Reading passages','Full Reading test'],intensive:['Full Reading test','Timed passage targeting a weak question type'],final:['Selective timed Reading passage','Review-driven Reading drill'],reset:['Light article reading — no timing pressure'],exam:['Short familiar reading warm-up']},
    Writing:{foundation:['Develop and write one strong body paragraph','Plan two questions and write one response section'],building:['Timed Writing Task 1','Timed Writing Task 2'],intensive:['Timed Writing Task 2','Timed Writing Task 1'],final:['Rewrite a weak response under a selective time limit','Plan and write one targeted response'],reset:['Review one familiar outline — no full response'],exam:['Review familiar structures only']},
    Speaking:{foundation:['Part 1 and Part 2 fluency practice','Part 2 ideas and vocabulary practice'],building:['Part 2 plus linked Part 3 practice','Full speaking-part sequence'],intensive:['Complete Speaking mock','Targeted Part 2 and Part 3 practice'],final:['Short speaking mock focused on weak answers','Selective Part 1, Part 2 and Part 3 practice'],reset:['One relaxed cue card, then stop'],exam:['Brief spoken English warm-up']}
  };

  const reviewChoices={
    Listening:['Review mistakes and difficult questions','Check the transcript and record recurring traps','Review timing, spelling and distractors'],
    Reading:['Review wrong answers and timing issues','Analyse evidence for every uncertain answer','Update the Reading error log'],
    Writing:['Review structure, grammar, vocabulary and task response','Compare the response with the criteria and rewrite weak sentences','Correct repeated language and organisation problems'],
    Speaking:['Review weak answers, vocabulary gaps and repeated issues','Note hesitation, repetition and missing development','Improve two weak answers and practise them again']
  };

  function practiceLabel(skill,phase,total,dayIndex){
    const options=practiceChoices[skill][phase]||practiceChoices[skill].building;
    if(skill==='Listening'&&total>=60&&['building','intensive'].includes(phase))return'Full Listening test';
    if(skill==='Reading'&&total>=90&&['building','intensive'].includes(phase))return'Full Reading test';
    if(skill==='Writing'&&total>=65&&['building','intensive'].includes(phase))return dayIndex%2?'Timed Writing Task 2':'Timed Writing Task 1';
    if(skill==='Speaking'&&total>=60&&phase==='intensive')return'Complete Speaking mock';
    return options[dayIndex%options.length];
  }

  function taskAlternatives(skill,kind,phase){return kind==='review'?reviewChoices[skill]:[...(practiceChoices[skill][phase]||practiceChoices[skill].building)];}

  function buildSkillTasks(skill,total,phase,dayIndex,generation,evidence){
    const weakness=clamp(Number(evidence?.weakness)||0,0,0.45),reviewShare=clamp(0.3+weakness*0.2,0.28,0.42),practice=practiceLabel(skill,phase,total,dayIndex),fixed=practice==='Full Listening test'?35:practice==='Full Reading test'?60:practice.includes('Task 2')?40:practice.includes('Task 1')?20:practice==='Complete Speaking mock'?15:null,reviewBounds={Listening:[10,15],Reading:[15,25],Writing:[15,30],Speaking:[10,25]}[skill],reviewMax=Math.min(reviewBounds[1],total-10),reviewMin=Math.min(reviewBounds[0],reviewMax),base=`g${generation}-${skill.toLowerCase()}-${dayIndex}`,alternatives=taskAlternatives(skill,'practice',phase);let reviewMinutes=clamp(roundFive(total*reviewShare),reviewMin,reviewMax),practiceMinutes=fixed&&total-fixed>=reviewMin?fixed:total-reviewMinutes,extraMinutes=total-practiceMinutes-reviewMinutes,tasks=[{id:`${base}-practice`,skill,kind:'practice',label:practice,duration:practiceMinutes,skipped:false,alternatives}];
    if(extraMinutes>=10||(fixed&&extraMinutes>=5)){const extra=alternatives.find(label=>label!==practice)||`Additional targeted ${skill} practice`;tasks.push({id:`${base}-practice-extra`,skill,kind:'practice',label:extra,duration:extraMinutes,skipped:false,alternatives})}else{practiceMinutes+=extraMinutes;tasks[0].duration=practiceMinutes}
    tasks.push({id:`${base}-review`,skill,kind:'review',label:reviewChoices[skill][dayIndex%reviewChoices[skill].length],duration:reviewMinutes,skipped:false,alternatives:taskAlternatives(skill,'review',phase)});
    return tasks;
  }

  function adjustedBudget(base,remaining,dayIndex){
    if(remaining===0)return Math.min(30,base);
    if(remaining===1)return Math.min(60,base);
    if(remaining<=3)return roundFive(base*0.65);
    if(remaining>42&&dayIndex%7===6)return roundFive(base*0.72);
    return base;
  }

  function generatePlan({startDate,examDate,dailyMinutes,currentLevels,targets,priorities,evidence={},generation=1,maxDays=366}){
    const start=atNoon(startDate),exam=atNoon(examDate),totalDays=Math.min(maxDays,Math.max(0,Math.round((exam-start)/86400000))+1),needs={};
    SKILLS.forEach(skill=>needs[skill]=skillNeed(skill,currentLevels?.[skill],Number(targets?.[skill])||7,Number(priorities?.[skill])||1,evidence[skill]));
    const days={};
    for(let index=0;index<totalDays;index++){
      const date=new Date(start);date.setDate(date.getDate()+index);const remaining=Math.max(0,Math.round((exam-date)/86400000)),phase=phaseFor(remaining),budget=adjustedBudget(dailyMinutes,remaining,index),skillCount=budget<=90?1:budget<=150?2:budget<=240?3:4,skills=chooseSkills(needs,skillCount,index),allocations=allocateMinutes(skills,needs,budget),tasks=skills.flatMap(skill=>buildSkillTasks(skill,allocations[skill],phase,index,generation,evidence[skill]));
      days[dateKey(date)]={dateKey:dateKey(date),phase,phaseLabel:phaseLabels[phase],remaining,focus:skills.join(' + '),plannedMinutes:tasks.reduce((sum,task)=>sum+task.duration,0),tasks};
    }
    return{days,needs};
  }

  global.BANDUP_ADAPTIVE_PLANNER=Object.freeze({SKILLS:Object.freeze(SKILLS),phaseFor,phaseLabels:Object.freeze(phaseLabels),skillNeed,generatePlan,taskAlternatives});
})(window);

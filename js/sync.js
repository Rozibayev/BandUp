export const LEGACY_STORAGE_KEY='ieltsCC';
export const LEGACY_MIGRATION_ID='local-state-v1';
export const TARGET_SCHEMA_VERSION=2;
export const APP_VERSION='6.4.0-step6.4';

const isObject=value=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
const clone=value=>JSON.parse(JSON.stringify(value));
const entries=value=>isObject(value)?Object.entries(value):[];
const validDateKey=value=>/^\d{4}-\d{2}-\d{2}$/.test(value);

function stableValue(value){
  if(Array.isArray(value))return value.map(stableValue);
  if(isObject(value))return Object.keys(value).sort().reduce((result,key)=>{if(value[key]!==undefined)result[key]=stableValue(value[key]);return result},{});
  return value;
}

export function stableStringify(value){return JSON.stringify(stableValue(value))}

function logicalValue(value){
  if(!isObject(value))return value;
  const result=clone(value);delete result.updatedAt;return result;
}

function sameLogicalValue(left,right){return stableStringify(logicalValue(left))===stableStringify(logicalValue(right))}

function fieldChanges(before={},after={}){
  const changes=[];
  new Set([...Object.keys(before||{}),...Object.keys(after||{})]).forEach(key=>{
    if(key==='updatedAt'||sameLogicalValue(before?.[key],after?.[key]))return;
    changes.push(key in (after||{})?{path:[key],value:clone(after[key])}:{path:[key],deleted:true});
  });
  return changes;
}

function dailyFieldChanges(before={},after={}){
  const changes=[];
  if(!sameLogicalValue(before.practiceCount,after.practiceCount))changes.push({path:['practiceCount'],value:clone(after.practiceCount)});
  ['agendaTasks','plannerTasks'].forEach(group=>{
    const previous=before[group]||{},next=after[group]||{};
    new Set([...Object.keys(previous),...Object.keys(next)]).forEach(key=>{
      if(sameLogicalValue(previous[key],next[key]))return;
      changes.push(key in next?{path:[group,key],value:clone(next[key])}:{path:[group,key],deleted:true});
    });
  });
  return changes;
}

export function buildWriteIntent(beforeBundle={},afterBundle={}){
  const intent={core:fieldChanges(beforeBundle.core||{},afterBundle.core||{}),documents:{},deletions:{}};
  ['cueCards','dailyProgress','practiceHistory','writingHistory','bookmarks'].forEach(group=>{
    const before=beforeBundle[group]||{},after=afterBundle[group]||{},documents={},deletions=[];
    Object.entries(after).forEach(([id,value])=>{
      if(group==='practiceHistory'&&before[id])return;
      if(sameLogicalValue(before[id],value))return;
      const fields=before[id]?(group==='dailyProgress'?dailyFieldChanges(before[id],value):fieldChanges(before[id],value)):fieldChanges({},value);
      documents[id]={mustExist:true,fields};
    });
    if(group!=='practiceHistory')Object.keys(before).filter(id=>!(id in after)).forEach(id=>deletions.push(id));
    intent.documents[group]=documents;intent.deletions[group]=deletions;
  });
  return intent;
}

function valueAtPath(value,path){let current=value;for(const part of path){if(!isObject(current)||!(part in current))return{exists:false};current=current[part]}return{exists:true,value:current}}

export function bundleSatisfiesIntent(bundle={},intent={}){
  const matches=(document,change)=>{const actual=valueAtPath(document,change.path);return change.deleted?!actual.exists:actual.exists&&sameLogicalValue(actual.value,change.value)};
  if(!(intent.core||[]).every(change=>matches(bundle.core||{},change)))return false;
  return Object.entries(intent.documents||{}).every(([group,documents])=>
    Object.entries(documents).every(([id,expectation])=>Boolean(bundle[group]?.[id])&&expectation.fields.every(change=>matches(bundle[group][id],change)))&&
    (intent.deletions?.[group]||[]).every(id=>!bundle[group]?.[id])
  );
}

export function writeIntentIsEmpty(intent={}){
  return!(intent.core?.length||Object.values(intent.documents||{}).some(documents=>Object.keys(documents).length)||Object.values(intent.deletions||{}).some(ids=>ids.length));
}

export async function checksumBundle(bundle){
  const bytes=new TextEncoder().encode(stableStringify(bundleForIntegrity(bundle)));
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return[...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
}

export function deterministicAttemptId({cardId,date,seconds}){
  const safeDate=String(date||'unknown').replace(/[^0-9A-Za-z]/g,'');
  return`legacy-${cardId}-${safeDate}-${Number(seconds)||0}`;
}

function normaliseHistory(value){
  if(Array.isArray(value))return Object.fromEntries(value.map((item,index)=>[item?.id||`legacy-item-${index}`,item]).filter(([,item])=>isObject(item)));
  return isObject(value)?value:{};
}

function makeCueCards(localState){
  const supportCards=isObject(localState.supportState?.cards)?localState.supportState.cards:{};
  const ids=new Set([
    ...Object.keys(localState.status||{}),...Object.keys(localState.notes||{}),...Object.keys(localState.lastTiming||{}),
    ...Object.keys(localState.favourites||{}),...Object.keys(localState.bookmarks||{}),...Object.keys(supportCards)
  ]);
  const result={};
  [...ids].sort((a,b)=>Number(a)-Number(b)).forEach(cardId=>{
    const support=isObject(supportCards[cardId])?supportCards[cardId]:{};
    result[String(cardId)]={
      status:localState.status?.[cardId]||'Not practiced',
      notes:String(localState.notes?.[cardId]||''),
      favourite:localState.favourites?.[cardId]===true,
      bookmarked:localState.bookmarks?.[cardId]===true,
      supportState:{
        expanded:support.expanded===true,
        ideasOpen:Array.isArray(support.ideasOpen)?[...new Set(support.ideasOpen.map(Number).filter(Number.isInteger))].sort((a,b)=>a-b):[],
        sampleVocabOpen:support.sampleVocabOpen===true
      },
      lastTiming:isObject(localState.lastTiming?.[cardId])?{
        seconds:Number(localState.lastTiming[cardId].seconds)||0,
        date:String(localState.lastTiming[cardId].date||'')
      }:null
    };
  });
  return result;
}

function makeDailyProgress(localState){
  const result={};
  const ensure=dateKey=>result[dateKey]||(result[dateKey]={agendaTasks:{},plannerTasks:{},practiceCount:Number(localState.practiceDays?.[dateKey])||0});
  entries(localState.tasks).forEach(([key,completed])=>{const match=key.match(/^(\d{4}-\d{2}-\d{2})-(.+)$/);if(match&&validDateKey(match[1]))ensure(match[1]).agendaTasks[match[2]]=completed===true});
  entries(localState.planner).forEach(([key,completed])=>{const match=key.match(/^(\d{4}-\d{2}-\d{2})-(.+)$/);if(match&&validDateKey(match[1]))ensure(match[1]).plannerTasks[match[2]]=completed===true});
  entries(localState.practiceDays).forEach(([dateKey,count])=>{if(validDateKey(dateKey))ensure(dateKey).practiceCount=Number(count)||0});
  return result;
}

function makePracticeHistory(localState){
  const result={};
  entries(normaliseHistory(localState.speakingHistory)).forEach(([attemptId,item])=>{
    if(!isObject(item))return;
    result[String(attemptId)]={cardId:String(item.cardId||''),durationSeconds:Number(item.durationSeconds??item.seconds)||0,completedAt:String(item.completedAt||item.date||''),source:String(item.source||'imported'),createdAt:String(item.createdAt||item.completedAt||item.date||'')};
  });
  entries(localState.lastTiming).forEach(([cardId,item])=>{
    if(!isObject(item))return;
    const alreadyPresent=Object.values(result).some(entry=>entry.cardId===String(cardId)&&entry.completedAt===String(item.date||'')&&entry.durationSeconds===(Number(item.seconds)||0));
    if(!alreadyPresent){const id=deterministicAttemptId({cardId,date:item.date,seconds:item.seconds});result[id]={cardId:String(cardId),durationSeconds:Number(item.seconds)||0,completedAt:String(item.date||''),source:'legacy-last-timing',createdAt:String(item.date||'')}}
  });
  return result;
}

function makeWritingHistory(localState){
  const result={};
  entries(normaliseHistory(localState.writingHistory)).forEach(([entryId,item])=>{if(isObject(item))result[String(entryId)]={taskType:String(item.taskType||''),prompt:String(item.prompt||''),response:String(item.response||''),evaluation:isObject(item.evaluation)?clone(item.evaluation):{},createdAt:String(item.createdAt||''),updatedAt:String(item.updatedAt||item.createdAt||'')}});
  return result;
}

function makeBookmarks(localState){
  const result={};
  entries(localState.bookmarks).forEach(([bookmarkId,item])=>{
    if(item===true&&!/^\d+$/.test(bookmarkId))result[String(bookmarkId)]={type:'general',targetId:String(bookmarkId),createdAt:''};
    else if(isObject(item))result[String(bookmarkId)]={type:String(item.type||'general'),targetId:String(item.targetId||bookmarkId),createdAt:String(item.createdAt||'')};
  });
  return result;
}

export function buildCloudBundle(localState={}){
  return{
    core:{schemaVersion:TARGET_SCHEMA_VERSION,examDate:localState.examDate||null,targets:{Listening:Number(localState.targets?.Listening)||0,Reading:Number(localState.targets?.Reading)||0,Writing:Number(localState.targets?.Writing)||0,Speaking:Number(localState.targets?.Speaking)||0},preferences:{theme:localState.theme==='dark'?'dark':'light'},selectedCueCard:Number(localState.selected)||1,activeSupportTab:['vocab','ideas','sample'].includes(localState.supportState?.activeTab)?localState.supportState.activeTab:'vocab',practiceCount:Number(localState.practiceCount)||0},
    cueCards:makeCueCards(localState),
    dailyProgress:makeDailyProgress(localState),
    practiceHistory:makePracticeHistory(localState),
    writingHistory:makeWritingHistory(localState),
    bookmarks:makeBookmarks(localState)
  };
}

export function bundleForIntegrity(bundle){
  const clean=clone(bundle||{});
  const stripTimestamps=value=>{if(!isObject(value))return;delete value.updatedAt;Object.values(value).forEach(item=>{if(isObject(item))stripTimestamps(item)})};
  stripTimestamps(clean);
  return clean;
}

export function bundleCounts(bundle){return{core:bundle?.core?1:0,cueCards:Object.keys(bundle?.cueCards||{}).length,dailyProgress:Object.keys(bundle?.dailyProgress||{}).length,practiceHistory:Object.keys(bundle?.practiceHistory||{}).length,writingHistory:Object.keys(bundle?.writingHistory||{}).length,bookmarks:Object.keys(bundle?.bookmarks||{}).length}}

export function totalDocumentCount(bundle){return Object.values(bundleCounts(bundle)).reduce((sum,count)=>sum+count,0)}

export function hasMeaningfulLocalData(state={}){
  const targetChanged=['Listening','Reading','Writing','Speaking'].some(skill=>Number(state.targets?.[skill]??7)!==7);
  return Boolean(state.examDate||targetChanged||state.theme==='dark'||Object.keys(state.status||{}).length||Object.keys(state.notes||{}).length||Object.keys(state.tasks||{}).length||Object.keys(state.planner||{}).length||Object.keys(state.practiceDays||{}).length||Number(state.practiceCount)||Object.keys(state.lastTiming||{}).length||Object.keys(state.favourites||{}).length||Object.keys(state.bookmarks||{}).length||Object.keys(state.speakingHistory||{}).length||Object.keys(state.writingHistory||{}).length||Object.keys(state.supportState?.cards||{}).length||state.selected&&Number(state.selected)!==1||state.examDate);
}

export function hasCloudData(bundle){return totalDocumentCount(bundle)>0}

export function cloudBundleToLocalState(bundle,baseState={}){
  const next=clone(baseState||{}),core=bundle?.core||{};
  next.schemaVersion=TARGET_SCHEMA_VERSION;
  next.examDate=core.examDate||'';
  next.targets={...(core.targets||next.targets||{})};
  next.theme=core.preferences?.theme||next.theme||'light';
  next.selected=Number(core.selectedCueCard)||1;
  next.practiceCount=Number(core.practiceCount)||0;
  next.status={};next.notes={};next.lastTiming={};next.favourites={};const cueBookmarks={};next.supportState={activeTab:core.activeSupportTab||'vocab',cards:{}};
  entries(bundle?.cueCards).forEach(([cardId,item])=>{next.status[cardId]=item.status||'Not practiced';if(item.notes)next.notes[cardId]=item.notes;if(item.lastTiming)next.lastTiming[cardId]=clone(item.lastTiming);if(item.favourite)next.favourites[cardId]=true;if(item.bookmarked)cueBookmarks[cardId]=true;next.supportState.cards[cardId]=clone(item.supportState||{})});
  next.tasks={};next.planner={};next.practiceDays={};
  entries(bundle?.dailyProgress).forEach(([dateKey,item])=>{entries(item.agendaTasks).forEach(([taskId,value])=>next.tasks[`${dateKey}-${taskId}`]=value===true);entries(item.plannerTasks).forEach(([taskId,value])=>next.planner[`${dateKey}-${taskId}`]=value===true);if(Number(item.practiceCount))next.practiceDays[dateKey]=Number(item.practiceCount)});
  next.speakingHistory=clone(bundle?.practiceHistory||{});
  next.writingHistory=clone(bundle?.writingHistory||{});
  next.bookmarks={...cueBookmarks,...clone(bundle?.bookmarks||{})};
  return next;
}

export function migrationSummary(state,bundle){return{sourceSchemaVersion:Number(state?.schemaVersion)||1,targetSchemaVersion:TARGET_SCHEMA_VERSION,counts:bundleCounts(bundle),documents:totalDocumentCount(bundle)}}

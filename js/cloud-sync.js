import{collection,deleteDoc,deleteField,doc,getDocFromServer,onSnapshot,onSnapshotsInSync,serverTimestamp,setDoc,updateDoc}from'https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js';
import{userCollections,userPaths}from'./database.js';
import{buildCloudBundle,buildWriteIntent,bundleSatisfiesIntent,checksumBundle,cloudBundleToLocalState,stableStringify,writeIntentIsEmpty}from'./sync.js';

const GROUPS=['cueCards','dailyProgress','practiceHistory','writingHistory','bookmarks'];
const LISTENER_KEYS=['core',...GROUPS];
const groupPath={cueCards:userPaths.cueCard,dailyProgress:userPaths.dailyProgress,practiceHistory:userPaths.practiceAttempt,writingHistory:userPaths.writingEntry,bookmarks:userPaths.bookmark};
const clone=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
const timestamp=()=>new Date().toLocaleString();

function comparable(value){const result=clone(value);if(result&&typeof result==='object'&&!Array.isArray(result))delete result.updatedAt;return result??null}
function same(a,b){return stableStringify(comparable(a))===stableStringify(comparable(b))}
function changedFields(before={},after={}){return Object.fromEntries(Object.keys(after).filter(key=>key!=='updatedAt'&&!same(before?.[key],after[key])).map(key=>[key,clone(after[key])]))}
function changedDailyFields(before={},after={}){const patch={};['practiceCount'].forEach(key=>{if(!same(before[key],after[key]))patch[key]=clone(after[key])});['agendaTasks','plannerTasks'].forEach(group=>{const previous=before[group]||{},next=after[group]||{};new Set([...Object.keys(previous),...Object.keys(next)]).forEach(key=>{if(!same(previous[key],next[key]))patch[`${group}.${key}`]=key in next?next[key]:deleteField()})});return patch}

function diagnosticError(stage,error,details={}){
  const sourceCode=String(error?.code||''),category=sourceCode==='permission-denied'?'permission-denied':sourceCode==='unauthenticated'?'authentication-unavailable':sourceCode==='deadline-exceeded'?'timeout':stage;
  const result=new Error(error?.message||`Cloud synchronization failed during ${stage}.`,{cause:error});
  result.code=`bandup/${category}`;result.syncStage=stage;result.sourceCode=sourceCode;result.details=details;return result;
}

export function createCloudSync({db,uid,localBridge,initialBundle,report,reportError,getAuthenticatedUid=()=>uid}){
  let active=true,currentBundle=clone(initialBundle),listenerBundle=clone(initialBundle),localTimer=null,remoteTimer=null,applyingRemote=false,writeInFlight=false,pendingLocalWrite=null,remoteRevision=0,remotePending=false,lastRemoteStatus='Cloud progress updated',latestLocalSequence=0,confirmedLocalSequence=0,confirmationGuard=null,revisionFloors={};
  const listenerReady=new Set(),unsubscribers=[];

  function diagnosticContext(extra={}){return{authenticatedUid:getAuthenticatedUid?.()||null,snapshotOwnerUid:localBridge.getLocalOwnerUid?.()||localBridge.getState()?._cloud?.uid||null,targetOwnerUid:uid,revision:latestLocalSequence,...extra}}
  function logFailure(error,extra={}){console.error('[BandUp Firestore]',diagnosticContext({stage:error.syncStage||'unexpected-internal-exception',operationType:error.operationType||'unknown',functionName:error.functionName||'unknown',documentPath:error.documentPath||null,code:error.code||'unknown',firebaseCode:error.sourceCode||error.cause?.code||'',message:error.message,...extra}))}
  function operationFailure(stage,error,operation){const wrapped=diagnosticError(stage,error,diagnosticContext({operationType:operation.type,functionName:operation.functionName,documentPath:operation.path}));wrapped.operationType=operation.type;wrapped.functionName=operation.functionName;wrapped.documentPath=operation.path;return wrapped}
  function onInternalError(error){if(!active)return;const wrapped=error.syncStage?error:diagnosticError('unexpected-internal-exception',error,diagnosticContext());logFailure(wrapped);reportError?.(wrapped);report?.({lastSyncStatus:'Cloud synchronization encountered an internal error',cloudStatus:'error'})}

  function listenersReady(){return LISTENER_KEYS.every(key=>listenerReady.has(key))}

  async function applyRemote(revision,status){
    if(!active||revision!==remoteRevision)return;
    if(localTimer||writeInFlight||pendingLocalWrite||confirmedLocalSequence<latestLocalSequence){remotePending=true;return}
    applyingRemote=true;
    try{
      const snapshotBundle=clone(listenerBundle);
      if(confirmationGuard&&!bundleSatisfiesIntent(snapshotBundle,confirmationGuard)){
        report?.({lastSyncStatus:'Waiting for the latest cloud revision…',cloudStatus:'saving'});remotePending=true;return;
      }
      confirmationGuard=null;currentBundle=clone(snapshotBundle);
      const checksum=await checksumBundle(snapshotBundle);
      if(!active||revision!==remoteRevision)return;
      const currentLocal=localBridge.getState(),next=cloudBundleToLocalState(snapshotBundle,currentLocal);
      localBridge.replaceStateFromCloud(next);
      localBridge.setCloudMetadata({uid,checksum,lastCloudReadAt:new Date().toISOString(),migrationComplete:true,dirty:false});
      report?.({lastReadTime:timestamp(),lastSyncStatus:status,cloudStatus:navigator.onLine?'synced':'offline'});
    }finally{applyingRemote=false}
  }

  function scheduleRemoteApply(status=lastRemoteStatus){
    lastRemoteStatus=status;remotePending=true;
    if(!listenersReady()||localTimer||writeInFlight||pendingLocalWrite||confirmedLocalSequence<latestLocalSequence)return;
    clearTimeout(remoteTimer);const revision=remoteRevision;
    remoteTimer=setTimeout(()=>{remotePending=false;applyRemote(revision,lastRemoteStatus).catch(onInternalError)},80);
  }

  function acceptSnapshot(snapshot){
    if(snapshot.metadata.hasPendingWrites)return false;
    if(navigator.onLine&&snapshot.metadata.fromCache){report?.({lastSyncStatus:'Cached data ready · waiting for server',cloudStatus:'saving'});return false}
    return true;
  }

  function revisionOf(value){
    const stamp=value?.updatedAt;
    if(typeof stamp?.toMillis==='function')return stamp.toMillis();
    if(Number.isFinite(stamp?.seconds))return stamp.seconds*1000+Math.floor((stamp.nanoseconds||0)/1e6);
    const parsed=Date.parse(stamp);return Number.isFinite(parsed)?parsed:0;
  }

  function setRevisionFloors(bundle){
    revisionFloors={core:revisionOf(bundle.core)};
    GROUPS.forEach(group=>revisionFloors[group]=Object.fromEntries(Object.entries(bundle[group]||{}).map(([id,value])=>[id,revisionOf(value)])));
  }

  function meetsRevisionFloor(key,value){
    const floor=revisionFloors[key];if(floor===undefined)return true;
    if(key==='core')return revisionOf(value)>=floor;
    return Object.entries(floor).every(([id,revision])=>Boolean(value[id])&&revisionOf(value[id])>=revision);
  }

  async function readWriteConfirmation(intent,baseline){
    const confirmed=clone(baseline),requests=[];
    if(intent.core?.length)requests.push({group:'core',id:'core',reference:doc(db,userPaths.core(uid))});
    GROUPS.forEach(group=>{
      const ids=new Set([...Object.keys(intent.documents?.[group]||{}),...(intent.deletions?.[group]||[])]);
      ids.forEach(id=>requests.push({group,id,reference:doc(db,groupPath[group](uid,id))}));
    });
    const snapshots=await Promise.all(requests.map(async request=>{
      try{return{...request,snapshot:await getDocFromServer(request.reference)}}catch(error){throw operationFailure('server-read-back-failed',error,{type:'read-back',functionName:'getDocFromServer',path:request.reference.path})}
    }));
    snapshots.forEach(({group,id,snapshot})=>{
      if(group==='core'){confirmed.core=snapshot.exists()?snapshot.data():null;return}
      confirmed[group]||={};if(snapshot.exists())confirmed[group][id]=snapshot.data();else delete confirmed[group][id];
    });
    return{bundle:confirmed,documentsRead:requests.length};
  }

  function ingestSnapshot(key,value,fromCache){
    if(!meetsRevisionFloor(key,value)){report?.({lastSyncStatus:'Ignored an older cloud revision',cloudStatus:'saving'});return}
    delete revisionFloors[key];
    listenerBundle[key]=value;listenerReady.add(key);remoteRevision++;remotePending=true;
    lastRemoteStatus=fromCache?'Loaded cached cloud progress':'Cloud progress updated';
  }

  async function writeChanges(request){
    if(!active)return;
    if(writeInFlight){pendingLocalWrite={bundle:clone(request.bundle),sequence:request.sequence};return}
    const nextBundle=request.bundle,sequence=request.sequence,operations=[],beforeBundle=clone(currentBundle),intent=buildWriteIntent(currentBundle,nextBundle);
    if(writeIntentIsEmpty(intent)){
      confirmedLocalSequence=Math.max(confirmedLocalSequence,sequence);
      if(sequence===latestLocalSequence){const checksum=await checksumBundle(currentBundle);localBridge.setCloudMetadata({uid,checksum,lastCloudReadAt:new Date().toISOString(),migrationComplete:true,dirty:false});report?.({lastSyncStatus:'Synced',cloudStatus:navigator.onLine?'synced':'offline'})}
      if(remotePending)scheduleRemoteApply();return;
    }
    const corePatch=changedFields(currentBundle.core,nextBundle.core);
    if(Object.keys(corePatch).length){const path=userPaths.core(uid),reference=doc(db,path);operations.push({type:'write',functionName:'setDoc',path,run:()=>setDoc(reference,{...corePatch,updatedAt:serverTimestamp()},{merge:true})})}
    GROUPS.forEach(group=>{
      const before=currentBundle[group]||{},after=nextBundle[group]||{};
      Object.entries(after).forEach(([id,value])=>{
        if(group==='practiceHistory'&&before[id])return;
        if(!same(before[id],value)){
          const reference=doc(db,groupPath[group](uid,id));
          const path=groupPath[group](uid,id);
          if(before[id]&&group==='dailyProgress')operations.push({type:'write',functionName:'updateDoc',path,run:()=>updateDoc(reference,{...changedDailyFields(before[id],value),updatedAt:serverTimestamp()})});
          else{const patch=before[id]?changedFields(before[id],value):clone(value);operations.push({type:'write',functionName:'setDoc',path,run:()=>setDoc(reference,{...patch,updatedAt:serverTimestamp()},{merge:true})})}
        }
      });
      if(group!=='practiceHistory')Object.keys(before).filter(id=>!(id in after)).forEach(id=>{const path=groupPath[group](uid,id),reference=doc(db,path);operations.push({type:'write',functionName:'deleteDoc',path,run:()=>deleteDoc(reference)})});
    });
    writeInFlight=true;
    report?.({lastSyncStatus:navigator.onLine?'Saving cloud changes…':'Offline · changes queued',cloudStatus:navigator.onLine?'saving':'offline'});
    try{
      try{await Promise.all(operations.map(async operation=>{try{return await operation.run()}catch(error){throw operationFailure('write-failed',error,operation)}}))}catch(error){throw error.syncStage?error:diagnosticError('write-failed',error,diagnosticContext({sequence,operations:operations.length}))}
      if(!active)return;
      report?.({lastSyncStatus:'Confirming latest cloud revision…',cloudStatus:'saving'});
      let confirmation;
      try{confirmation=await readWriteConfirmation(intent,beforeBundle)}catch(error){throw error.syncStage?error:diagnosticError('server-read-back-failed',error,diagnosticContext({sequence}))}
      if(!bundleSatisfiesIntent(confirmation.bundle,intent))throw diagnosticError('confirmation-mismatch',new Error('Firestore returned a different value for at least one field in the latest write.'),{sequence,documentsRead:confirmation.documentsRead});
      currentBundle=clone(confirmation.bundle);confirmationGuard=intent;setRevisionFloors(confirmation.bundle);confirmedLocalSequence=Math.max(confirmedLocalSequence,sequence);remoteRevision++;
      if(sequence===latestLocalSequence&&!pendingLocalWrite){
        listenerBundle=clone(confirmation.bundle);listenerReady.add('core');GROUPS.forEach(group=>listenerReady.add(group));
        const checksum=await checksumBundle(confirmation.bundle),now=new Date().toISOString();
        if(sequence===latestLocalSequence&&!pendingLocalWrite){localBridge.setCloudMetadata({uid,checksum,lastCloudReadAt:now,lastCloudWriteAt:now,migrationComplete:true,dirty:false});report?.({lastReadTime:timestamp(),lastWriteTime:timestamp(),lastSyncStatus:'Latest cloud revision confirmed',cloudStatus:'synced'})}
      }
    }catch(error){
      currentBundle=beforeBundle;
      if(active){logFailure(error);reportError?.(error);report?.({lastSyncStatus:navigator.onLine?`Sync failed: ${error.syncStage||'unexpected internal exception'}`:'Offline · changes remain queued',cloudStatus:navigator.onLine?'error':'offline'})}
    }finally{
      writeInFlight=false;
      if(pendingLocalWrite){const pending=pendingLocalWrite;pendingLocalWrite=null;writeChanges(pending)}
      else if(remotePending)scheduleRemoteApply();
    }
  }

  function scheduleLocalState(localState){
    if(!active||applyingRemote)return;
    const sequence=++latestLocalSequence;
    pendingLocalWrite={bundle:buildCloudBundle(localState),sequence};
    clearTimeout(localTimer);
    if(writeInFlight){localTimer=null;report?.({lastSyncStatus:navigator.onLine?'Saving latest changes…':'Offline · changes queued',cloudStatus:navigator.onLine?'saving':'offline'});return}
    localTimer=setTimeout(()=>{localTimer=null;const next=pendingLocalWrite;pendingLocalWrite=null;writeChanges(next)},400);
    report?.({lastSyncStatus:navigator.onLine?'Saving…':'Offline · changes queued',cloudStatus:navigator.onLine?'saving':'offline'});
  }

  const listenerError=(functionName,path)=>error=>{if(!active)return;const wrapped=operationFailure('listener-failed',error,{type:'listener',functionName,path});logFailure(wrapped);reportError?.(wrapped);report?.({lastSyncStatus:'Cloud listener unavailable · local mode active',cloudStatus:'error'})};
  unsubscribers.push(onSnapshot(doc(db,userPaths.core(uid)),{includeMetadataChanges:true},snapshot=>{
    if(!active||!snapshot.exists()||!acceptSnapshot(snapshot))return;
    ingestSnapshot('core',snapshot.data(),snapshot.metadata.fromCache);
  },listenerError('onSnapshot',userPaths.core(uid))));
  GROUPS.forEach(group=>unsubscribers.push(onSnapshot(collection(db,userCollections[group](uid)),{includeMetadataChanges:true},snapshot=>{
    if(!active||!acceptSnapshot(snapshot))return;
    ingestSnapshot(group,Object.fromEntries(snapshot.docs.map(item=>[item.id,item.data()])),snapshot.metadata.fromCache);
  },listenerError('onSnapshot',userCollections[group](uid)))));
  unsubscribers.push(onSnapshotsInSync(db,()=>{if(active&&listenersReady()&&remotePending)scheduleRemoteApply()}));

  return Object.freeze({
    scheduleLocalState,
    stop(){active=false;clearTimeout(localTimer);clearTimeout(remoteTimer);unsubscribers.splice(0).forEach(unsubscribe=>unsubscribe());report?.({lastSyncStatus:'Cloud sync stopped'})}
  });
}

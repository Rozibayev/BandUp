import{collection,doc,getDoc,getDocFromServer,getDocs,getDocsFromServer,serverTimestamp,writeBatch}from'https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js';
import{userCollections,userPaths}from'./database.js';
import{APP_VERSION,LEGACY_MIGRATION_ID,TARGET_SCHEMA_VERSION,bundleCounts,checksumBundle}from'./sync.js';

const COLLECTION_KEYS=['cueCards','dailyProgress','practiceHistory','writingHistory','bookmarks'];
const clone=value=>JSON.parse(JSON.stringify(value));
const nowLabel=()=>new Date().toLocaleString();

function reportRead(report,status){report?.({lastReadTime:nowLabel(),lastSyncStatus:status})}
function reportWrite(report,status){report?.({lastWriteTime:nowLabel(),lastSyncStatus:status})}
function logFirestoreFailure(error,{operationType,functionName,documentPath,batchOperations,targetOwnerUid,getAuthenticatedUid,snapshotOwnerUid,revision='migration'}={}){
  console.error('[BandUp Firestore]',{operationType:operationType||'unknown',functionName:functionName||'unknown',documentPath:documentPath||null,batchOperations:batchOperations||null,authenticatedUid:getAuthenticatedUid?.()||null,snapshotOwnerUid:snapshotOwnerUid?.()||snapshotOwnerUid||null,targetOwnerUid:targetOwnerUid||null,revision,firebaseCode:error?.code||'',message:error?.message||String(error)});
}

async function readDocument(reference,requireServer=false,diagnostics={}){
  try{
    if(requireServer)return await getDocFromServer(reference);
    if(navigator.onLine){try{return await getDocFromServer(reference)}catch(error){if(error?.code==='permission-denied'||error?.code==='unauthenticated')throw error}}
    return await getDoc(reference);
  }catch(error){logFirestoreFailure(error,{...diagnostics,operationType:requireServer?'read-back':'read',functionName:requireServer?'getDocFromServer':'readDocument',documentPath:reference.path});throw error}
}

async function readDocuments(reference,requireServer=false,diagnostics={}){
  try{
    if(requireServer)return await getDocsFromServer(reference);
    if(navigator.onLine){try{return await getDocsFromServer(reference)}catch(error){if(error?.code==='permission-denied'||error?.code==='unauthenticated')throw error}}
    return await getDocs(reference);
  }catch(error){logFirestoreFailure(error,{...diagnostics,operationType:requireServer?'read-back':'read',functionName:requireServer?'getDocsFromServer':'readDocuments',documentPath:reference.path});throw error}
}

export async function readMigrationRecord(db,uid,report,diagnostics={}){
  const snapshot=await readDocument(doc(db,userPaths.migration(uid,LEGACY_MIGRATION_ID)),false,{...diagnostics,targetOwnerUid:uid});
  reportRead(report,'Migration status checked');
  return snapshot.exists()?snapshot.data():null;
}

async function readCollection(db,path,requireServer=false,diagnostics={}){
  const snapshot=await readDocuments(collection(db,path),requireServer,diagnostics);
  return Object.fromEntries(snapshot.docs.map(item=>[item.id,item.data()]));
}

export async function readCloudBundle(db,uid,report,{requireServer=false,diagnostics={}}={}){
  const [core,...groups]=await Promise.all([
    readDocument(doc(db,userPaths.core(uid)),requireServer,{...diagnostics,targetOwnerUid:uid}),
    ...COLLECTION_KEYS.map(key=>readCollection(db,userCollections[key](uid),requireServer,{...diagnostics,targetOwnerUid:uid}))
  ]);
  const bundle={core:core.exists()?core.data():null};
  COLLECTION_KEYS.forEach((key,index)=>bundle[key]=groups[index]);
  reportRead(report,'Cloud progress read');
  return{root:null,bundle,fromCache:core.metadata.fromCache};
}

function documentEntries(uid,bundle){
  const result=[{path:userPaths.core(uid),data:{...clone(bundle.core),updatedAt:serverTimestamp()}}];
  const factories={cueCards:userPaths.cueCard,dailyProgress:userPaths.dailyProgress,practiceHistory:userPaths.practiceAttempt,writingHistory:userPaths.writingEntry,bookmarks:userPaths.bookmark};
  COLLECTION_KEYS.forEach(key=>Object.entries(bundle[key]||{}).forEach(([id,data])=>result.push({path:factories[key](uid,id),data:{...clone(data),updatedAt:serverTimestamp()}})));
  return result;
}

async function commitOperations(db,operations,diagnostics={}){
  for(let offset=0;offset<operations.length;offset+=400){
    const batch=writeBatch(db);
    operations.slice(offset,offset+400).forEach(operation=>operation.type==='delete'?batch.delete(doc(db,operation.path)):batch.set(doc(db,operation.path),operation.data,{merge:operation.merge===true}));
    try{await batch.commit()}catch(error){const batchOperations=operations.slice(offset,offset+400).map(operation=>({operation:operation.type==='delete'?'delete':'set',path:operation.path,merge:operation.merge===true})),paths=batchOperations.map(operation=>operation.path);logFirestoreFailure(error,{...diagnostics,operationType:'write',functionName:'writeBatch.commit',documentPath:paths.length===1?paths[0]:paths,batchOperations});throw error}
  }
}

async function staleDocumentDeletes(db,uid,bundle,diagnostics={}){
  const operations=[];
  await Promise.all(COLLECTION_KEYS.map(async key=>{
    const existing=await readDocuments(collection(db,userCollections[key](uid)),false,{...diagnostics,targetOwnerUid:uid});
    const wanted=new Set(Object.keys(bundle[key]||{}));
    existing.docs.forEach(item=>{if(!wanted.has(item.id))operations.push({type:'delete',path:`${userCollections[key](uid)}/${item.id}`})});
  }));
  return operations;
}

export async function validateCloudBundle(db,uid,expectedBundle,report,diagnostics={}){
  const expectedChecksum=await checksumBundle(expectedBundle);
  const cloud=await readCloudBundle(db,uid,report,{requireServer:true,diagnostics});
  const actualChecksum=await checksumBundle(cloud.bundle);
  const expectedCounts=bundleCounts(expectedBundle),actualCounts=bundleCounts(cloud.bundle);
  const countsMatch=JSON.stringify(expectedCounts)===JSON.stringify(actualCounts);
  const keyValuesMatch=cloud.bundle.core?.examDate===expectedBundle.core?.examDate&&cloud.bundle.core?.selectedCueCard===expectedBundle.core?.selectedCueCard&&cloud.bundle.core?.schemaVersion===TARGET_SCHEMA_VERSION;
  return{valid:expectedChecksum===actualChecksum&&countsMatch&&keyValuesMatch,expectedChecksum,actualChecksum,expectedCounts,actualCounts,keyValuesMatch,cloud};
}

export async function migrateLocalBundle({db,uid,localState,bundle,replaceCloud=false,report,diagnostics={}}){
  const migrationPath=userPaths.migration(uid,LEGACY_MIGRATION_ID),checksum=await checksumBundle(bundle),sourceSchemaVersion=Number(localState.schemaVersion)||1;
  const startRecord={status:'in_progress',sourceSchemaVersion,targetSchemaVersion:TARGET_SCHEMA_VERSION,startedAt:serverTimestamp(),completedAt:null,checksum,documentsWritten:0,documentCounts:bundleCounts(bundle),failedItems:[],applicationVersion:APP_VERSION,updatedAt:serverTimestamp()};
  const previousRecord=replaceCloud?await readMigrationRecord(db,uid,report,diagnostics):null,preserveCompletedRecord=previousRecord?.status==='completed';
  try{
    if(!preserveCompletedRecord){await commitOperations(db,[{path:migrationPath,data:startRecord}],{...diagnostics,targetOwnerUid:uid});reportWrite(report,'Migration started')}
    const deletes=replaceCloud?await staleDocumentDeletes(db,uid,bundle,diagnostics):[];
    const writes=documentEntries(uid,bundle);
    await commitOperations(db,[...deletes,...writes],{...diagnostics,targetOwnerUid:uid});
    reportWrite(report,'Migration uploaded · validating');
    const validation=await validateCloudBundle(db,uid,bundle,report,diagnostics);
    if(!validation.valid)throw Object.assign(new Error('Cloud validation did not match the local backup.'),{code:'bandup/validation-failed',validation});
    await commitOperations(db,[{path:migrationPath,data:{status:'completed',sourceSchemaVersion,targetSchemaVersion:TARGET_SCHEMA_VERSION,completedAt:serverTimestamp(),checksum,documentsWritten:writes.length,documentCounts:bundleCounts(bundle),failedItems:[],applicationVersion:APP_VERSION,updatedAt:serverTimestamp()},merge:true}],{...diagnostics,targetOwnerUid:uid});
    reportWrite(report,'Migration complete · cloud sync active');
    return{checksum,documentsWritten:writes.length,validation};
  }catch(error){
    if(!preserveCompletedRecord)try{await commitOperations(db,[{path:migrationPath,data:{status:'failed',sourceSchemaVersion,targetSchemaVersion:TARGET_SCHEMA_VERSION,completedAt:null,checksum,documentsWritten:0,documentCounts:bundleCounts(bundle),failedItems:[String(error.code||error.message||error)],applicationVersion:APP_VERSION,updatedAt:serverTimestamp()},merge:true}],{...diagnostics,targetOwnerUid:uid});reportWrite(report,'Migration failed · local data unchanged')}catch(recordError){console.warn('BandUp could not record the migration failure.',recordError)}
    throw error;
  }
}

export function cloudBundleCanBeAdopted(bundle){
  const core=bundle?.core,required=['schemaVersion','examDate','targets','preferences','selectedCueCard','activeSupportTab','practiceCount'];
  return Boolean(core&&core.schemaVersion===TARGET_SCHEMA_VERSION&&required.every(key=>Object.prototype.hasOwnProperty.call(core,key)));
}

export async function adoptCloudBundle({db,uid,bundle,report,diagnostics={}}){
  const validation=await validateCloudBundle(db,uid,bundle,report,diagnostics);
  if(!validation.valid)throw Object.assign(new Error('The selected cloud version could not be validated.'),{code:'bandup/cloud-adoption-validation-failed',validation});
  const checksum=validation.actualChecksum,documentCounts=bundleCounts(bundle),documentsWritten=0;
  await commitOperations(db,[{path:userPaths.migration(uid,LEGACY_MIGRATION_ID),data:{status:'completed',sourceSchemaVersion:TARGET_SCHEMA_VERSION,targetSchemaVersion:TARGET_SCHEMA_VERSION,startedAt:serverTimestamp(),completedAt:serverTimestamp(),checksum,documentsWritten,documentCounts,failedItems:[],applicationVersion:APP_VERSION,updatedAt:serverTimestamp()}}],{...diagnostics,targetOwnerUid:uid});
  reportWrite(report,'Cloud version adopted · cloud sync active');
  return{checksum,documentsWritten,validation};
}

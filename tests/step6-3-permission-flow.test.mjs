import assert from'node:assert/strict';
import{mkdtemp,readFile,writeFile}from'node:fs/promises';
import{tmpdir}from'node:os';
import{join}from'node:path';
import{pathToFileURL}from'node:url';
import{buildCloudBundle}from'../js/sync.js';

Object.defineProperty(globalThis,'navigator',{value:{onLine:true},configurable:true});
const temporary=await mkdtemp(join(tmpdir(),'bandup-step63-permission-')),mockPath=join(temporary,'firestore.mjs'),modulePath=join(temporary,'migration.mjs');
await writeFile(mockPath,`
const clone=value=>value===undefined?undefined:structuredClone(value);let clock=2000;
const resolved=value=>{if(value?.__serverTimestamp)return{seconds:++clock,nanoseconds:0};if(Array.isArray(value))return value.map(resolved);if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,resolved(item)]));return value};
const documentSnapshot=(db,path)=>({exists:()=>db.docs.has(path),data:()=>clone(db.docs.get(path)),metadata:{fromCache:false}});
const collectionSnapshot=(db,path)=>({docs:[...db.docs].filter(([key])=>key.startsWith(path+'/')&&!key.slice(path.length+1).includes('/')).map(([key,value])=>({id:key.slice(path.length+1),data:()=>clone(value)}))});
export const __test={createDb(initial){return{docs:new Map(Object.entries(clone(initial))),writes:[]}},resetWrites(db){db.writes=[]}};
export const doc=(db,path)=>({db,path});export const collection=(db,path)=>({db,path});export const serverTimestamp=()=>({__serverTimestamp:true});
export const getDoc=reference=>Promise.resolve(documentSnapshot(reference.db,reference.path));export const getDocFromServer=getDoc;
export const getDocs=reference=>Promise.resolve(collectionSnapshot(reference.db,reference.path));export const getDocsFromServer=getDocs;
export function writeBatch(db){const operations=[];return{set(reference,data,options={}){operations.push({type:'set',reference,data,options})},delete(reference){operations.push({type:'delete',reference})},async commit(){
  for(const operation of operations){if(operation.type!=='set')continue;const current=db.docs.get(operation.reference.path);if(/^users\\/[^/]+$/.test(operation.reference.path)&&current?.createdAt&&!operation.options.merge){const error=new Error('Missing or insufficient permissions.');error.code='permission-denied';throw error}}
  for(const operation of operations){db.writes.push({type:operation.type,path:operation.reference.path,merge:operation.options?.merge===true});if(operation.type==='delete'){db.docs.delete(operation.reference.path);continue}const next=operation.options.merge?{...(db.docs.get(operation.reference.path)||{}),...resolved(operation.data)}:resolved(operation.data);db.docs.set(operation.reference.path,next)}
}}}
`);
let source=await readFile(new URL('../js/migration.js',import.meta.url),'utf8');
source=source
  .replace(/from'https:\/\/www\.gstatic\.com\/firebasejs\/12\.16\.0\/firebase-firestore\.js'/,`from'${pathToFileURL(mockPath).href}'`)
  .replace("from'./database.js'",`from'${new URL('../js/database.js',import.meta.url).href}'`)
  .replace("from'./sync.js'",`from'${new URL('../js/sync.js',import.meta.url).href}'`);
await writeFile(modulePath,source);
const[{migrateLocalBundle,adoptCloudBundle},{__test,doc,writeBatch}]=await Promise.all([import(pathToFileURL(modulePath)),import(pathToFileURL(mockPath))]);

const uid='account-a',localState={schemaVersion:2,examDate:'2026-09-01',targets:{Listening:8,Reading:7,Writing:7,Speaking:7},theme:'light',selected:1,status:{},notes:{},lastTiming:{},favourites:{},bookmarks:{},supportState:{activeTab:'vocab',cards:{}},tasks:{},planner:{},practiceDays:{},practiceCount:0,speakingHistory:{},writingHistory:{}},bundle=buildCloudBundle(localState),stamp={seconds:1500,nanoseconds:0};
const migrationRecord={status:'completed',sourceSchemaVersion:2,targetSchemaVersion:2,startedAt:stamp,completedAt:stamp,checksum:'0'.repeat(64),documentsWritten:2,documentCounts:{core:1,cueCards:0,dailyProgress:0,practiceHistory:0,writingHistory:0,bookmarks:0},failedItems:[],applicationVersion:'old',updatedAt:stamp};
const db=__test.createDb({[`users/${uid}`]:{schemaVersion:2,createdAt:stamp,updatedAt:stamp},[`users/${uid}/state/core`]:{...bundle.core,updatedAt:stamp},[`users/${uid}/migrations/local-state-v1`]:migrationRecord});

// The Step 6.2 replacement form is demonstrably denied by the strict root rule.
assert.equal(db.docs.get(`users/${uid}`).createdAt!==undefined,true);
const oldReplacement=writeBatch(db);oldReplacement.set(doc(db,`users/${uid}`),{schemaVersion:2,updatedAt:{seconds:1600,nanoseconds:0}},{merge:false});
await assert.rejects(oldReplacement.commit(),error=>error.code==='permission-denied','the old root replacement must reproduce the observed permission denial');
// The repaired migration must never write the optional account root.
const result=await migrateLocalBundle({db,uid,localState,bundle,replaceCloud:true});
assert.equal(result.validation.valid,true,'the supported progress bundle must upload and validate');
assert.equal(db.docs.get(`users/${uid}`).createdAt!==undefined,true,'the existing root createdAt must be preserved');
assert.equal(db.writes.some(write=>write.path===`users/${uid}`),false,'migration must not write the optional account root');
assert.equal(db.docs.get(`users/${uid}/migrations/local-state-v1`).status,'completed','a successful migration must finish completed');

// Keep cloud adoption writes only the migration marker, never rewrites user progress.
__test.resetWrites(db);const cloudBundle={...bundle,core:db.docs.get(`users/${uid}/state/core`)};
await adoptCloudBundle({db,uid,bundle:cloudBundle});
assert.deepEqual([...new Set(db.writes.map(write=>write.path))],[`users/${uid}/migrations/local-state-v1`],'Keep cloud adoption must not rewrite root, core, or progress documents');
console.log('BandUp permission-flow integration test passed: denied legacy root write removed and cloud adoption isolated.');

import assert from'node:assert/strict';
import{mkdtemp,readFile,writeFile}from'node:fs/promises';
import{tmpdir}from'node:os';
import{join}from'node:path';
import{pathToFileURL}from'node:url';
import{buildCloudBundle,cloudBundleToLocalState}from'../js/sync.js';

Object.defineProperty(globalThis,'navigator',{value:{onLine:true},configurable:true});
const temporary=await mkdtemp(join(tmpdir(),'bandup-step63-'));
const mockPath=join(temporary,'firestore.mjs'),modulePath=join(temporary,'cloud-sync.mjs');

await writeFile(mockPath,`
const clone=value=>value===undefined?undefined:structuredClone(value);
const listeners=[];let clock=1000,readDelay=20;
const stamp=()=>({seconds:++clock,nanoseconds:0});
const resolved=value=>{if(value?.__serverTimestamp)return stamp();if(value?.__deleteField)return value;if(Array.isArray(value))return value.map(resolved);if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,resolved(item)]));return value};
const setPath=(target,path,value)=>{const parts=path.split('.');let current=target;parts.slice(0,-1).forEach(part=>current=current[part]||(current[part]={}));if(value?.__deleteField)delete current[parts.at(-1)];else current[parts.at(-1)]=resolved(value)};
const snapshot=(db,path)=>({exists:()=>db.docs.has(path),data:()=>clone(db.docs.get(path)),metadata:{hasPendingWrites:false,fromCache:false}});
const collectionSnapshot=(db,path)=>({docs:[...db.docs].filter(([key])=>key.startsWith(path+'/')&&!key.slice(path.length+1).includes('/')).map(([key,value])=>({id:key.slice(path.length+1),data:()=>clone(value)})),metadata:{hasPendingWrites:false,fromCache:false}});
const emit=db=>queueMicrotask(()=>{listeners.filter(item=>item.db===db).forEach(item=>item.callback(item.collection?collectionSnapshot(db,item.path):snapshot(db,item.path)));db.syncCallbacks.forEach(callback=>callback())});
export const __test={createDb(initial={}){return{docs:new Map(Object.entries(clone(initial))),syncCallbacks:[],readPaths:[]}},setReadDelay(value){readDelay=value},emit};
export const doc=(db,path)=>({db,path,collection:false});
export const collection=(db,path)=>({db,path,collection:true});
export const serverTimestamp=()=>({__serverTimestamp:true});
export const deleteField=()=>({__deleteField:true});
export async function setDoc(reference,data,options={}){const current=options.merge?clone(reference.db.docs.get(reference.path)||{}):{};Object.entries(data).forEach(([key,value])=>setPath(current,key,value));reference.db.docs.set(reference.path,current);emit(reference.db)}
export async function updateDoc(reference,data){const current=clone(reference.db.docs.get(reference.path)||{});Object.entries(data).forEach(([key,value])=>setPath(current,key,value));reference.db.docs.set(reference.path,current);emit(reference.db)}
export async function deleteDoc(reference){reference.db.docs.delete(reference.path);emit(reference.db)}
export async function getDocFromServer(reference){reference.db.readPaths.push(reference.path);await new Promise(resolve=>setTimeout(resolve,readDelay));return snapshot(reference.db,reference.path)}
export function onSnapshot(reference,options,callback,error){const item={db:reference.db,path:reference.path,collection:reference.collection,callback,error};listeners.push(item);queueMicrotask(()=>callback(reference.collection?collectionSnapshot(reference.db,reference.path):snapshot(reference.db,reference.path)));return()=>{const index=listeners.indexOf(item);if(index>=0)listeners.splice(index,1)}}
export function onSnapshotsInSync(db,callback){db.syncCallbacks.push(callback);queueMicrotask(callback);return()=>{db.syncCallbacks=db.syncCallbacks.filter(item=>item!==callback)}}
`);

let source=await readFile(new URL('../js/cloud-sync.js',import.meta.url),'utf8');
source=source
  .replace(/from'https:\/\/www\.gstatic\.com\/firebasejs\/12\.16\.0\/firebase-firestore\.js'/,`from'${pathToFileURL(mockPath).href}'`)
  .replace("from'./database.js'",`from'${new URL('../js/database.js',import.meta.url).href}'`)
  .replace("from'./sync.js'",`from'${new URL('../js/sync.js',import.meta.url).href}'`);
await writeFile(modulePath,source);
const[{createCloudSync},{__test}]=await Promise.all([import(pathToFileURL(modulePath)),import(pathToFileURL(mockPath))]);

const initialState={examDate:'2026-09-01',targets:{Listening:7,Reading:7,Writing:7,Speaking:7},theme:'light',selected:1,status:{},notes:{},lastTiming:{},favourites:{},bookmarks:{},supportState:{activeTab:'vocab',cards:{}},tasks:{},planner:{},practiceDays:{},practiceCount:0,speakingHistory:{},writingHistory:{},_cloud:{uid:'account-a',dirty:false}};
const initialBundle=buildCloudBundle(initialState),withStamp=value=>({...structuredClone(value),updatedAt:{seconds:900,nanoseconds:0}}),documents={'users/account-a':{schemaVersion:2,updatedAt:{seconds:900,nanoseconds:0}},'users/account-a/state/core':withStamp(initialBundle.core)};
for(const group of['cueCards','dailyProgress','practiceHistory','writingHistory','bookmarks'])for(const[id,value]of Object.entries(initialBundle[group]))documents[`users/account-a/${group}/${id}`]=withStamp(value);
const db=__test.createDb(documents),statuses=[],errors=[],metadata=[];let visibleState=structuredClone(initialState);
const localBridge={getState:()=>structuredClone(visibleState),replaceStateFromCloud(value){visibleState=structuredClone(value)},setCloudMetadata(value){metadata.push(structuredClone(value));visibleState._cloud=structuredClone(value)}};
const sync=createCloudSync({db,uid:'account-a',localBridge,initialBundle,report:value=>statuses.push(value),reportError:error=>errors.push(error)});
const wait=milliseconds=>new Promise(resolve=>setTimeout(resolve,milliseconds));
await wait(120);

// Ordinary visible edit: Saving -> server confirmation -> Synced.
visibleState.targets.Listening=8;
sync.scheduleLocalState(visibleState);
await wait(900);
assert.equal(db.docs.get('users/account-a/state/core').targets.Listening,8,'the ordinary edit must reach Firestore');
assert.equal(visibleState.targets.Listening,8,'the confirmed edit must remain visible');
assert.equal(metadata.at(-1).dirty,false,'the confirmed local mutation must be clean');
assert.equal(statuses.some(item=>item.cloudStatus==='saving'),true,'the edit must enter Saving');
assert.equal(statuses.at(-1).cloudStatus,'synced','the edit must finish at Synced');
assert.equal(errors.length,0,'the ordinary edit must not create a hidden sync exception');
assert.deepEqual(db.readPaths.slice(-1),['users/account-a/state/core'],'a core edit must confirm only the core document');
assert.equal(db.docs.get('users/account-a').updatedAt.seconds,900,'a normal edit must not perform the denied account-root heartbeat');

// Refresh simulation: rebuild local state from the confirmed server document.
const refreshedBundle=structuredClone(initialBundle);refreshedBundle.core=structuredClone(db.docs.get('users/account-a/state/core'));
const refreshed=cloudBundleToLocalState(refreshedBundle,initialState);
assert.equal(refreshed.targets.Listening,8,'the confirmed value must survive refresh');

// Rapid edits while the first confirmation is in flight: only the final value wins.
__test.setReadDelay(180);visibleState.targets.Listening=7;sync.scheduleLocalState(visibleState);await wait(430);
visibleState.targets.Listening=7.5;sync.scheduleLocalState(visibleState);visibleState.targets.Listening=8.5;sync.scheduleLocalState(visibleState);
await wait(1100);
assert.equal(db.docs.get('users/account-a/state/core').targets.Listening,8.5,'the final rapid edit must reach Firestore');
assert.equal(visibleState.targets.Listening,8.5,'the final rapid edit must remain visible');
assert.equal(statuses.at(-1).cloudStatus,'synced','rapid edits must finish at Synced');
assert.equal(errors.length,0,'rapid edits must not create a hidden sync exception');

sync.stop();
console.log('BandUp Step 6.3 direct edit-flow integration test passed: Saving -> Synced -> refresh -> rapid edit.');

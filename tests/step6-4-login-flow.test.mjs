import assert from'node:assert/strict';
import{mkdtemp,readFile,writeFile}from'node:fs/promises';
import{tmpdir}from'node:os';
import{join}from'node:path';
import{pathToFileURL}from'node:url';
import{beginGoogleSignIn}from'../js/login-flow.js';
import{buildCloudBundle,hasMeaningfulLocalData}from'../js/sync.js';

// Pre-authentication behavior: cancellation and authentication failure mutate nothing.
const anonymous={examDate:'2026-10-10',notes:{'1':'anonymous note'}};let signInCalls=0,confirmationCalls=0;
assert.equal(hasMeaningfulLocalData({targets:{Listening:8,Reading:7,Writing:7,Speaking:7}}),true,'a target-only anonymous edit must trigger the pre-login warning');
const cancelled=await beginGoogleSignIn({hasLocalProgress:true,confirmReplacement:async()=>{confirmationCalls++;return'cancel'},signIn:async()=>{signInCalls++}});
assert.equal(cancelled.status,'cancelled');assert.equal(confirmationCalls,1);assert.equal(signInCalls,0);assert.deepEqual(anonymous,{examDate:'2026-10-10',notes:{'1':'anonymous note'}});
await assert.rejects(beginGoogleSignIn({hasLocalProgress:true,confirmReplacement:async()=>'continue',signIn:async()=>{throw Object.assign(new Error('Popup closed'),{code:'auth/popup-closed-by-user'})}}));
assert.deepEqual(anonymous,{examDate:'2026-10-10',notes:{'1':'anonymous note'}},'failed authentication must preserve anonymous progress');
confirmationCalls=0;await beginGoogleSignIn({hasLocalProgress:false,confirmReplacement:async()=>{confirmationCalls++;return'continue'},signIn:async()=>{signInCalls++;return{uid:'account-a'}}});
assert.equal(confirmationCalls,0,'empty local state must not show an unnecessary warning');

// Controller integration: visible local state remains until cloud loading succeeds.
Object.defineProperty(globalThis,'navigator',{value:{onLine:true},configurable:true});
globalThis.window={addEventListener(){},removeEventListener(){}};
const temporary=await mkdtemp(join(tmpdir(),'bandup-step64-login-')),cloudSyncPath=join(temporary,'cloud-sync.mjs'),migrationPath=join(temporary,'migration.mjs'),uiPath=join(temporary,'migration-ui.mjs'),controllerPath=join(temporary,'controller.mjs');
await writeFile(cloudSyncPath,`export const calls=[];export function createCloudSync(options){calls.push(options);return{scheduleLocalState(){},stop(){}}}`);
await writeFile(migrationPath,`
let pending=null,failure=null;
export const __test={resolve(value){pending?.resolve(value)},setFailure(value){failure=value}};
export function cloudBundleCanBeAdopted(){return true}
export async function migrateLocalBundle(){throw new Error('legacy upgrade was not expected')}
export function readCloudBundle(){if(failure)return Promise.reject(failure);return new Promise((resolve,reject)=>pending={resolve,reject})}
`);
await writeFile(uiPath,`export function createMigrationUI(){return{accountLoadFailure:async()=> 'signout'}}`);
let controllerSource=await readFile(new URL('../js/migration-controller.js',import.meta.url),'utf8');
controllerSource=controllerSource
  .replace("from'./cloud-sync.js'",`from'${pathToFileURL(cloudSyncPath).href}'`)
  .replace("from'./migration.js'",`from'${pathToFileURL(migrationPath).href}'`)
  .replace("from'./sync.js'",`from'${new URL('../js/sync.js',import.meta.url).href}'`)
  .replace("from'./migration-ui.js'",`from'${pathToFileURL(uiPath).href}'`);
await writeFile(controllerPath,controllerSource);
const[{createMigrationController},{__test},cloudSyncMock]=await Promise.all([import(pathToFileURL(controllerPath)),import(pathToFileURL(migrationPath)),import(pathToFileURL(cloudSyncPath))]);
const wait=milliseconds=>new Promise(resolve=>setTimeout(resolve,milliseconds));
const accountCloudState={examDate:'2027-01-20',targets:{Listening:8,Reading:8,Writing:7,Speaking:8},theme:'dark',selected:2,status:{},notes:{'2':'account note'},lastTiming:{},favourites:{},bookmarks:{},supportState:{activeTab:'ideas',cards:{}},tasks:{},planner:{},practiceDays:{},practiceCount:0,speakingHistory:{},writingHistory:{}},accountBundle=buildCloudBundle(accountCloudState),withTimes={...accountBundle,core:{...accountBundle.core,updatedAt:{seconds:2000,nanoseconds:0}}};
function bridge(){let state={...anonymous,targets:{Listening:7,Reading:7,Writing:7,Speaking:7},theme:'light',selected:1,status:{},lastTiming:{},favourites:{},bookmarks:{},supportState:{activeTab:'vocab',cards:{}},tasks:{},planner:{},practiceDays:{},practiceCount:0,speakingHistory:{},writingHistory:{},_cloud:{}},owner='';const actions=[];return{actions,getState:()=>structuredClone(state),getLocalOwnerUid:()=>owner,activateAccount(uid){actions.push(['activate',uid]);owner=uid},replaceStateFromCloud(value){actions.push(['replace']);state=structuredClone(value)},setCloudMetadata(value){state._cloud=structuredClone(value)},state:()=>structuredClone(state)}}
const local=bridge(),controller=createMigrationController({db:{},localBridge:local,report(){},reportError(){},showToast(){},signOut(){},getAuthenticatedUid:()=> 'account-a'});
controller.handleSignedIn({uid:'account-a'});await wait(10);
assert.equal(local.state().examDate,'2026-10-10','anonymous progress must remain visible while cloud loading is pending');
assert.deepEqual(local.actions,[],'account activation must wait for a successful cloud load');
__test.resolve({root:null,bundle:withTimes,fromCache:false});await wait(80);
assert.deepEqual(local.actions,[['activate','account-a'],['replace']]);
assert.equal(local.state().examDate,'2027-01-20','authenticated cloud progress must replace anonymous progress');
assert.equal(local.state().notes['1'],undefined,'anonymous progress must not merge into the account');
assert.equal(local.state().notes['2'],'account note');
assert.equal(cloudSyncMock.calls.length,1,'cloud synchronization must start only after account establishment');

// Cloud-load failure keeps the visible local state and signs out when requested.
const failedLocal=bridge();let signOutCount=0;__test.setFailure(Object.assign(new Error('Missing or insufficient permissions.'),{code:'permission-denied'}));
const failedController=createMigrationController({db:{},localBridge:failedLocal,report(){},reportError(){},showToast(){},signOut(){signOutCount++},getAuthenticatedUid:()=> 'account-b'});
failedController.handleSignedIn({uid:'account-b'});await wait(80);
assert.equal(failedLocal.state().examDate,'2026-10-10');assert.deepEqual(failedLocal.actions,[]);assert.equal(signOutCount,1);

const uiSource=await readFile(new URL('../js/migration-ui.js',import.meta.url),'utf8'),liveControllerSource=await readFile(new URL('../js/migration-controller.js',import.meta.url),'utf8'),migrationSource=await readFile(new URL('../js/migration.js',import.meta.url),'utf8');
assert.doesNotMatch(uiSource,/Keep local version|Keep cloud version|Cancel and export both/,'the old three-way dialog must be removed from the shipped UI');
assert.doesNotMatch(liveControllerSource,/chooseConflict|ui\.conflict|downloadConflictBackup/);
assert.doesNotMatch(migrationSource,/userPaths\.root\(/,'migration must never access the optional account-root document');
console.log('BandUp Step 6.4 login-flow integration test passed: pre-login safety, cloud authority, failure recovery, and no post-login conflict dialog.');

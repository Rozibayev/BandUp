import assert from'node:assert/strict';
import{readFile}from'node:fs/promises';
import{buildWriteIntent,bundleSatisfiesIntent,writeIntentIsEmpty}from'../js/sync.js';

const bundle=()=>({
  core:{schemaVersion:2,examDate:'2026-08-01',targets:{Listening:7,Reading:7,Writing:7,Speaking:7},preferences:{theme:'light'},selectedCueCard:1,activeSupportTab:'vocab',practiceCount:0},
  cueCards:{'1':{status:'Not practiced',notes:'old',favourite:false,bookmarked:false,supportState:{expanded:false,ideasOpen:[],sampleVocabOpen:false},lastTiming:null}},
  dailyProgress:{'2026-07-13':{agendaTasks:{reading:false},plannerTasks:{},practiceCount:1}},
  practiceHistory:{},writingHistory:{},bookmarks:{}
});
const clone=value=>structuredClone(value);

const original=bundle(),edited=clone(original);edited.cueCards['1'].notes='new';
const noteIntent=buildWriteIntent(original,edited);
assert.equal(writeIntentIsEmpty(noteIntent),false,'a genuine edit must create a write intent');
assert.equal(bundleSatisfiesIntent(original,noteIntent),false,'an older cloud revision must not confirm a local edit');
assert.equal(bundleSatisfiesIntent(edited,noteIntent),true,'the matching server revision must confirm the edit');

const independentlyChanged=clone(edited);independentlyChanged.cueCards['1'].favourite=true;
assert.equal(bundleSatisfiesIntent(independentlyChanged,noteIntent),true,'an unrelated independent field must not invalidate confirmation');

const rapidEdit=clone(edited);rapidEdit.core.examDate='2026-09-10';
const rapidIntent=buildWriteIntent(edited,rapidEdit);
assert.equal(bundleSatisfiesIntent(edited,rapidIntent),false,'the first acknowledgement must not confirm a later queued edit');
assert.equal(bundleSatisfiesIntent(rapidEdit,rapidIntent),true,'the latest rapid edit must have its own confirmation');

const deleted=clone(rapidEdit);delete deleted.dailyProgress['2026-07-13'];
const deleteIntent=buildWriteIntent(rapidEdit,deleted);
assert.equal(bundleSatisfiesIntent(rapidEdit,deleteIntent),false,'a document scheduled for deletion must still be treated as unconfirmed');
assert.equal(bundleSatisfiesIntent(deleted,deleteIntent),true,'a confirmed deletion must satisfy the intent');
assert.equal(writeIntentIsEmpty(buildWriteIntent(deleted,clone(deleted))),true,'an unchanged bundle must not cause a cloud write');

const cloudSyncSource=await readFile(new URL('../js/cloud-sync.js',import.meta.url),'utf8');
assert.match(cloudSyncSource,/getDocFromServer\(request\.reference\)/,'cloud writes must be confirmed by targeted server-only document reads');
assert.match(cloudSyncSource,/confirmationGuard/,'listener application must retain a confirmed revision floor');
assert.match(cloudSyncSource,/confirmedLocalSequence<latestLocalSequence/,'queued local edits must block remote application');

const controllerSource=await readFile(new URL('../js/migration-controller.js',import.meta.url),'utf8');
assert.doesNotMatch(controllerSource,/chooseConflict|downloadConflictBackup|ui\.conflict/,'the removed post-login conflict flow must not return');
assert.match(controllerSource,/readCloudBundle[\s\S]*localBridge\.activateAccount/,'cloud loading must finish before the local account is activated');

console.log('BandUp Step 6.2 sync regression tests passed.');

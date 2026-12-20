import{createCloudSync}from'./cloud-sync.js';
import{cloudBundleCanBeAdopted,migrateLocalBundle,readCloudBundle}from'./migration.js';
import{buildCloudBundle,checksumBundle,cloudBundleToLocalState,hasCloudData}from'./sync.js';
import{createMigrationUI}from'./migration-ui.js';

const CLEAN_ACCOUNT_BASE={
  schemaVersion:2,examDate:'',targets:{Listening:7,Reading:7,Writing:7,Speaking:7},theme:'light',selected:1,
  status:{},notes:{},lastTiming:{},favourites:{},bookmarks:{},supportState:{activeTab:'vocab',cards:{}},
  tasks:{},planner:{},practiceDays:{},practiceCount:0,speakingHistory:{},writingHistory:{},_cloud:{}
};
const clone=value=>JSON.parse(JSON.stringify(value));

export function createMigrationController({db,localBridge,report,reportError,showToast,signOut,getAuthenticatedUid}){
  const ui=createMigrationUI();
  let uid=null,cloudSync=null,generation=0;

  function stopSync(){cloudSync?.stop();cloudSync=null}
  function diagnostics(userId){return{getAuthenticatedUid,snapshotOwnerUid:()=>localBridge.getLocalOwnerUid?.()||localBridge.getState()?._cloud?.uid||null,targetOwnerUid:userId,revision:'account-load'}}
  function activateSync(userId,bundle,checksum){
    if(uid!==userId)return;
    localBridge.setCloudMetadata({uid:userId,checksum,lastCloudReadAt:new Date().toISOString(),migrationComplete:true,dirty:false});
    cloudSync=createCloudSync({db,uid:userId,localBridge,initialBundle:bundle,report,reportError,getAuthenticatedUid});
    report?.({lastSyncStatus:'Synced',cloudStatus:navigator.onLine?'synced':'offline'});
  }

  async function establishAuthenticatedAccount(user,currentGeneration){
    report?.({lastSyncStatus:'Loading account progress…',cloudStatus:'saving'});
    try{
      const operationDiagnostics=diagnostics(user.uid),cloudResult=await readCloudBundle(db,user.uid,report,{diagnostics:operationDiagnostics});
      if(currentGeneration!==generation||uid!==user.uid)return;
      const cloudExists=hasCloudData(cloudResult.bundle);let authoritativeBundle=cloudResult.bundle;

      // Upgrade only an older cloud schema. Anonymous/local browser progress is never used here.
      if(cloudExists&&!cloudBundleCanBeAdopted(authoritativeBundle)){
        const cloudState=cloudBundleToLocalState(authoritativeBundle,clone(CLEAN_ACCOUNT_BASE)),normalisedBundle=buildCloudBundle(cloudState);
        const upgrade=await migrateLocalBundle({db,uid:user.uid,localState:cloudState,bundle:normalisedBundle,replaceCloud:true,report,diagnostics:operationDiagnostics});
        authoritativeBundle=upgrade.validation.cloud.bundle;
      }
      if(currentGeneration!==generation||uid!==user.uid)return;

      const nextState=cloudExists
        ?cloudBundleToLocalState(authoritativeBundle,clone(CLEAN_ACCOUNT_BASE))
        :cloudBundleToLocalState(buildCloudBundle(CLEAN_ACCOUNT_BASE),clone(CLEAN_ACCOUNT_BASE));
      const checksum=await checksumBundle(authoritativeBundle);
      if(currentGeneration!==generation||uid!==user.uid)return;

      // This is the first point at which the pre-login visible state is replaced.
      // Authentication and cloud loading have both succeeded.
      localBridge.activateAccount(user.uid);
      localBridge.replaceStateFromCloud(nextState);
      activateSync(user.uid,authoritativeBundle,checksum);
    }catch(error){
      reportError?.(error);report?.({lastSyncStatus:'Account cloud load failed · browser progress unchanged',cloudStatus:'error'});
      showToast?.('Your account progress could not be loaded. Your browser progress is unchanged.');
      if(currentGeneration!==generation||uid!==user.uid)return;
      const choice=await ui.accountLoadFailure(error);
      if(choice==='retry'&&currentGeneration===generation&&uid===user.uid)await establishAuthenticatedAccount(user,currentGeneration);
      else if(choice==='signout'&&uid===user.uid)try{await signOut?.()}catch(signOutError){reportError?.(signOutError);showToast?.('Sign out could not be completed.')}
    }
  }

  function handleSignedIn(user){
    const currentGeneration=++generation;uid=user.uid;stopSync();
    establishAuthenticatedAccount(user,currentGeneration);
  }
  function handleSignedOut(){generation++;uid=null;stopSync();report?.({lastSyncStatus:'Signed out · local mode active',cloudStatus:'idle'})}
  function onLocalChange(event){cloudSync?.scheduleLocalState(event.detail?.state||localBridge.getState())}
  window.addEventListener('bandup:state-changed',onLocalChange);

  return Object.freeze({handleSignedIn,handleSignedOut,destroy(){handleSignedOut();window.removeEventListener('bandup:state-changed',onLocalChange)}});
}

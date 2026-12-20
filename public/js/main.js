import{initializeFirebase}from'./firebase.js';
import{createAuthService}from'./auth.js';
import{createMigrationController}from'./migration-controller.js';
import{createDeveloperPanel,recordFirebaseError,updateDeveloperPanel}from'./dev-panel.js';
import{confirmSignInReplacingLocalProgress}from'./migration-ui.js';
import{hasMeaningfulLocalData}from'./sync.js';
import{beginGoogleSignIn}from'./login-flow.js';

const elements={
  loading:document.querySelector('#authLoading'),
  login:document.querySelector('#loginButton'),
  menu:document.querySelector('#profileMenu'),
  name:document.querySelector('#profileName'),
  menuName:document.querySelector('#profileMenuName'),
  email:document.querySelector('#profileEmail'),
  photo:document.querySelector('#profilePhoto'),
  initial:document.querySelector('#profileInitial'),
  signOut:document.querySelector('#signOutButton')
};

function showToast(message){
  if(typeof window.toast==='function')window.toast(message);
  else console.info(message);
}

function renderUser(user){
  elements.loading.hidden=true;
  elements.login.hidden=Boolean(user);
  elements.menu.hidden=!user;
  if(!user)return;

  const name=user.displayName||'BandUp user';
  elements.name.textContent=name;
  elements.menuName.textContent=name;
  elements.email.textContent=user.email||'';
  elements.initial.textContent=name.trim().charAt(0).toUpperCase()||'B';
  if(user.photoURL){
    elements.photo.src=user.photoURL;
    elements.photo.hidden=false;
    elements.initial.hidden=true;
    elements.photo.onerror=()=>{elements.photo.hidden=true;elements.initial.hidden=false};
  }else{
    elements.photo.removeAttribute('src');
    elements.photo.hidden=true;
    elements.initial.hidden=false;
  }
}

function messageForAuthError(error){
  if(error?.code==='auth/popup-closed-by-user'||error?.code==='auth/cancelled-popup-request')return'';
  if(error?.code==='auth/popup-blocked')return'Allow pop-ups to sign in with Google.';
  if(error?.code==='auth/network-request-failed')return'You appear to be offline. Try again when connected.';
  if(error?.code==='auth/unauthorized-domain')return'This address is not authorised for BandUp login yet.';
  return'Google sign-in could not be completed. Please try again.';
}

try{
  createDeveloperPanel();
  const{auth,db}=initializeFirebase();
  updateDeveloperPanel({firestoreConnected:true});
  const authService=createAuthService(auth);
  const migrationController=createMigrationController({
    db,
    localBridge:window.bandUpCloudBridge,
    report:updateDeveloperPanel,
    reportError:recordFirebaseError,
    showToast,
    signOut:()=>authService.signOut(),
    getAuthenticatedUid:()=>authService.getCurrentUser()?.uid||''
  });

  authService.observe(user=>{
    renderUser(user);
    updateDeveloperPanel({uid:user?.uid||'—',loginStatus:user?'Signed in':'Signed out',cloudStatus:user?'saving':'idle'});
    if(user)migrationController.handleSignedIn(user);
    else migrationController.handleSignedOut();
  },error=>{
    console.warn('BandUp could not restore the signed-in session.',error);
    recordFirebaseError(error);
    renderUser(null);
    migrationController.handleSignedOut();
    showToast('Your account session could not be restored.');
  });

  elements.login.addEventListener('click',async()=>{
    elements.login.disabled=true;
    try{
      await beginGoogleSignIn({
        hasLocalProgress:hasMeaningfulLocalData(window.bandUpCloudBridge.getState()),
        confirmReplacement:confirmSignInReplacingLocalProgress,
        signIn:()=>{elements.login.textContent='Signing in…';return authService.signIn()}
      });
    }
    catch(error){console.warn('BandUp Google sign-in failed.',error);recordFirebaseError(error);const message=messageForAuthError(error);if(message)showToast(message)}
    finally{elements.login.disabled=false;elements.login.textContent='Login'}
  });

  elements.signOut.addEventListener('click',async()=>{
    elements.signOut.disabled=true;
    try{await authService.signOut();elements.menu.open=false;showToast('Signed out')}
    catch(error){console.warn('BandUp sign-out failed.',error);recordFirebaseError(error);showToast('Sign out could not be completed.')}
    finally{elements.signOut.disabled=false}
  });
}catch(error){
  console.warn('BandUp Firebase could not start.',error);
  createDeveloperPanel();
  recordFirebaseError(error);
  updateDeveloperPanel({firestoreConnected:false,lastSyncStatus:'Firebase unavailable',cloudStatus:'error'});
  elements.loading.hidden=true;
  elements.login.hidden=false;
  elements.login.disabled=true;
  elements.login.title='Login is temporarily unavailable';
}

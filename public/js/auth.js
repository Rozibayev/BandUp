import{GoogleAuthProvider,browserLocalPersistence,onAuthStateChanged,setPersistence,signInWithPopup,signOut as firebaseSignOut}from'https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js';

export function createAuthService(auth){
  const provider=new GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  const persistenceReady=setPersistence(auth,browserLocalPersistence).catch(error=>{
    console.warn('BandUp could not set persistent authentication.',error);
  });

  return Object.freeze({
    observe(onUser,onError){return onAuthStateChanged(auth,onUser,onError)},
    async signIn(){await persistenceReady;return signInWithPopup(auth,provider)},
    signOut(){return firebaseSignOut(auth)},
    getCurrentUser(){return auth.currentUser}
  });
}

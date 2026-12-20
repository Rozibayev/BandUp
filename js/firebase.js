import{initializeApp,getApp,getApps}from'https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js';
import{getAuth}from'https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js';
import{initializeFirestore,persistentLocalCache,persistentMultipleTabManager}from'https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js';
import{firebaseConfig}from'./firebase-config.js';

let services=null;

export function registerFirebaseServices(nextServices){
  if(services)return services;
  services=Object.freeze({...nextServices});
  return services;
}

export function getFirebaseServices(){
  if(!services)throw new Error('Firebase has not been initialised.');
  return services;
}

export function hasFirebaseServices(){
  return services!==null;
}

export function initializeFirebase(){
  if(services)return services;
  const app=getApps().length?getApp():initializeApp(firebaseConfig);
  const db=initializeFirestore(app,{
    localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})
  });
  return registerFirebaseServices({app,auth:getAuth(app),db});
}

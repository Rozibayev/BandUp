export const DEV_MODE=false;

const state={
  uid:'—',
  loginStatus:'Checking…',
  firestoreConnected:false,
  lastReadTime:'Never',
  lastWriteTime:'Never',
  lastSyncStatus:'Idle',
  cloudStatus:'idle',
  networkStatus:navigator.onLine?'Online':'Cached / Offline',
  firebaseError:'None'
};

let panel=null,listenersAdded=false;

function renderCloudStatus(){
  const element=document.querySelector('#cloudStatusIndicator');if(!element)return;
  const labels={idle:'Cloud idle',saving:'Saving…',synced:'Synced ✓',offline:'Offline',error:'Sync error'},status=state.cloudStatus||'idle';
  element.dataset.status=status;element.textContent=labels[status]||labels.idle;element.hidden=status==='idle';
}

function renderDeveloperPanel(){
  renderCloudStatus();
  if(!panel)return;
  const values={devUid:state.uid,devLogin:state.loginStatus,devFirestore:state.firestoreConnected?'Connected ✓':'Unavailable',devRead:state.lastReadTime,devWrite:state.lastWriteTime,devSync:state.lastSyncStatus,devNetwork:state.networkStatus,devErrors:state.firebaseError};
  Object.entries(values).forEach(([id,value])=>{const element=panel.querySelector(`#${id}`);if(element)element.textContent=value});
}

export function updateDeveloperPanel(patch){Object.assign(state,patch);renderDeveloperPanel()}

export function recordFirebaseError(error){updateDeveloperPanel({firebaseError:error?.code?`${error.code}: ${error.message}`:error?.message||String(error)})}

export function createDeveloperPanel(){
  if(!listenersAdded){listenersAdded=true;window.addEventListener('online',()=>updateDeveloperPanel({networkStatus:'Online',lastSyncStatus:'Connection restored · reconciling',cloudStatus:'saving'}));window.addEventListener('offline',()=>updateDeveloperPanel({networkStatus:'Cached / Offline',lastSyncStatus:'Offline · changes remain local until reconnect',cloudStatus:'offline'}))}
  renderCloudStatus();
  if(!DEV_MODE||panel)return panel;
  const style=document.createElement('style');
  style.textContent='.dev-panel{position:fixed;left:16px;bottom:16px;z-index:50;width:min(360px,calc(100vw - 32px));border:1px solid var(--line);border-radius:16px;background:color-mix(in srgb,var(--surface) 96%,transparent);color:var(--ink);box-shadow:var(--shadow);backdrop-filter:blur(15px);font-size:11px}.dev-panel summary{cursor:pointer;padding:11px 13px;font-weight:850;color:var(--accent)}.dev-grid{display:grid;grid-template-columns:auto 1fr;gap:7px 12px;padding:0 13px 13px}.dev-grid span:nth-child(odd){color:var(--muted)}.dev-grid span:nth-child(even){overflow-wrap:anywhere}.dev-note{grid-column:1/-1;border-top:1px solid var(--line);padding-top:8px;color:var(--muted)}';
  document.head.append(style);panel=document.createElement('details');panel.className='dev-panel';panel.open=true;
  panel.innerHTML='<summary>Temporary Developer Panel</summary><div class="dev-grid"><span>Signed-in UID</span><span id="devUid">—</span><span>Login status</span><span id="devLogin">Checking…</span><span>Firestore</span><span id="devFirestore">Unavailable</span><span>Last read</span><span id="devRead">Never</span><span>Last write</span><span id="devWrite">Never</span><span>Last status</span><span id="devSync">Idle</span><span>Network</span><span id="devNetwork">Online</span><span>Firebase errors</span><span id="devErrors">None</span><span class="dev-note">Step 6.1: account isolation, convergence, and streak testing</span></div>';
  document.body.append(panel);renderDeveloperPanel();return panel;
}

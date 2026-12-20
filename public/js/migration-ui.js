function addStyles(){
  if(document.querySelector('#bandUpMigrationStyles'))return;
  const style=document.createElement('style');style.id='bandUpMigrationStyles';
  style.textContent='.migration-dialog{width:min(560px,calc(100vw - 28px));border:1px solid var(--line);border-radius:22px;background:var(--surface);color:var(--ink);padding:0;box-shadow:var(--shadow)}.migration-dialog::backdrop{background:rgba(10,18,35,.58);backdrop-filter:blur(4px)}.migration-content{padding:26px}.migration-content h2{margin:0 0 10px;font-size:22px}.migration-content p{color:var(--muted);line-height:1.55}.migration-notice{padding:12px 14px;border-radius:12px;background:var(--soft);border:1px solid var(--line);font-size:13px}.migration-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:9px;margin-top:20px}.migration-choice{display:grid;gap:10px;margin-top:16px}.migration-choice button{text-align:left;padding:13px 14px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink);cursor:pointer}.migration-choice button:hover{border-color:var(--accent)}.migration-choice button.recommended{border-color:color-mix(in srgb,var(--good) 45%,var(--line));background:color-mix(in srgb,var(--good) 7%,var(--surface))}.migration-choice button b,.migration-choice button span{display:block}.migration-choice button span{margin-top:4px;color:var(--muted);font-size:12px}.migration-choice em{font-style:normal;color:var(--good);font-size:10px;text-transform:uppercase;letter-spacing:.08em;font-weight:850}.migration-progress{height:8px;overflow:hidden;border-radius:99px;background:var(--soft);margin:18px 0}.migration-progress span{display:block;width:45%;height:100%;background:var(--accent);animation:migrationMove 1.2s ease-in-out infinite alternate}@keyframes migrationMove{to{transform:translateX(120%)}}';
  document.head.append(style);
}

function dialogShell(){
  addStyles();
  const dialog=document.createElement('dialog');dialog.className='migration-dialog';dialog.innerHTML='<div class="migration-content"></div>';document.body.append(dialog);return dialog;
}

function openChoice(render,fallback){
  const dialog=dialogShell(),content=dialog.querySelector('.migration-content');render(content,choice=>{dialog.close();dialog.remove();resolvePromise(choice)});
  let resolvePromise;
  const promise=new Promise(resolve=>resolvePromise=resolve);
  dialog.addEventListener('cancel',event=>{event.preventDefault();dialog.close();dialog.remove();resolvePromise('cancel')},{once:true});
  if(typeof dialog.showModal==='function')dialog.showModal();else{dialog.remove();resolvePromise(fallback())}
  return promise;
}

export function confirmSignInReplacingLocalProgress(){
  return openChoice((content,finish)=>{
    content.innerHTML='<h2>Sign in to BandUp?</h2><p>Your current progress on this browser will stay unchanged while Google sign-in is opening.</p><div class="migration-notice">After sign-in and a successful cloud load, this visible local progress will be replaced with the progress saved in your BandUp account. It will not be uploaded or merged automatically.</div><div class="migration-actions"><button class="button" data-action="cancel">Cancel</button><button class="button primary" data-action="continue">Continue and sign in</button></div>';
    content.querySelector('[data-action="cancel"]').onclick=()=>finish('cancel');
    content.querySelector('[data-action="continue"]').onclick=()=>finish('continue');
  },()=>confirm('Sign in to BandUp? After successful sign-in and cloud loading, this browser progress will be replaced by your account progress.')?'continue':'cancel');
}

export function createMigrationUI(){
  return Object.freeze({
    accountLoadFailure(error){return openChoice((content,finish)=>{content.innerHTML='<h2>Account progress could not be loaded</h2><p>Your existing browser progress is still unchanged and has not been uploaded.</p><div class="migration-notice" id="accountLoadError"></div><div class="migration-actions"><button class="button" data-action="signout">Sign out and keep local progress</button><button class="button primary" data-action="retry">Retry</button></div>';content.querySelector('#accountLoadError').textContent=error?.message||String(error);content.querySelector('[data-action="signout"]').onclick=()=>finish('signout');content.querySelector('[data-action="retry"]').onclick=()=>finish('retry')},()=>confirm('Account progress could not be loaded. Retry?')?'retry':'signout')}
  });
}

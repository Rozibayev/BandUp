export async function beginGoogleSignIn({hasLocalProgress,confirmReplacement,signIn}){
  if(hasLocalProgress){
    const choice=await confirmReplacement();
    if(choice!=='continue')return{status:'cancelled'};
  }
  const result=await signIn();
  return{status:'authenticated',result};
}

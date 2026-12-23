(()=>{
// Forgive common paste mistakes: missing https://, extra path, or the dashboard address.
const tidy=raw=>{let u=raw.trim();if(!u)return '';const d=u.match(/dashboard\/project\/([a-z0-9]{15,})/i);if(d)return 'https://'+d[1]+'.supabase.co';
 if(/^[a-z0-9]{20}$/i.test(u))return 'https://'+u+'.supabase.co';u=u.replace(/^(https?:)?\/*/i,'');return 'https://'+u.split(/[/?#]/)[0]};
const cfg=window.PICTORAL_SUPABASE||{},url=tidy(cfg.url||''),key=(cfg.key||'').trim();
if(!url||!key)return; // Accounts stay off until config.js is filled in.
let secret=key.startsWith('sb_secret_');try{secret=secret||JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role=='service_role'}catch{}
const STORE='pictoral-session',here=location.origin+location.pathname;
const read=()=>{try{return JSON.parse(localStorage.getItem(STORE))}catch{return null}};
let session=read();
const keep=d=>{session={access_token:d.access_token,refresh_token:d.refresh_token,expires_at:Date.now()+(d.expires_in||3600)*1000,email:d.user?.email||session?.email};try{localStorage.setItem(STORE,JSON.stringify(session))}catch{}};
const forget=()=>{session=null;try{localStorage.removeItem(STORE)}catch{}};
async function api(path,body,method='POST',token){
 const r=await fetch(url+'/auth/v1/'+path,{method,headers:{apikey:key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body&&JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));
 if(!r.ok){const e=new Error(d.msg||d.error_description||d.message||`Something went wrong (code ${r.status}). Check the url in config.js.`);e.status=r.status;throw e}
 return d}
const css=document.createElement('style');
css.textContent='#gate{position:fixed;inset:0;z-index:28;overflow:auto;background:var(--bg,#f6f1fb);color:var(--ink,#2a1838);display:flex;padding:20px}#gate form{margin:auto;width:100%;max-width:340px;display:flex;flex-direction:column;gap:10px;text-align:center}#gate input{font:16px system-ui;padding:12px;border-radius:12px;border:1px solid var(--line,#e3d6ee)}#gate h2{margin:0;font-family:Fraunces,Georgia,serif}#gate p{margin:0}#gate button{padding:11px;border-radius:99px;border:1px solid var(--line,#e3d6ee);background:var(--card,#fff);color:var(--ink,#2a1838);cursor:pointer}#gate button.go{background:var(--petal,#c2307a);color:var(--on,#fff)}';
document.head.append(css);
let gate;
const behind=on=>{for(const e of document.body.children)if(e!==gate&&e.id!=='hand'&&e.tagName!=='SCRIPT')e.inert=on};
function close(){gate?.remove();gate=null;behind(false);signOutButton()}
function show(mode,note=''){
 if(!gate){gate=document.createElement('div');gate.id='gate';gate.setAttribute('role','dialog');gate.setAttribute('aria-label','Your Pictoral account');document.body.append(gate);behind(true)}
 const T={up:['Create your garden account','Create account'],in:['Welcome back','Sign in'],forgot:['Reset your password','Email me a link'],fresh:['Choose a new password','Save password']}[mode];
 gate.innerHTML=`<form><div aria-hidden="true" style="font-size:54px">🌸</div><h2>${T[0]}</h2>${mode!='fresh'?'<input id="gemail" type="email" autocomplete="email" placeholder="Email" aria-label="Email" required>':''}${mode!='forgot'?`<input id="gpass" type="password" placeholder="Password (8 or more characters)" aria-label="Password" minlength="8" autocomplete="${mode=='in'?'current-password':'new-password'}" required>`:''}<button class="go">${T[1]}</button><p id="gnote" role="status"></p>${mode=='up'?'<button type="button" data-go="in">I already have an account</button>':''}${mode=='in'?'<button type="button" data-go="up">Create an account</button><button type="button" data-go="forgot">Forgot password?</button>':''}${mode=='forgot'?'<button type="button" data-go="in">Back to sign in</button>':''}</form>`;
 const box=gate,q=s=>box.querySelector(s),say=t=>q('#gnote').textContent=t;say(note);
 for(const b of gate.querySelectorAll('[data-go]'))b.onclick=()=>show(b.dataset.go);
 if(secret){say('Setup problem: config.js holds a secret key. Remove it, make a new one in Supabase, and use the publishable key.');q('.go').disabled=true;return}
 q('form').onsubmit=async e=>{e.preventDefault();const email=q('#gemail')?.value.trim(),password=q('#gpass')?.value;q('.go').disabled=true;say('One moment…');
  try{
   if(mode=='up'){const d=await api('signup?redirect_to='+encodeURIComponent(here),{email,password});if(d.access_token){keep(d);close()}else show('in','Check your email to confirm your account, then sign in.')}
   else if(mode=='in'){keep(await api('token?grant_type=password',{email,password}));close()}
   else if(mode=='forgot'){await api('recover?redirect_to='+encodeURIComponent(here),{email});say('If that email has an account, a reset link is on its way.')}
   else{await api('user',{password},'PUT',recovery);show('in','Password saved. Sign in with it.')}
  }catch(err){say(err instanceof TypeError?'Can’t reach the account server. Check your internet and config.js.':err.message)}
  finally{const b=q('.go');if(b)b.disabled=false}}}
function signOutButton(){const head=document.querySelector('header');if(!head||document.getElementById('signout'))return;
 const b=document.createElement('button');b.id='signout';b.textContent='Sign out';b.onclick=async()=>{if(!confirm('Sign out of Pictoral?'))return;const t=session?.access_token;forget();show('in');try{await api('logout?scope=local',null,'POST',t)}catch{}};head.append(b)}
window.pictoralAccount={get email(){return session?.email},password:pw=>api('user',{password:pw},'PUT',session.access_token)};
const hash=new URLSearchParams(location.hash.slice(1)),recovery=hash.get('type')=='recovery'&&hash.get('access_token');
if(location.hash.includes('access_token')||hash.get('error'))history.replaceState(null,'',location.pathname);
if(recovery){show('fresh');return}
if(!session?.refresh_token){show(hash.get('type')=='signup'?'in':'up',hash.get('type')=='signup'?'Email confirmed. Sign in to start.':hash.get('error_description')||'');return}
signOutButton();
if(session.expires_at<Date.now()+60000)api('token?grant_type=refresh_token',{refresh_token:session.refresh_token}).then(keep).catch(e=>{if([400,401,403].includes(e.status)){forget();document.getElementById('signout')?.remove();show('in','Please sign in again.')}});
})();

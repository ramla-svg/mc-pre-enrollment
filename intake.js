'use strict';
const ENDPOINT='https://script.google.com/macros/s/AKfycby3gZjos9FZb9WE6u7FWR8EHiibBFE3I5_D7hj5nekGRZa20mtcCOA1P43y1OCdCtaTRQ/exec';
const $i=(id)=>document.getElementById(id);
const f=$i('intake'), fields=$i('live-fields'), btn=$i('submit'), status=$i('form-status'), gate=$i('intake-state');
const setMessage=(text)=>{status.textContent=text;};
let pending=false, recordId='', lastPayload='';
function openState(open){
  fields.disabled=!open;
  fields.classList.toggle('launch-disabled', !open);
  gate.textContent=open?'Online pre-enrollment is open. Bring your original documents when you visit the Registrar.':'Online form unavailable right now. Please try later or contact Masbate Colleges.';
}
async function refreshAvailability(){
  try{
    const r=await fetch(ENDPOINT,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(12000)});
    const data=await r.json();
    openState(r.ok&&data.intake==='open');
  }catch(_){openState(false);}
}
function newId(){return crypto.randomUUID();}
f.addEventListener('reset',()=>{if(!pending){recordId='';lastPayload='';setMessage('');}});
f.addEventListener('submit',async(e)=>{
  e.preventDefault();
  if(pending||fields.disabled||!f.reportValidity())return;
  const data={first:$i('first').value.trim(),last:$i('last').value.trim(),mobile:$i('mobile').value.trim(),type:$i('kind').value,program:$i('course').value,consent:$i('consent').checked,note:$i('office-note').value};
  const serialized=JSON.stringify(data);
  if(!recordId||lastPayload!==serialized){recordId=newId();lastPayload=serialized;}
  pending=true;btn.disabled=true;
  const reset=f.querySelector('button[type=reset]');reset.disabled=true;
  setMessage('Sending your pre-enrollment…');
  try{
    const r=await fetch(ENDPOINT,{
      method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',
      body:JSON.stringify({mode:'website-intake-v1',id:recordId,...data}),
      signal:AbortSignal.timeout(20000)
    });
    const a=await r.json();
    if(r.ok&&a.ok===true&&typeof a.reference==='string'&&/^MC-[A-F0-9]{32}$/.test(a.reference)){
      $i('receipt-ref').textContent=a.reference;
      $i('receipt-summary').textContent=`You applied as ${data.type} for ${data.program}. Keep this page or your reference.`;
      pending=false;f.reset();f.hidden=true;setMessage('');
      $i('receipt').hidden=false;
      $i('receipt-title').focus();
    }else{
      setMessage(a.code==='invalid'?'Check your name, mobile number, applicant type, program and consent. Use a Philippine mobile number.':a.code==='paused'?'Online pre-enrollment is paused. Please contact Masbate Colleges.':a.code==='too_many'?'The site is busy. Please wait a minute and try again.':a.code==='recent'?'A matching pre-enrollment was recently received. Contact Admissions if you need to make a correction.':'We couldn’t confirm a save. Please try again.');
      if(a.code==='paused')openState(false);
    }
  }catch(_){setMessage('We couldn’t confirm a save. Use Submit again to retry without creating a second entry.');}
  finally{pending=false;btn.disabled=false;reset.disabled=false;}
});
document.querySelectorAll('[data-course]').forEach(a=>a.addEventListener('click',()=>{
  if(!f.hidden&&!pending)$i('course').value=a.dataset.course;
}));
refreshAvailability();

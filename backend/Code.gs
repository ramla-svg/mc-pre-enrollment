// Standalone Apps Script. Never add this to the intake project.
const props=PropertiesService.getScriptProperties();
const roles=['Registrar','Viewer'], states=['New','Under Review','Approved','Denied','Enrolled','Archived'];
const admin='System Admin';
const key=email=>'staff:'+email;
function check(ok,msg){if(!ok)throw new Error('CRM:'+msg)}
function profile(code){
  check(typeof code==='string'&&code.length>0,'Sign in again.');
  const answer=UrlFetchApp.fetch('https://oauth2.googleapis.com/token',{method:'post',muteHttpExceptions:true,payload:{
    client_id:props.getProperty('CLIENT_ID'),client_secret:props.getProperty('CLIENT_SECRET'),
    code,grant_type:'authorization_code',redirect_uri:'https://enroll.masbatecolleges.com'
  }});
  check(answer.getResponseCode()===200,'Sign-in exchange failed. Check the OAuth client.');
  const access=JSON.parse(answer.getContentText()).access_token;
  const user=JSON.parse(UrlFetchApp.fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+access}}).getContentText());
  check(user.email_verified===true&&user.email&&user.sub,'Verified Google account required.');
  return {email:user.email.toLowerCase(),name:user.name||user.email,sub:user.sub};
}
function setup(){
  const book=SpreadsheetApp.openById(props.getProperty('SHEET_ID'));
  const owner=book.getOwner().getEmail().toLowerCase();
  check(owner===Session.getEffectiveUser().getEmail().toLowerCase(),'Only the tracker owner may initialize.');
  check(!props.getProperty('OWNER')||props.getProperty('OWNER')===owner,'Owner mismatch.');
  check(book.getSheetByName('Website Pre-enrollment')&&book.getSheetByName('CRM History'),'Check tracker tabs.');
  props.setProperty('OWNER',owner);
}
function doPost(e){
  let result;
  try{
    const q=JSON.parse(e.postData.contents);
    const identity=q.action==='login'?profile(q.code):null;
    const lock=LockService.getScriptLock();
    check(lock.tryLock(8000),'Busy. Try again.');
    try{result=route(q,identity)}finally{lock.releaseLock()}
  }catch(err){result={error:err.message.startsWith('CRM:')?err.message.slice(4):'Server error. Check CRM setup.'}}
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
function route(q,identity){
  const cache=CacheService.getScriptCache(),owner=props.getProperty('OWNER');
  check(owner,'Run setup first.');
  const id=typeof q.token==='string'&&/^[a-f0-9-]{72}$/i.test(q.token)?'session:'+q.token:'invalid';
  if(q.action==='logout'){cache.remove(id);return {ok:true}}
  const user=identity||JSON.parse(cache.get(id)||'null');
  check(user,'Session expired. Sign in again.');
  const email=user.email,isAdmin=email===owner;
  const staff=JSON.parse(props.getProperty(key(email))||'null');
  check(isAdmin||(staff&&staff.active&&roles.includes(staff.role)&&(!staff.sub||staff.sub===user.sub)),'Access denied.');
  const role=isAdmin?admin:staff.role;
  const revision=isAdmin?'owner':staff.revision;
  if(identity){
    const token=Utilities.getUuid()+Utilities.getUuid();
    if(!isAdmin)props.setProperty(key(email),JSON.stringify({...staff,sub:user.sub,last:new Date().toISOString()}));
    cache.put('session:'+token,JSON.stringify({...user,revision}),1800);
    return {token,email,name:user.name,role};
  }
  check(user.revision===revision,'Access changed. Sign in again.');
  if(q.action==="check")return {ok:true};
  if(q.action==='staff'||q.action==='assign'){
    check(isAdmin,'Admin only.');
    if(q.action==='assign'){
      const target=String(q.email).trim().toLowerCase();
      check(/^[a-z0-9][a-z0-9.]{3,38}[a-z0-9]@gmail\.com$/.test(target)&&target.replaceAll('.','')!==owner.replaceAll('.',''),'Use a different Gmail address.');
      check(roles.includes(q.role)&&typeof q.active==='boolean','Invalid role or state.');
      const old=JSON.parse(props.getProperty(key(target))||'{}');
      props.setProperty(key(target),JSON.stringify({...old,email:target,role:q.role,active:q.active,revision:Utilities.getUuid()}));
    }
    return {staff:props.getKeys().filter(k=>k.startsWith('staff:')).map(k=>{
      const {email,role,active,last}=JSON.parse(props.getProperty(k));return {email,role,active,last};
    })};
  }
  check(['list','save','export'].includes(q.action),'Unknown operation.');
  check(q.action==='list'||role!== 'Viewer','Read only.');
  const book=SpreadsheetApp.openById(props.getProperty('SHEET_ID'));
  check(book.getOwner().getEmail().toLowerCase()===owner,'Owner mismatch.');
  const log=book.getSheetByName('CRM History');
  const [head,...events]=log.getDataRange().getDisplayValues();
  check(head.slice(0,6).join('|')==='Reference|Status|Notes|Updated At|Updated By|Change ID','Check CRM History.');
  const latest=new Map(events.filter(r=>r[0]).map(r=>[r[0],r]));
  const [titles,...source]=book.getSheetByName('Website Pre-enrollment').getDataRange().getDisplayValues();
  const ix=['Reference','First Name','Last Name','Mobile Number','Applicant Type','Preferred Program','Timestamp'].map(n=>titles.indexOf(n));
  check(ix.every(i=>i>=0),'Check tracker columns.');
  const rows=source.filter(r=>r.some(Boolean)).map(r=>{
    const [id,first,last,mobile,type,program,time]=ix.map(i=>r[i]);
    const event=latest.get(id)||[];
    const status=event[1]||'New';
    check(id&&states.includes(status),'Check reference and status.');
    return {id,first,last,mobile:role==='Viewer'?'Restricted':mobile,type,program,time,status,
      ...(role==='Viewer'?{}:{notes:event[2]||'',updated:event[3],by:event[4],version:JSON.stringify(event)})};
  });
  check(new Set(rows.map(r=>r.id)).size===rows.length,'Duplicate reference.');
  if(q.action!=='save')return {rows};
  const r=rows.find(r=>r.id===q.id);
  check(r&&r.version===q.version,'Record changed. Refresh first.');
  check(states.includes(q.status)&&typeof q.notes==='string'&&q.notes.length<=3000,'Invalid status or notes.');
  const values=[r.id,q.status,q.notes,new Date().toISOString(),email,Utilities.getUuid()];
  const dest=log.getRange(log.getLastRow()+1,1,1,6);
  dest.setRichTextValues([values.map(v=>SpreadsheetApp.newRichTextValue().setText(v).build())]);
  SpreadsheetApp.flush();
  check(JSON.stringify(dest.getDisplayValues()[0])===JSON.stringify(values),'Save unconfirmed. Refresh.');
  return {ok:true};
}

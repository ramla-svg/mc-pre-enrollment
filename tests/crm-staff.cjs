const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const props=new Map([['OWNER','owner@gmail.com']]),sessions=new Map();
const source=[['Reference','First Name','Last Name','Mobile Number','Applicant Type','Preferred Program','Timestamp'],['R1','Test','Applicant','0912','First','BSCS','2026-12-30T05:00:00Z']];
const history=[['Reference','Status','Notes','Updated At','Updated By','Change ID']];
const book={getOwner:()=>({getEmail:()=>props.get('OWNER')}),getSheetByName:n=>({
 getDataRange:()=>({getDisplayValues:()=>n==='CRM History'?history:source}),
 getLastRow:()=>history.length,getRange:i=>({setRichTextValues:([v])=>{assert.equal(n,'CRM History');history[i-1]=v},getDisplayValues:()=>[history[i-1]]})
})};
const ctx={PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v),getKeys:()=>[...props.keys()]})},CacheService:{getScriptCache:()=>({put:(k,v)=>sessions.set(k,v),get:k=>sessions.get(k),remove:k=>sessions.delete(k)})},Utilities:{getUuid:require('crypto').randomUUID},SpreadsheetApp:{openById:()=>book,flush(){},newRichTextValue:()=>({setText:v=>({build:()=>v})})}};
vm.runInNewContext(fs.readFileSync('backend/Code.gs','utf8'),ctx);
const login=email=>ctx.route({action:'login'},{email,sub:email,name:'Staff'});
const owner=login('owner@gmail.com');assert.equal(owner.role,'System Admin');
const email='registrar@gmail.com';
function assign(role,active=true){return ctx.route({action:'assign',token:owner.token,email,role,active})}
assert.throws(()=>login(email));assert.throws(()=>assign('System Admin'));
assert.throws(()=>ctx.route({action:'assign',token:owner.token,email:'owner@gmail.com',role:'Viewer',active:true}));
assign('Viewer');const viewer=login(email);
const call=(u,action,extra={})=>ctx.route({token:u.token,action,...extra});
assert.equal(call(viewer,'list').rows[0].mobile,'Restricted');
for(const action of ['assign','staff','save','export'])assert.throws(()=>call(viewer,action));
assign('Registrar');assert.throws(()=>call(viewer,'list'));const reg=login(email);
assert.throws(()=>call(reg,'staff'));assert.equal(call(reg,'export').rows.length,1);
const changes={id:'R1',status:'Under Review',notes:'test',version:'[]'};
assert(call(reg,'save',changes).ok);assert.throws(()=>call(reg,'save',changes));
assert.equal(call(owner,'list').rows[0].by,email);
assign('Registrar',false);assert.throws(()=>call(reg,'list'));assert.throws(()=>login(email));
assign('Viewer');assert.throws(()=>call(reg,'list'));assert.equal(call(login(email),'list').rows[0].notes,undefined);
assert.equal(source.length,2);console.log('PASS owner, roles, redaction, conflicts, revocation, reactivation, intake isolation');

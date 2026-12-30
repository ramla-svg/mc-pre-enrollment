const vm=require('node:vm'),fs=require('fs'),assert=require('assert');
const elements={},get=s=>elements[s]??={classList:{add(){},remove(){},toggle(){}},options:[{}],value:'',dataset:{},appendChild(){},addEventListener(e,f){this[e]=f}};
const doc={querySelector:get,querySelectorAll:()=>[],createElement:()=>get('el'),addEventListener:(e,f)=>f()};
const h=['Timestamp','Reference','Record Type','First Name','Last Name','Mobile Number','Applicant Type','Preferred Program','Consent to be contacted'];
let history,printed=false,csv,fail=false;
const ctx={document:doc,window:{CRM_CONFIG:{SHEET_ID:'mock'},addEventListener(){},print(){printed=true}},setTimeout(){},clearTimeout(){},localStorage:{getItem(){}},AbortSignal,crypto:require('crypto').webcrypto,URL:{createObjectURL(b){csv=b}},Blob,google:{accounts:{oauth2:{hasGrantedAllScopes:()=>true,initTokenClient:o=>({requestAccessToken:()=>o.callback({access_token:'mock'})})}}},fetch:async(url,opt)=>{
 let data;
 if(url.includes('userinfo'))data={email:'staff@example.org',email_verified:true,name:'Staff One'};
 else if(url.includes('?fields'))data={sheets:history?[{properties:{title:'CRM History'}}]:[]};
 else if(url.includes('Website')){assert.equal(opt.method,'GET');data={values:[h,['2026-12-26T23:11:23.841Z','R1','','=Example','Test','09','First','BSCS'],['2026-12-27T08:48:14.208Z','R2']]} }
 else if(url.includes(':batchUpdate')){let req=JSON.parse(opt.body).requests;assert.equal(req[0].addSheet.properties.title,'CRM History');history=req[1].updateCells.rows.map(r=>r.values.map(c=>c.userEnteredValue.stringValue));data={}}
 else if(url.includes(':append')){assert(url.includes('CRM%20History')&&url.includes('RAW'));if(fail)return {ok:false,status:403,json:async()=>({})};history.push(JSON.parse(opt.body).values[0]);data={}}
 else data={values:history};
 return {ok:true,json:async()=>data}
}};
get('el').click=()=>{};
vm.runInNewContext(fs.readFileSync('crm/crm.js','utf8').replace('  function connect(write)','  window.test={openDetail,save,loadData,closeDetail,rows:()=>rows}; function connect(write)'),ctx);
const api=ctx.window.test,wait=()=>new Promise(setImmediate);
(async()=>{
 get('#connect').onclick();await wait();assert.equal(api.rows().length,2);assert.equal(get('.uinfo strong').textContent,'Staff One');assert(api.rows()[0].date.includes('27'));assert(!history);
 function change(s){api.openDetail(api.rows()[0]);get('#statusEdit').value=s;get('#notes').value='=text';return api.save()}
 await change('Under Review');assert.equal(history.length,2);await change('Approved');assert.equal(history.length,3);assert.equal(api.rows()[0].status,'Approved');
 history[2][1]='Enrolled';await change('Denied');assert.equal(history.length,3);api.closeDetail();await api.loadData();assert.equal(api.rows()[0].status,'Enrolled');
 fail=true;await change('Denied');assert.equal(api.rows()[0].status,'Enrolled');assert(get('#saveInfo').textContent.includes('unconfirmed'));api.closeDetail();
 get('#filterStatus').value='Enrolled';get('#pdf').onclick();assert(printed&&get('#print').innerHTML.includes('R1')&&!get('#print').innerHTML.includes('R2'));
 get('#exportBtn').onclick();assert((await csv.text()).includes("'=Example"));
 get('#disconnect').onclick();get('#reader').onclick();await wait();await change('Denied');assert.equal(history.length,3);assert(!get('#detail').innerHTML.includes("id='save'"));
 console.log('PASS profile, Manila date, create, append, conflict, reverse sync, denied write, filtered PDF markup, CSV, reader')
})()

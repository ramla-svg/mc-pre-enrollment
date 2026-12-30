(function(){
  const cfg=window.CRM_CONFIG;
  const $ = s => document.querySelector(s);
  let PAGE_SIZE = 8;
  let currentView = "dashboard";
  let page = 1, rows = [], current = null, token = "";


  function toast(m){ const t=$("#toast"); t.textContent=m; t.classList.add("show"); clearTimeout(t._t); t._t=setTimeout(()=>t.classList.remove("show"),2200); }
  function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }
  function pill(s){ const c=String(s).replace(/\s/g,""); return '<span class="pill '+c+'"><i class="dot"></i>'+s+'</span>'; }
  function filtered(){
    const q = ($("#search").value||"").toLowerCase();
    const st = $("#filterStatus").value, pr = $("#filterProgram").value;
    return rows.filter(r=>
      (!q || (r.id+" "+r.first+" "+r.last+" "+r.program+" "+r.mobile).toLowerCase().includes(q)) &&
      (!st || r.status===st) && (!pr || r.program===pr));
  }
  function renderPagination(totalPages){
    const p=$("#pagination"); p.innerHTML="";
    const mk=(label,pg,dis,active,arrow)=>{
      const b=document.createElement("button");
      b.className="page-btn"+(active?" active":"")+(arrow?" svg":"");
      if(dis) b.disabled=true;
      b.dataset.pg=(pg==="prev"||pg==="next")?pg:String(pg);
      if(pg==="prev") b.title="Previous"; if(pg==="next") b.title="Next";
      b.textContent=label;
      if(!dis) b.addEventListener("click",()=>{ let t; if(pg==="prev")t=page-1; else if(pg==="next")t=page+1; else t=Number(pg);
        if(t>=1&&t<=totalPages){ page=t; renderTable(); } });
      p.appendChild(b);
    };
    if(totalPages<=1){ mk("\u2190","prev",true,false,true); const d=document.createElement("span"); d.className="page-btn active"; d.textContent="1"; p.appendChild(d); mk("\u2192","next",true,false,true); return; }
    mk("\u2190","prev",page===1,false,true);
    const maxShow=7, pages=[];
    if(totalPages<=maxShow){ for(let i=1;i<=totalPages;i++) pages.push(i); }
    else { pages.push(1); if(page>3) pages.push("\u2026"); for(let i=Math.max(2,page-1);i<=Math.min(totalPages-1,page+1);i++) pages.push(i); if(page<totalPages-2) pages.push("\u2026"); pages.push(totalPages); }
    pages.forEach(pg=>{ if(pg==="\u2026"){ const s=document.createElement("span"); s.className="page-btn"; s.style.cssText="cursor:default;border:0;background:transparent"; s.textContent="\u2026"; p.appendChild(s); } else mk(String(pg),pg,false,pg===page,false); });
    mk("\u2192","next",page===totalPages,false,true);
  }

  function renderMiniAnalytics(){
    const total=rows.length;
    $("#miniAnalytics").innerHTML=["",...states].map(s=>'<button class="btn" data-filter="'+s+'">'+(s||"Total")+' · '+(s?rows.filter(r=>r.status===s).length:total)+'</button>').join("");
  }

  function renderTable(){
    const list=filtered();
    const totalPages=Math.max(1,Math.ceil(list.length/PAGE_SIZE));
    if(page>totalPages) page=totalPages; if(page<1) page=1;
    const start=(page-1)*PAGE_SIZE; const pageRows=list.slice(start,start+PAGE_SIZE);
    $("#rows").innerHTML = pageRows.length ? pageRows.map(r=>
      "<tr data-id='"+esc(r.id).replaceAll("'","&#39;")+"'>"+
        "<td class='cell-applicant'><div class='app-name'>"+esc(r.first)+" "+esc(r.last)+"</div><div class='app-id'>"+esc(r.id)+"</div></td>"+
        "<td>"+esc(r.program)+"</td><td>"+esc(r.type)+"</td><td>"+esc(r.mobile)+"</td><td>"+esc(r.date)+"</td>"+
        "<td>"+pill(r.status)+"</td>"+
        "<td class='col-action'><button class='kebab' data-id='"+esc(r.id).replaceAll("'","&#39;")+"' title='Actions'>\u22EE</button></td>"+
      "</tr>").join("")
      : '<tr><td colspan="7" class="empty">No applications match your filters.</td></tr>';
    $("#showing").textContent = list.length ? ("Showing "+(start+1)+"\u2013"+(start+pageRows.length)+" of "+list.length+" results") : "No results";
    renderPagination(totalPages);
    renderMiniAnalytics();
  }
  function renderActive(){
    if(currentView==="dashboard") renderTable();
  }
  function openDetail(r){
    if(busy)return; current=r;
    $("#detail").innerHTML =
      "<h3>"+esc(r.id)+" \u2014 "+esc(r.first)+" "+esc(r.last)+"</h3>"+
      "<p class='sub'>"+esc(r.program)+" \u00b7 "+esc(r.type)+"</p>"+
      "<div class='row'><span class='k'>Status</span>"+pill(r.status)+"</div>"+
      "<div class='row'><span class='k'>Program</span>"+esc(r.program)+"</div>"+
      "<div class='row'><span class='k'>Applicant type</span>"+esc(r.type)+"</div>"+
      "<div class='row'><span class='k'>Mobile</span>"+esc(r.mobile)+"</div>"+
      "<div class='row'><span class='k'>Date submitted</span>"+esc(r.date)+"</div>"+
      '<label>Status<select class="sel" id="statusEdit" '+(edit?'':'disabled')+'>'+states.map(s=>'<option '+(s===r.status?'selected':'')+'>'+s+'</option>').join('')+'</select></label>'+
      '<label>Staff notes<textarea maxlength="3000" id="notes" '+(edit?'':'readonly')+'>'+esc(r.notes)+'</textarea></label>'+
      '<p>'+esc(r.by)+' '+esc(r.updated)+'</p><p role="alert" id="saveInfo"></p>'+
      "<div class='actions'>"+(edit?"<button class='btn primary' id='save' data-act='save'>Save changes</button>":"")+

        "<button class='btn' data-act='close'>Close</button>"+
      "</div>";
    $("#detailPanel").classList.add("show");
  }
  function closeDetail(){ $("#detailPanel").classList.remove("show"); current=null; }
  function setView(v){
    currentView=v;
    document.querySelectorAll(".nav-item").forEach(n=>n.classList.toggle("active", n.dataset.view===v));
    document.querySelectorAll(".view").forEach(s=>{ s.hidden = (s.id!=="view-"+v); });
    const names={dashboard:"Dashboard",settings:"Settings"};
    const cr=$("#crumbs"); if(cr) cr.innerHTML="Masbate Colleges <b>/</b> "+names[v];
    if(v==="dashboard") page=1;
    renderActive();
  }
  function fillPrograms(){
    const sel=$("#filterProgram");
    [...new Set(rows.map(r=>r.program))].sort().forEach(p=>{
      if([...sel.options].some(o=>o.value===p)) return;
      const o=document.createElement("option"); o.value=p; o.textContent=p; sel.appendChild(o);
    });
  }

  function bind(){
    document.querySelectorAll(".nav-item").forEach(n=>n.addEventListener("click",()=>setView(n.dataset.view)));
    $("#search").addEventListener("input",()=>{ page=1; renderTable(); });
    $("#filterStatus").addEventListener("change",()=>{ page=1; renderTable(); });
    $("#filterProgram").addEventListener("change",()=>{ page=1; renderTable(); });
    $("#rows").addEventListener("click",e=>{ const tr=e.target.closest("tr[data-id]"); if(tr){ const r=rows.find(x=>x.id===tr.dataset.id); if(r) openDetail(r);} });
    $("#detail").addEventListener("click",e=>{ const b=e.target.closest("button[data-act]"); if(!b) return;
      if(b.dataset.act==="save")return save(); if(!busy && b.dataset.act==="close") closeDetail();
    });
    $("#detailPanel").addEventListener("click",e=>{ if(!busy && e.target.id==="detailPanel") closeDetail(); });
    $("#settingsSave").addEventListener("click",()=>{
      PAGE_SIZE = parseInt($("#setPageSize").value,10)||8;
      localStorage.setItem("crm_pageSize", String(PAGE_SIZE));
      $("#filterStatus").value=$("#setDefaultStatus").value; localStorage.setItem("crm_defaultStatus", $("#setDefaultStatus").value);
      if(currentView==="dashboard") page=1;
      toast("Settings saved.");
    });
    if($("#settingsSaveInline")) $("#settingsSaveInline").addEventListener("click",()=>{
      PAGE_SIZE = parseInt($("#setPageSize").value,10)||8;
      localStorage.setItem("crm_pageSize", String(PAGE_SIZE));
      $("#filterStatus").value=$("#setDefaultStatus").value; localStorage.setItem("crm_defaultStatus", $("#setDefaultStatus").value);
      if(currentView==="dashboard") page=1;
      toast("Settings saved.");
    });
    if($("#settingsSaveBar")) $("#settingsSaveBar").addEventListener("click",()=>{
      PAGE_SIZE = parseInt($("#setPageSize").value,10)||8;
      localStorage.setItem("crm_pageSize", String(PAGE_SIZE));
      $("#filterStatus").value=$("#setDefaultStatus").value; localStorage.setItem("crm_defaultStatus", $("#setDefaultStatus").value);
      if(currentView==="dashboard") page=1;
      toast("Settings saved.");
    });
    $("#refreshBtn").addEventListener("click",loadData);
  }
  const states=["New","Under Review","Approved","Denied","Enrolled","Archived"];
  const base="https://sheets.googleapis.com/v4/spreadsheets/"+cfg.SHEET_ID;
  const historyName="CRM History", fields=["Reference","Status","Notes","Updated At","Updated By","Change ID"];
  const range=name=>encodeURIComponent("'"+name+"'!A:F");
  const ph=new Intl.DateTimeFormat("en-PH",{timeZone:"Asia/Manila",dateStyle:"medium",timeStyle:"short"});
  const date=v=>v&&!isNaN(Date.parse(v))?ph.format(new Date(v)):String(v||"");
  let edit=false,email="",session=0,busy=false,timer;
  function disconnect(msg){
    session++;clearTimeout(timer);busy=false;token=email="";rows=[];closeDetail();
    for(const s of ["#rows","#detail","#print","#miniAnalytics",".avatar",".uinfo strong",".uinfo small"])$(s).textContent="";
    $("#filterProgram").options.length=1;$("#search").value="";
    $("#app").hidden=true;$("#login").hidden=false;$("#notice").textContent=msg;
    $("#connect").disabled=$("#reader").disabled=$("#refreshBtn").disabled=false;
  }
  async function request(path,body){
    const seq=session;
    let res,data;
    try{
      res=await fetch(path==="profile"?"https://openidconnect.googleapis.com/v1/userinfo":base+path,{
        headers:{Authorization:"Bearer "+token,...(body?{"Content-Type":"application/json"}:{})},
        method:body?"POST":"GET",body:body?JSON.stringify(body):undefined,cache:"no-store",signal:AbortSignal.timeout(20000)});
      data=await res.json();
    }catch{throw Error("Google did not respond. Refresh to check the latest data.")}
    if(seq!==session)throw Error("Session ended.");
    if(!res.ok||data.error)throw Error(res.status===403?"Check spreadsheet permissions and Google Sheets API access.":"Google request failed ("+res.status+"). Reconnect.");
    return data;
  }
  async function history(){
    const meta=await request("?fields=sheets(properties(title))");
    if(!meta.sheets.some(s=>s.properties.title===historyName))return null;
    const [header,...events]=(await request("/values/"+range(historyName))).values||[];
    if(!header||fields.some((f,i)=>header[i]!==f))throw Error("CRM History headers differ. Check the tracker.");
    const latest=new Map();
    for(const event of events){
      if(!event.some(Boolean))continue;
      if(!event[0]||!states.includes(event[1]))throw Error("Invalid reference or status in CRM History.");
      latest.set(event[0],event);
    }
    return latest;
  }
  function apply(r,event=[]){
    return {...r,status:event[1]||"New",notes:event[2]||"",updated:date(event[3]),by:event[4]||"",version:JSON.stringify(event)};
  }
  function synced(){
    $("#sync").textContent=(edit?"Staff mode":"View only")+" · Synced "+date(new Date().toISOString())+" PHT · Refresh for updates";
  }
  async function loadData(){
    if(busy||current)return;
    const seq=session;busy=true;$("#refreshBtn").disabled=true;
    try{
      const [source,events]=await Promise.all([request("/values/"+encodeURIComponent("'Website Pre-enrollment'!A:I")),history()]);
      if(seq!==session)return;
      const [head,...body]=source.values||[];
      const names=["Reference","First Name","Last Name","Mobile Number","Applicant Type","Preferred Program","Timestamp"];
      if(!head||names.some(n=>!head.includes(n)))throw Error("Tracker headers missing.");
      const indexes=names.map(n=>head.indexOf(n));
      const next=body.filter(r=>r.some(Boolean)).map(r=>{
        const [id,first,last,mobile,type,program,time]=indexes.map(i=>String(r[i]??""));
        return apply({id,first,last,mobile,type,program,date:date(time)},events?.get(id));
      });
      if(next.some(r=>!r.id)||new Set(next.map(r=>r.id)).size!==next.length)throw Error("Missing or duplicate reference.");
      rows=next;const old=$("#filterProgram").value;$("#filterProgram").options.length=1;fillPrograms();
      $("#filterProgram").value=rows.some(r=>r.program===old)?old:"";
      setView("dashboard");synced();$("#login").hidden=true;$("#app").hidden=false;
    }catch(e){if(seq===session)disconnect(e.message)}
    finally{if(seq===session){busy=false;$("#refreshBtn").disabled=false}}
  }
  async function save(){
    if(!edit||busy||!current)return;
    const seq=session,r=current,status=$("#statusEdit").value,notes=$("#notes").value;
    if(!states.includes(status)||notes.length>3000)return;
    if(status===r.status&&notes===r.notes){$("#saveInfo").textContent="No changes.";return}
    busy=true;$("#save").disabled=true;$("#saveInfo").textContent="Checking tracker…";
    try{
      const events=await history();
      if(seq!==session)return;
      if(JSON.stringify(events?.get(r.id)||[])!==r.version)throw Error("Another change was recorded. Close and refresh before editing.");
      const event=[r.id,status,notes,new Date().toISOString(),email,crypto.randomUUID()];
      if(!events){
        const sheetId=crypto.getRandomValues(new Uint32Array(1))[0]>>>1;
        await request(":batchUpdate",{requests:[
          {addSheet:{properties:{sheetId,title:historyName,gridProperties:{frozenRowCount:1,columnCount:6}}}},
          {updateCells:{start:{sheetId,rowIndex:0,columnIndex:0},rows:[fields,event].map(row=>({values:row.map(stringValue=>({userEnteredValue:{stringValue}}))})),fields:"userEnteredValue"}}
        ]});
      }else await request("/values/"+range(historyName)+":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",{values:[event]});
      if(seq!==session)return;
      const check=(await history())?.get(r.id);
      if(seq!==session)return;
      if(!check||event.some((v,i)=>check[i]!==v))throw Error("Latest change differs. Close and refresh.");
      Object.assign(r,apply(r,check));closeDetail();renderTable();toast("Saved and verified in Google Sheets.");
    }catch(e){if(seq===session)$("#saveInfo").textContent="Save unconfirmed. "+e.message}
    finally{if(seq===session){busy=false;if($("#save"))$("#save").disabled=false}}
  }
  function report(pdf){
    const data=[["Reference","Applicant","Program","Type","Mobile","Submitted (PHT)","Status"],...filtered().map(r=>[r.id,r.first+" "+r.last,r.program,r.type,r.mobile,r.date,r.status])];
    if(pdf){
      $("#print").innerHTML="<h2>Masbate Colleges · Pre-enrollment</h2><p>"+(data.length-1)+" applications · "+date(new Date().toISOString())+" PHT</p><table>"+data.map((row,i)=>"<tr>"+row.map(v=>i?"<td>"+esc(v)+"</td>":"<th>"+esc(v)+"</th>").join("")+"</tr>").join("")+"</table>";
      window.print();return;
    }
    const field=v=>'"'+(/^\s*[=+@-]|^[\t\r\n]/.test(v)?"'":"")+String(v).replaceAll('"','""')+'"';
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\uFEFF"+data.map(row=>row.map(field).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
    a.download="MC-Pre-Enrollment.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  }
  function connect(write){
    const seq=++session;edit=write;
    $("#connect").disabled=$("#reader").disabled=true;$("#notice").textContent="Waiting for Google…";
    timer=setTimeout(()=>disconnect("Sign-in timed out."),120000);
    try{
      const scope="https://www.googleapis.com/auth/spreadsheets"+(edit?"":".readonly");
      google.accounts.oauth2.initTokenClient({client_id:cfg.CLIENT_ID,scope:"openid email profile "+scope,include_granted_scopes:false,
        error_callback:()=>{if(seq===session)disconnect("Sign-in closed or blocked.")},
        callback:async r=>{
          if(seq!==session)return;
          clearTimeout(timer);
          if(!r.access_token||r.error||!google.accounts.oauth2.hasGrantedAllScopes(r,scope))return disconnect("Access declined. Try View only.");
          token=r.access_token;timer=setTimeout(()=>disconnect("Session expired. Reconnect."),Math.max(1,(Number(r.expires_in)||3600)-30)*1000);
          try{
            const user=await request("profile");if(seq!==session)return;
            if(!user.email||!user.email_verified)throw Error("Allow access to your verified Google email.");
            email=user.email;$(".uinfo strong").textContent=user.name||email;$(".uinfo small").textContent=email;
            $(".avatar").textContent=(user.name||email).split(/\s+/).slice(0,2).map(n=>n[0]).join("").toUpperCase();
            $("#notice").textContent="Reading tracker…";await loadData();
          }catch(e){if(seq===session)disconnect(e.message)}
        }}).requestAccessToken();
    }catch{disconnect("Google sign-in unavailable. Try again.")}
  }
  document.addEventListener("DOMContentLoaded",()=>{
    bind();disconnect("");PAGE_SIZE=Number(localStorage.getItem("crm_pageSize"))||8;
    $("#setPageSize").value=String(PAGE_SIZE);
    $("#filterStatus").value=$("#setDefaultStatus").value=localStorage.getItem("crm_defaultStatus")||"";
    $("#connect").onclick=()=>connect(true);$("#reader").onclick=()=>connect(false);
    $("#disconnect").onclick=()=>disconnect("Disconnected.");
    $("#miniAnalytics").onclick=e=>{const b=e.target.closest("[data-filter]");if(b){$("#filterStatus").value=b.dataset.filter;page=1;renderTable()}};
    $("#exportBtn").onclick=()=>report(false);$("#pdf").onclick=()=>report(true);
    window.addEventListener("pagehide",()=>disconnect(""));
  });
})();

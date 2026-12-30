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
  let sisRequest=0;
  function clearSis(){
    sisRequest++;
    $("#sisContent").replaceChildren();
    $("#sisMessage").textContent="";
  }
  async function admissions(change={}){
    if(!edit||!token||currentView!=="sis")return;
    clearSis();
    const request=sisRequest, msg=$("#sisMessage"), box=$("#sisContent");
    msg.textContent=change.action?"Verifying approval and saving…":"Connecting to SIS… The first visit can take a minute.";
    try{
      const res=await fetch("https://sis.masbatecolleges.com/crm/admissions/",{
        method:"POST",credentials:"omit",cache:"no-store",
        signal:AbortSignal.timeout(95000),body:JSON.stringify({action:"list",token,...change})
      });
      const data=await res.json();
      if(request!==sisRequest)return;
      if(!res.ok||data.error){
        msg.textContent=data.error||"SIS unavailable. Refresh to check again.";
        return;
      }
      const {queue,linked,programs}=data;
      msg.textContent=(change.action?"Student record created. ":"")+queue.length+" ready for review · "+linked.length+" linked to SIS";
      box.innerHTML='<div class="toolbar"><div class="search"><input type="search" aria-label="Find applicant or student" placeholder="Search by name, ID or program"></div></div><div id="sisList"></div>';
      const input=box.querySelector("input"), list=$("#sisList");
      function render(){
        const match=r=>[r.name,r.id,r.school,r.program].join(" ").toLowerCase().includes(input.value.trim().toLowerCase());
        const table=(title,head,body,empty)=>'<h3 style="margin:18px">'+title+'</h3>'+(body?'<div style="overflow:auto"><table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join("")+'</tr></thead><tbody>'+body+'</tbody></table></div>':'<p style="margin:18px">'+empty+'</p>');
        const name=r=>esc(r.name)+'<br><small>'+esc(r.id)+'</small>';
        list.innerHTML=table("Approved applications",["Applicant","Requested program","Action"],
          queue.map((r,i)=>match(r)?'<tr><td>'+name(r)+'</td><td>'+esc(r.program)+'</td><td><button class="btn" data-review="'+i+'">Review</button></td></tr>':"").join(""),
          input.value?"No matches.":"New approvals will appear here after refresh.")+
          table("Linked SIS students",["Student","School ID","Program","Year","Approved class schedule"],
          linked.filter(match).map(r=>'<tr><td>'+name(r)+'</td><td>'+esc(r.school)+'</td><td>'+esc(r.program)+'</td><td>'+esc(r.year)+'</td><td>'+(r.archived?"Archived":r.schedule.map(esc).join("<br>")||"No approved classes")+'</td></tr>').join(""),
          input.value?"No matches.":"No linked students yet.");
        list.querySelectorAll("[data-review]").forEach(b=>b.onclick=()=>review(queue[b.dataset.review]));
      }
      function review(r){
        list.innerHTML='<form style="padding:20px"><h3>'+esc(r.name)+'</h3><p>'+esc(r.id)+' · Requested '+esc(r.program)+'</p><div class="toolbar" style="padding-inline:0"><label>School ID <input class="sel" autocomplete="off" name="school" required maxlength="24"></label><label>Program <select class="sel" name="code" required><option value="">Choose program</option>'+programs.map(p=>'<option value="'+esc(p.code)+'">'+esc(p.code)+' · '+esc(p.title)+'</option>').join("")+'</select></label><label>Year <input class="sel" type="number" name="year" min="1" max="8" required></label></div><p>Check the official roster first. Creating a student leaves application status, enrollment and payments unchanged.</p><div class="toolbar"><button class="btn primary" '+(programs.length?"":"disabled")+'>Create SIS student</button><button type="button" class="btn">Cancel</button></div></form>';
        const form=list.querySelector("form");
        if(!programs.length)form.append("Add an active degree program in the SIS catalog first.");
        form.querySelector('[type="button"]').onclick=render;
        form.onsubmit=e=>{
          e.preventDefault();
          const fields=Object.fromEntries(new FormData(form));
          fields.school=fields.school.trim().toUpperCase();
          if(confirm("Create SIS student "+r.name+" · "+fields.school+" · "+fields.code+" · Year "+fields.year+"?"))
            admissions({...r,...fields,action:"create"});
        };
      }
      input.oninput=render;
      render();
    }catch{
      if(request===sisRequest)msg.textContent=change.action?"Save unconfirmed. Refresh and check linked students before retrying.":"SIS unavailable. Applications remain in Google Sheets. Refresh to reconnect.";
    }
  }
  function setView(v){
    if(v==="sis"&&!edit)return;
    if(v!=="sis")clearSis();
    if(v==="staff"){if(role!=="System Admin")return;staffList()} currentView=v;
    document.querySelectorAll(".nav-item").forEach(n=>n.classList.toggle("active", n.dataset.view===v));
    document.querySelectorAll(".view").forEach(s=>{ s.hidden = (s.id!=="view-"+v); });
    if(v==="sis")admissions();
    const names={sis:"SIS Admissions",dashboard:"Dashboard",settings:"Settings",staff:"Staff Management"};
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
    $("#refreshBtn").addEventListener("click",()=>currentView==="sis"?admissions():loadData());
  }
  const states=["New","Under Review","Approved","Denied","Enrolled","Archived"];
  const ph=new Intl.DateTimeFormat("en-PH",{timeZone:"Asia/Manila",dateStyle:"medium",timeStyle:"short"});
  const date=v=>v&&!isNaN(Date.parse(v))?ph.format(new Date(v)):String(v||"");
  let edit=false,email="",session=0,busy=false,timer;
  function disconnect(msg){
    clearSis();edit=false;$("#sisNav").hidden=true;clearInterval(poll);role="";$("#accounts").textContent=$("#owner").textContent=$("#staffMsg").textContent="";$("#gmail").value="";
    session++;clearTimeout(timer);busy=false;token=email="";rows=[];closeDetail();
    for(const s of ["#rows","#detail","#print","#miniAnalytics",".avatar",".uinfo strong",".uinfo small"])$(s).textContent="";
    $("#filterProgram").options.length=1;$("#search").value="";
    $("#app").hidden=true;$("#login").hidden=false;$("#notice").textContent=msg;
    $("#connect").disabled=$("#refreshBtn").disabled=false;
  }
  let role="",poll;
  async function call(action,extra={}){
    const seq=session;
    let data;
    try{
      const response=await fetch(cfg.API_URL,{method:"POST",credentials:"omit",cache:"no-store",
        body:JSON.stringify({action,token,...extra}),signal:AbortSignal.timeout(30000)});
      data=await response.json();
    }catch{throw Error("CRM server unavailable. Check your connection and deployment.")}
    if(seq!==session)throw Error("Session ended.");
    if(data.error){
      if(/access denied|session expired|access changed/i.test(data.error))disconnect(data.error);
      throw Error(data.error);
    }
    return data;
  }
  async function staffList(change){
    const seq=session;
    try{
      $("#staffMsg").textContent="Checking access…";
      const result=await call(change?"assign":"staff",change);
      if(seq!==session)return;
      $("#accounts").textContent="";
      for(const member of result.staff){
        const tr=document.createElement("tr");
        tr.innerHTML="<td>"+esc(member.email)+"</td><td><select class='sel' aria-label='Role'><option>Viewer</option><option>Registrar</option></select></td><td>"+esc(date(member.last)||"Never")+"</td><td><button class='btn'>"+(member.active?"Revoke":"Reactivate")+"</button></td>";
        const select=tr.querySelector("select");select.value=member.role;
        function update(active){
          if(confirm((active?"Allow "+select.value+" access for ":"Revoke access for ")+member.email+"?"))
            staffList({email:member.email,role:select.value,active});
          else select.value=member.role;
        }
        select.disabled=!member.active;select.onchange=()=>update(true);
        tr.querySelector("button").onclick=()=>update(!member.active);
        $("#accounts").appendChild(tr);
      }
      $("#staffMsg").textContent=change?"Access updated.":"";
      if(change)$("#gmail").value="";
    }catch(e){if(seq===session)$("#staffMsg").textContent=e.message}
  }
  function bindStaff(){
    $("#grant").onsubmit=e=>{
      e.preventDefault();
      const email=$("#gmail").value.trim().toLowerCase(),role=$("#role").value;
      if(confirm("Grant "+role+" access to "+email+"?"))staffList({email,role,active:true});
    };
  }
  async function loadData(exporting=false){
    if(busy||current)return false;
    const seq=session;busy=true;$("#refreshBtn").disabled=true;
    try{
      const data=await call(exporting===true?"export":"list");
      if(seq!==session)return false;
      rows=data.rows.map(r=>({...r,date:date(r.time),updated:date(r.updated)}));
      const old=$("#filterProgram").value;$("#filterProgram").options.length=1;fillPrograms();
      $("#filterProgram").value=rows.some(r=>r.program===old)?old:"";
      setView("dashboard");$("#login").hidden=true;$("#app").hidden=false;
      $("#sync").textContent=role+" · Synced "+date(new Date().toISOString())+" PHT";
      return true;
    }catch(e){if(seq===session)disconnect(e.message);return false}
    finally{if(seq===session){busy=false;$("#refreshBtn").disabled=false}}
  }
  async function exportRows(pdf){if(edit&&await loadData(true))report(pdf)}
  async function save(){
    if(!edit||busy||!current)return;
    const seq=session,{id,version}=current;
    busy=true;$("#save").disabled=true;
    try{
      const result=await call("save",{id,version,status:$("#statusEdit").value,notes:$("#notes").value});
      if(seq!==session||!result.ok)return;
      closeDetail();busy=false;if(await loadData())toast("Saved and verified in Google Sheets.");
    }catch(e){if(seq===session)$("#saveInfo").textContent=e.message}
    finally{if(seq===session){busy=false;if($("#save"))$("#save").disabled=false}}
  }
  function connect(){
    if(!cfg.API_URL){disconnect("Staff backend is not configured.");return}
    const seq=++session;
    $("#connect").disabled=true;$("#notice").textContent="Waiting for Google…";
    timer=setTimeout(()=>disconnect("Sign-in timed out."),120000);
    try{
      google.accounts.oauth2.initCodeClient({client_id:cfg.CLIENT_ID,scope:"openid email profile",include_granted_scopes:false,ux_mode:"popup",
        error_callback:()=>{if(seq===session)disconnect("Sign-in closed or blocked.")},
        callback:async result=>{
          if(seq!==session)return;
          try{
            if(!result.code)throw Error("Google sign-in was declined.");
            const user=await call("login",{code:result.code});
            if(seq!==session)return;
            clearTimeout(timer);timer=setTimeout(()=>disconnect("Session expired."),1800000);
            token=user.token;email=user.email;role=user.role;edit=["System Admin","Registrar"].includes(role);
            $("#sisNav").hidden=!edit;$("#manage").hidden=role!=="System Admin";
            $("#owner").textContent=email+" · Sole System Admin";
            $("#exportBtn").hidden=$("#pdf").hidden=!edit;
            $(".uinfo strong").textContent=user.name;$(".uinfo small").textContent=email+" · "+role;
            $(".avatar").textContent=user.name.slice(0,2).toUpperCase();
            if(await loadData())poll=setInterval(()=>call("check").catch(e=>{if(seq===session)disconnect(e.message)}),60000);
          }catch(e){if(seq===session)disconnect(e.message)}
        }}).requestCode();
    }catch{disconnect("Google sign-in unavailable. Try again.")}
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
  document.addEventListener("DOMContentLoaded",()=>{
    bind();disconnect("");PAGE_SIZE=Number(localStorage.getItem("crm_pageSize"))||8;
    $("#setPageSize").value=String(PAGE_SIZE);
    $("#filterStatus").value=$("#setDefaultStatus").value=localStorage.getItem("crm_defaultStatus")||"";
    $("#connect").onclick=connect; bindStaff();
    $("#disconnect").onclick=()=>{call("logout").catch(()=>{});disconnect("Disconnected.")};
    $("#miniAnalytics").onclick=e=>{const b=e.target.closest("[data-filter]");if(b){$("#filterStatus").value=b.dataset.filter;page=1;renderTable()}};
    $("#exportBtn").onclick=()=>exportRows(false);$("#pdf").onclick=()=>exportRows(true);
    window.addEventListener("pagehide",()=>disconnect(""));
  });
})();

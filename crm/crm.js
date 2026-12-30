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
    $("#miniAnalytics").textContent="Total applications · "+total;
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
    current=r;
    $("#detail").innerHTML =
      "<h3>"+esc(r.id)+" \u2014 "+esc(r.first)+" "+esc(r.last)+"</h3>"+
      "<p class='sub'>"+esc(r.program)+" \u00b7 "+esc(r.type)+"</p>"+
      "<div class='row'><span class='k'>Status</span>"+pill(r.status)+"</div>"+
      "<div class='row'><span class='k'>Program</span>"+esc(r.program)+"</div>"+
      "<div class='row'><span class='k'>Applicant type</span>"+esc(r.type)+"</div>"+
      "<div class='row'><span class='k'>Mobile</span>"+esc(r.mobile)+"</div>"+
      "<div class='row'><span class='k'>Date submitted</span>"+esc(r.date)+"</div>"+
      "<div class='actions'>"+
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
    renderActive();
    if(v==="dashboard") page=1;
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
      if(b.dataset.act==="close") closeDetail();
    });
    $("#detailPanel").addEventListener("click",e=>{ if(e.target.id==="detailPanel") closeDetail(); });
    $("#settingsSave").addEventListener("click",()=>{
      PAGE_SIZE = parseInt($("#setPageSize").value,10)||8;
      localStorage.setItem("crm_pageSize", String(PAGE_SIZE));
      localStorage.setItem("crm_defaultStatus", $("#setDefaultStatus").value);
      if(currentView==="dashboard") page=1;
      toast("Settings saved.");
    });
    if($("#settingsSaveInline")) $("#settingsSaveInline").addEventListener("click",()=>{
      PAGE_SIZE = parseInt($("#setPageSize").value,10)||8;
      localStorage.setItem("crm_pageSize", String(PAGE_SIZE));
      localStorage.setItem("crm_defaultStatus", $("#setDefaultStatus").value);
      if(currentView==="dashboard") page=1;
      toast("Settings saved.");
    });
    if($("#settingsSaveBar")) $("#settingsSaveBar").addEventListener("click",()=>{
      PAGE_SIZE = parseInt($("#setPageSize").value,10)||8;
      localStorage.setItem("crm_pageSize", String(PAGE_SIZE));
      localStorage.setItem("crm_defaultStatus", $("#setDefaultStatus").value);
      if(currentView==="dashboard") page=1;
      toast("Settings saved.");
    });
    $("#refreshBtn").addEventListener("click",loadData);
  }
  const scope="https://www.googleapis.com/auth/spreadsheets.readonly";
  let generation=0, timer;
  function disconnect(message){
    generation++;
    clearTimeout(timer);
    token=""; rows=[]; closeDetail();
    $("#detail").textContent=""; $("#rows").textContent="";
    $("#filterProgram").options.length=1; $("#search").value="";
    $("#app").hidden=true; $("#login").hidden=false;
    $("#notice").textContent=message; $("#connect").disabled=false;
    $("#refreshBtn").disabled=false;
  }
  async function loadData(){
    const seq=++generation;
    $("#refreshBtn").disabled=true;
    $("#notice").textContent="Reading tracker…";
    try{
      const range=encodeURIComponent("'Website Pre-enrollment'!A:I");
      const res=await fetch("https://sheets.googleapis.com/v4/spreadsheets/"+cfg.SHEET_ID+"/values/"+range,{
        headers:{Authorization:"Bearer "+token},cache:"no-store",signal:AbortSignal.timeout(15000)
      });
      if(seq!==generation)return;
      if(!res.ok){
        const problem=await res.json().catch(()=>({}));
        if(seq!==generation)return;
        const reason=problem?.error?.details?.find(d=>d.reason)?.reason;
        if(reason==="SERVICE_DISABLED")return disconnect("Enable the Google Sheets API in the CRM OAuth project, then reconnect.");
        if(res.status===401)return disconnect("Session expired. Reconnect.");
        return disconnect("Google Sheets returned "+res.status+". Check tracker access, Google consent and Sheets API enablement.");
      }
      const data=await res.json();
      if(seq!==generation)return;
      const [head,...body]=data.values||[];
      const names=["Reference","First Name","Last Name","Mobile Number","Applicant Type","Preferred Program","Timestamp"];
      if(!head||names.some(n=>!head.includes(n)))return disconnect("Tracker headers missing. Check the website tab.");
      const indexes=names.map(n=>head.indexOf(n));
      rows=body.filter(r=>r.some(Boolean)).map(r=>{
        const [id,first,last,mobile,type,program,date]=indexes.map(i=>String(r[i]??""));
        if(!id)throw Error("reference");
        return {id,first,last,mobile,type,program,date,status:"Unrecorded"};
      });
      if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error("reference");
      closeDetail(); $("#filterProgram").options.length=1; fillPrograms();
      page=1; setView("dashboard"); $("#login").hidden=true; $("#app").hidden=false;
      $("#refreshBtn").disabled=false;
      toast("Tracker loaded · "+rows.length+" records");
    }catch(e){
      if(seq===generation)disconnect(e.message==="reference"?"Missing or duplicate reference. Check the tracker.":e.name==="TimeoutError"?"Sheets timed out. Reconnect.":"Could not load tracker. Reconnect.");
    }
  }
  document.addEventListener("DOMContentLoaded",()=>{
    bind();disconnect("");
    PAGE_SIZE=Number(localStorage.getItem("crm_pageSize"))||8;
    $("#setPageSize").value=String(PAGE_SIZE);
    $("#filterStatus").value=$("#setDefaultStatus").value="";
    $("#disconnect").onclick=()=>disconnect("Disconnected.");
    $("#connect").onclick=()=>{
      const seq=++generation;
      $("#connect").disabled=true;
      $("#notice").textContent="Waiting for Google…";
      timer=setTimeout(()=>disconnect("Sign-in timed out. Try again."),120000);
      try{
        google.accounts.oauth2.initTokenClient({
          client_id:cfg.CLIENT_ID,scope,include_granted_scopes:false,
          error_callback:()=>{if(seq===generation)disconnect("Google sign-in closed or blocked.");},
          callback:r=>{
            if(seq!==generation)return;
            clearTimeout(timer);
            if(!r.access_token||r.error)return disconnect("Google access declined or unavailable.");
            token=r.access_token;
            timer=setTimeout(()=>disconnect("Session expired. Reconnect."),Math.max(1,(Number(r.expires_in)||3600)-30)*1000);
            loadData();
          }
        }).requestAccessToken();
      }catch{disconnect("Google sign-in unavailable. Check connection and try again.");}
    };
    window.addEventListener("pagehide",()=>disconnect(""));
  });
})();

/* Pre-Enrollment Staff CRM — Dashboard is the applications list (with export); Settings tab.
   Demo mode (default): sample data. Real mode: set API_URL + CLIENT_ID in config.js, sign in with Google. */
(function(){
  const cfg = window.CRM_CONFIG || {API_URL:"",CLIENT_ID:"",USE_DEMO:true};
  const $ = s => document.querySelector(s);
  let PAGE_SIZE = 8;
  let currentView = "dashboard";
  let page = 1, rows = [], current = null, token = "";

  const DEMO = [
    {id:"MC-1001",first:"Juan",last:"Dela Cruz",mobile:"0917-000-0001",type:"Incoming freshman",program:"BSCE",status:"New",date:"2026-12-01",notes:""},
    {id:"MC-1002",first:"Maria",last:"Santos",mobile:"0918-000-0002",type:"Transferee",program:"BSBA",status:"Under Review",date:"2026-12-02",notes:""},
    {id:"MC-1003",first:"Pedro",last:"Reyes",mobile:"0919-000-0003",type:"Incoming freshman",program:"BSED",status:"Approved",date:"2026-12-03",notes:""},
    {id:"MC-1004",first:"Ana",last:"Cruz",mobile:"0920-000-0004",type:"Returning student",program:"BSCS",status:"New",date:"2026-12-04",notes:""},
    {id:"MC-1005",first:"Luis",last:"Garcia",mobile:"0921-000-0005",type:"Incoming freshman",program:"BSBA",status:"Denied",date:"2026-12-05",notes:""},
    {id:"MC-1006",first:"Carmen",last:"Lopez",mobile:"0922-000-0006",type:"Transferee",program:"BSHM",status:"Enrolled",date:"2026-12-06",notes:""},
    {id:"MC-1007",first:"Mark",last:"Santos",mobile:"0923-000-0007",type:"Incoming freshman",program:"BSCrim",status:"Under Review",date:"2026-12-07",notes:""},
    {id:"MC-1008",first:"Pia",last:"Romero",mobile:"0924-000-0008",type:"Incoming freshman",program:"BSCE",status:"Approved",date:"2026-12-08",notes:""},
    {id:"MC-1009",first:"Jose",last:"Bustos",mobile:"0925-000-0009",type:"Incoming freshman",program:"BSED",status:"New",date:"2026-12-09",notes:""},
    {id:"MC-1010",first:"Lea",last:"Mendoza",mobile:"0926-000-0010",type:"Transferee",program:"BSBA",status:"Denied",date:"2026-12-10",notes:""},
    {id:"MC-1011",first:"Rafael",last:"Navarro",mobile:"0927-000-0011",type:"Incoming freshman",program:"BSCE",status:"Approved",date:"2026-12-11",notes:""},
    {id:"MC-1012",first:"Sofia",last:"Tolentino",mobile:"0928-000-0012",type:"Returning student",program:"BSCS",status:"Archived",date:"2026-12-12",notes:""}
  ];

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
    const c=s=>rows.filter(r=>r.status===s).length;
    const chip=(label,value,color)=>"<span class='mini-chip'><span class='dot' style='background:"+color+"'></span>"+label+" <b>"+value+"</b></span>";
    $("#miniAnalytics").innerHTML =
      chip("Total", total, "#3B82F6") +
      chip("New", c("New"), "#F59E0B") +
      chip("Under review", c("Under Review"), "#8B5CF6") +
      chip("Approved", c("Approved")+c("Enrolled"), "#10B981") +
      chip("Denied", c("Denied"), "#EF4444");
  }

  function renderTable(){
    const list=filtered();
    const totalPages=Math.max(1,Math.ceil(list.length/PAGE_SIZE));
    if(page>totalPages) page=totalPages; if(page<1) page=1;
    const start=(page-1)*PAGE_SIZE; const pageRows=list.slice(start,start+PAGE_SIZE);
    $("#rows").innerHTML = pageRows.length ? pageRows.map(r=>
      "<tr data-id='"+esc(r.id)+"'>"+
        "<td class='cell-applicant'><div class='app-name'>"+esc(r.first)+" "+esc(r.last)+"</div><div class='app-id'>"+esc(r.id)+"</div></td>"+
        "<td>"+esc(r.program)+"</td><td>"+esc(r.type)+"</td><td>"+esc(r.mobile)+"</td><td>"+esc(r.date)+"</td>"+
        "<td>"+pill(r.status)+"</td>"+
        "<td class='col-action'><button class='kebab' data-id='"+esc(r.id)+"' title='Actions'>\u22EE</button></td>"+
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
      "<div class='row'><span class='k'>Notes</span></div>"+
      "<textarea id='notes' rows='3'>"+esc(r.notes||"")+"</textarea>"+
      "<div class='actions'>"+
        "<button class='btn primary' data-act='set' data-status='Approved'>Approve</button>"+
        "<button class='btn' data-act='set' data-status='Under Review'>Put on hold</button>"+
        "<button class='btn' data-act='set' data-status='Enrolled'>Enroll</button>"+
        "<button class='btn' data-act='set' data-status='Denied'>Deny</button>"+
        "<button class='btn' data-act='set' data-status='Archived'>Archive</button>"+
        "<button class='btn' data-act='close'>Close</button>"+
      "</div>";
    $("#detailPanel").classList.add("show");
  }
  function closeDetail(){ $("#detailPanel").classList.remove("show"); current=null; }
  function persist(id,status,notes){
    const r=rows.find(x=>x.id===id); if(!r) return;
    r.status=status; r.notes=notes||"";
    renderActive(); openDetail(r);
    if(cfg.API_URL && token){
      fetch(cfg.API_URL,{method:"POST",body:JSON.stringify({action:"update",id:id,status:status,notes:notes,token:token})}).catch(()=>{});
      toast("Saved to Sheet.");
    } else toast("Status updated (demo).");
  }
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
  function enterApp(data){ rows=data||DEMO.slice(); fillPrograms(); renderActive(); $("#app").hidden=false; $("#login").hidden=true; }

  function bind(){
    document.querySelectorAll(".nav-item").forEach(n=>n.addEventListener("click",()=>setView(n.dataset.view)));
    $("#search").addEventListener("input",()=>{ page=1; renderTable(); });
    $("#filterStatus").addEventListener("change",()=>{ page=1; renderTable(); });
    $("#filterProgram").addEventListener("change",()=>{ page=1; renderTable(); });
    $("#rows").addEventListener("click",e=>{ const tr=e.target.closest("tr[data-id]"); if(tr){ const r=rows.find(x=>x.id===tr.dataset.id); if(r) openDetail(r);} });
    $("#detail").addEventListener("click",e=>{ const b=e.target.closest("button[data-act]"); if(!b) return;
      if(b.dataset.act==="close") closeDetail();
      else if(b.dataset.act==="set") persist(current.id,b.dataset.status,($("#notes")?$("#notes").value:"")); });
    $("#detailPanel").addEventListener("click",e=>{ if(e.target.id==="detailPanel") closeDetail(); });
    $("#exportBtn").addEventListener("click",()=>exportCSV());
    $("#settingsSave").addEventListener("click",()=>{
      PAGE_SIZE = parseInt($("#setPageSize").value,10)||8;
      localStorage.setItem("crm_pageSize", String(PAGE_SIZE));
      localStorage.setItem("crm_defaultStatus", $("#setDefaultStatus").value);
      if(currentView==="dashboard") page=1;
      toast("Settings saved.");
    });
    $("#settingsReset").addEventListener("click",()=>{
      localStorage.removeItem("crm_pageSize"); localStorage.removeItem("crm_defaultStatus");
      PAGE_SIZE=8;
      enterApp(DEMO.slice()); setView("dashboard");
      toast("Reset to demo data.");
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
    if($("#settingsResetBar")) $("#settingsResetBar").addEventListener("click",()=>{
      localStorage.removeItem("crm_pageSize"); localStorage.removeItem("crm_defaultStatus");
      PAGE_SIZE=8;
      enterApp(DEMO.slice()); setView("dashboard");
      toast("Reset to demo data.");
    });
    if($("#demoBtnLogin")) $("#demoBtnLogin").addEventListener("click",()=>{ enterApp(DEMO.slice()); setView("dashboard"); toast("Draft dashboard loaded (sample data)."); });
    $("#refreshBtn").addEventListener("click",loadData);
  }
  function loadData(){
    if(cfg.USE_DEMO || !cfg.API_URL || !token){ enterApp(DEMO.slice()); setView("dashboard"); return; }
    fetch(cfg.API_URL+"?action=list&token="+encodeURIComponent(token),{method:"get"})
      .then(r=>r.json())
      .then(j=>{ enterApp(j&&j.rows?j.rows:DEMO.slice()); setView("dashboard"); })
      .catch(()=>{ enterApp(DEMO.slice()); setView("dashboard"); toast("Could not reach the API \u2014 showing demo data."); });
  }
  function renderGoogleButton(){
    const tryRender=n=>{ if(window.google&&google.accounts&&google.accounts.id){
        google.accounts.id.initialize({client_id:cfg.CLIENT_ID,callback:handleCred});
        google.accounts.id.renderButton(document.querySelector("#googleBtn"),{theme:"outline",size:"large",text:"signin_with",shape:"pill",locale:"en"});
      } else if(n<20){ setTimeout(()=>tryRender(n+1),200); } };
    tryRender(0);
  }
  function handleCred(resp){ token=resp.credential; if(cfg.USE_DEMO||!cfg.API_URL){ enterApp(DEMO.slice()); setView("dashboard"); return; } loadData(); }
  function showLogin(){ $("#app").hidden=true; $("#login").hidden=false; renderGoogleButton(); }

  document.addEventListener("DOMContentLoaded",()=>{
    bind();
    const ps=localStorage.getItem("crm_pageSize"); if(ps) PAGE_SIZE=parseInt(ps,10)||8;
    const ds=localStorage.getItem("crm_defaultStatus"); if(ds) $("#filterStatus").value=ds;
    if(cfg.USE_DEMO || !cfg.API_URL || !cfg.CLIENT_ID){ showLogin(); const _w=$("#who"); if(_w) _w.textContent="Preview \u2014 demo data"; }
    else { showLogin(); if($("#demoBtnLogin")) $("#demoBtnLogin").style.display="none"; }
  });
})();

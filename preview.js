'use strict';
const byId=(id)=>document.getElementById(id);
const mast=document.querySelector('.mast');
const views=[...document.querySelectorAll('main > .view')];
const links=[...mast.querySelectorAll('nav a')];
let frame=0;
function trackSection(){
  if(frame)return;
  frame=requestAnimationFrame(()=>{
    frame=0;
    const marker=mast.getBoundingClientRect().bottom+Math.min(130,innerHeight*.18);
    let active=views[0];
    for(const view of views)if(view.getBoundingClientRect().top<=marker)active=view;
    if(scrollY>10&&scrollY+innerHeight>=document.documentElement.scrollHeight-4)active=views.at(-1);
    document.body.dataset.page=active.id;
    for(const link of links){
      if(link.hash==='#'+active.id)link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
  });
}
function measureNav(){
  document.documentElement.style.setProperty('--nav-height',Math.round(mast.getBoundingClientRect().height)+'px');
  trackSection();
}
measureNav();
if('ResizeObserver' in window)new ResizeObserver(measureNav).observe(mast);
addEventListener('scroll',trackSection,{passive:true});
addEventListener('hashchange',trackSection);
addEventListener('resize',measureNav);

const AB_FIELD='input:not([type]),input[type="text"],input[type="search"],textarea';
function visibleTextInputs(root,selector) {
 return Array.from(root.querySelectorAll(selector||AB_FIELD)).filter(el=>
  (el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement)&&!el.disabled&&!el.readOnly&&el.getClientRects().length&&
  !/captcha|password|login|filter|search/i.test((el.name||"")+" "+(el.id||"")+" "+el.className));
}
// One row = one student. Any number of boxes (2 or more), any number of students.
function findRows(settings){
 const s=settings||{};
 if(s.customRow) return Array.from(document.querySelectorAll(s.customRow)).filter(r=>visibleTextInputs(r,s.customFields).length);
 const tables=new Map();
 document.querySelectorAll("tr").forEach(tr=>{
  if(tr.closest("thead,tfoot")||tr.querySelector("table")||visibleTextInputs(tr).length<2) return;
  const t=tr.closest("table");
  if(!tables.has(t)) tables.set(t,[]);
  tables.get(t).push(tr);
 });
 if(tables.size) return Array.from(tables.values()).sort((a,b)=>b.length-a.length)[0];
 // Pages without a table: the largest set of similar sibling blocks that hold boxes
 let best=[];
 document.querySelectorAll("body, body *").forEach(parent=>{
  const kinds=new Map();
  Array.from(parent.children).forEach(ch=>{
   if(visibleTextInputs(ch).length<2) return;
   const k=ch.tagName+"."+ch.className;
   if(!kinds.has(k)) kinds.set(k,[]);
   kinds.get(k).push(ch);
  });
  kinds.forEach(list=>{ if(list.length>1&&list.length>best.length) best=list; });
 });
 return best;
}
// Split `total` boxes between A-D in the given ratio (exact counts when the ratio adds up to total)
function abSplit(weights,total){
 const sum=weights.reduce((a,b)=>a+b,0);
 const exact=weights.map(w=>w*total/sum);
 const out=exact.map(Math.floor);
 let left=total-out.reduce((a,b)=>a+b,0);
 exact.map((v,i)=>[v-out[i],i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).forEach(([,i])=>{ if(left>0){out[i]++;left--;} });
 return out;
}
function abWeights(cfg,index){
 if(cfg.mode!=="custom"){
  // Original rule: out of 11, roll 1-10 get 2 B, 11-20 get 3 B, and so on
  const b=Math.min(11,Math.floor(index/10)+2);
  return [11-b,b,0,0];
 }
 let g=Math.floor(index/cfg.size);
 g=cfg.after==="last"?Math.min(g,cfg.groups.length-1):g%cfg.groups.length;
 return cfg.groups[g];
}
function setValue(el,value){
 const proto=el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
 const setter=Object.getOwnPropertyDescriptor(proto,"value")?.set;
 if(setter) setter.call(el,value); else el.value=value;
 el.dispatchEvent(new Event("input",{bubbles:true}));
 el.dispatchEvent(new Event("change",{bubbles:true}));
}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
// ---- Manual mode: tap a box inside a student's row, then pick A / B / C / D from a dropdown ----
window.__abManual = window.__abManual || {enabled:false,settings:{},menu:null,target:null,touched:[]};
function abManualCandidate(el){
 if(!(el instanceof HTMLElement)||!el.matches(AB_FIELD)) return false;
 try{
  return findRows(window.__abManual.settings).some(r=>r.contains(el)&&visibleTextInputs(r,window.__abManual.settings.customFields).includes(el));
 }catch(e){ return false; }
}
function abManualClose(){
 const st=window.__abManual;
 if(st.menu&&st.menu.parentNode) st.menu.parentNode.removeChild(st.menu);
 if(st.target){ try{ st.target.style.outline=""; }catch(e){} }
 st.menu=null; st.target=null;
}
function abManualChoose(letter){
 const st=window.__abManual;
 const el=st.target;
 if(!el) return;
 setValue(el,letter);
 abManualClose();
 try{ el.style.outline="2px solid #16a34a"; setTimeout(()=>{ try{ el.style.outline=""; }catch(e){} },700); }catch(e){}
}
function abManualOpen(el){
 abManualClose();
 const st=window.__abManual;
 st.target=el;
 try{ el.style.outline="2px solid #1769aa"; }catch(e){}
 const m=document.createElement("div");
 m.setAttribute("style","position:fixed;z-index:2147483647;background:#fff;border:1px solid #1769aa;border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.35);padding:4px;display:flex;flex-direction:column;gap:4px;min-width:96px;");
 ["A","B","C","D"].forEach(L=>{
  const b=document.createElement("button");
  b.type="button";
  b.textContent=L;
  const on=(el.value||"").trim().toUpperCase()===L;
  b.setAttribute("style","height:42px;font:700 20px Arial,sans-serif;border:0;border-radius:7px;cursor:pointer;color:"+(on?"#fff":"#1769aa")+";background:"+(on?"#1769aa":"#eaf2fb")+";");
  b.addEventListener("click",ev=>{ev.preventDefault();ev.stopPropagation();abManualChoose(L);});
  m.appendChild(b);
 });
 document.body.appendChild(m);
 const r=el.getBoundingClientRect();
 const mw=m.offsetWidth,mh=m.offsetHeight;
 const left=Math.min(Math.max(4,r.left+r.width/2-mw/2),Math.max(4,window.innerWidth-mw-4));
 let top=r.bottom+4;
 if(top+mh>window.innerHeight-4) top=Math.max(4,r.top-mh-4);
 m.style.left=left+"px";
 m.style.top=top+"px";
 st.menu=m;
}
function abManualOnPointerDown(e){
 const st=window.__abManual;
 if(!st.enabled) return;
 const t=e.target;
 if(st.menu&&st.menu.contains(t)) return;
 if(abManualCandidate(t)){
  // Stop the phone keyboard from opening; the dropdown is used instead
  if(!st.touched.some(x=>x.el===t)) st.touched.push({el:t,prev:t.getAttribute("inputmode")});
  t.setAttribute("inputmode","none");
 }
}
function abManualOnClick(e){
 const st=window.__abManual;
 if(!st.enabled) return;
 const t=e.target;
 if(st.menu&&st.menu.contains(t)) return;
 if(abManualCandidate(t)){
  e.preventDefault();
  e.stopPropagation();
  try{ t.blur(); }catch(err){}
  abManualOpen(t);
 }else{
  abManualClose();
 }
}
function abManualOn(settings){
 const st=window.__abManual;
 st.settings=settings||{};
 const found=findRows(st.settings).length>0;
 if(!st.enabled){
  document.addEventListener("pointerdown",abManualOnPointerDown,true);
  document.addEventListener("click",abManualOnClick,true);
  window.addEventListener("scroll",abManualClose,true);
  st.enabled=true;
 }
 return found;
}
function abManualOff(){
 const st=window.__abManual;
 document.removeEventListener("pointerdown",abManualOnPointerDown,true);
 document.removeEventListener("click",abManualOnClick,true);
 window.removeEventListener("scroll",abManualClose,true);
 abManualClose();
 st.touched.forEach(x=>{
  try{ if(x.prev===null) x.el.removeAttribute("inputmode"); else x.el.setAttribute("inputmode",x.prev); }catch(e){}
 });
 st.touched=[];
 st.enabled=false;
}
// Keep manual mode on after the portal page reloads (only becomes active on pages that contain BCO student rows)
try{
 chrome.storage.local.get({manualMode:false,customRow:"",customFields:""},saved=>{
  if(saved&&saved.manualMode) abManualOn(saved);
 });
}catch(e){}
function abSummary(rows,settings){
 const n=rows.map(r=>visibleTextInputs(r,settings&&settings.customFields).length);
 const lo=Math.min(...n),hi=Math.max(...n);
 return `${rows.length} students, ${lo===hi?lo:lo+" to "+hi} boxes each.`;
}
chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{
 try{
  if(msg.type==="AB_AUTO_DETECT"){
   const rows=findRows(msg.settings);
   sendResponse({message:rows.length?abSummary(rows,msg.settings):"No student rows with text boxes found. Open the BCO marks page and wait for the table to load."});
   return true;
  }
  if(msg.type==="AB_MANUAL_ON"){
   const found=abManualOn(msg.settings);
   chrome.storage.local.set({manualMode:true});
   sendResponse({enabled:true,message:found
    ?"Manual mode ON. Tap any box in a student's row and choose A, B, C or D from the dropdown. Nothing is submitted."
    :"Manual mode ON, but no BCO student rows were found on this page yet. Open the BCO marks page; it starts working on the student rows automatically."});
   return true;
  }
  if(msg.type==="AB_MANUAL_OFF"){
   abManualOff();
   chrome.storage.local.set({manualMode:false});
   sendResponse({enabled:false,message:"Manual mode OFF. The boxes work normally again."});
   return true;
  }
  if(msg.type==="AB_MANUAL_STATUS"){
   sendResponse({enabled:!!window.__abManual.enabled});
   return true;
  }
  if(msg.type==="AB_FILL"){
   const settings=msg.settings||{},cfg=settings.cfg||{mode:"old"};
   const rows=findRows(settings);
   if(!rows.length){sendResponse({message:"No student rows found. Open the BCO marks page and wait for the table to load."});return true;}
   rows.forEach((row,index)=>{
    const fields=visibleTextInputs(row,settings.customFields);
    const counts=abSplit(abWeights(cfg,index),fields.length);
    const vals=shuffle(counts.flatMap((n,i)=>Array(n).fill("ABCD"[i])));
    fields.forEach((f,i)=>setValue(f,vals[i]));
   });
   sendResponse({message:"Filled. "+abSummary(rows,settings)+" Nothing was submitted, so please check before you submit."});
   return true;
  }
 }catch(e){sendResponse({message:"Error: "+e.message});return true;}
});

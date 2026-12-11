const $=id=>document.getElementById(id);
$("manualToggle").onclick=()=>{$("manual").hidden=!$("manual").hidden};
let cfg={mode:"old",size:5,after:"repeat",groups:[[9,2,0,0]]};
const num=v=>Math.max(0,Math.floor(Number(v))||0);
function store(){ chrome.storage.local.set({bcoCfg:JSON.stringify(cfg)}); }
function paint(){
 $("mode").value=cfg.mode; $("size").value=cfg.size; $("after").value=cfg.after;
 $("custom").hidden=cfg.mode!=="custom"; $("oldHelp").hidden=cfg.mode==="custom";
 $("groups").innerHTML="";
 cfg.groups.forEach((g,i)=>{
  const box=document.createElement("div"); box.className="g group-box";
  const title=document.createElement("b");
  const head=()=>title.textContent=`Group ${i+1}: students ${i*cfg.size+1}–${(i+1)*cfg.size}`;
  head(); box.appendChild(title);
  const q=document.createElement("div"); q.className="q";
  [..."ABCD"].forEach((L,j)=>{
   const l=document.createElement("label"); l.textContent=L;
   const x=document.createElement("input"); x.type="number"; x.min="0"; x.inputMode="numeric"; x.value=g[j];
   x.oninput=()=>{g[j]=num(x.value);store();};
   l.appendChild(x); q.appendChild(l);
  });
  box.appendChild(q);
  if(cfg.groups.length>1){
   const del=document.createElement("a"); del.textContent="Remove group";
   del.onclick=()=>{cfg.groups.splice(i,1);store();paint();};
   box.appendChild(del);
  }
  $("groups").appendChild(box);
 });
}
$("mode").onchange=()=>{cfg.mode=$("mode").value;store();paint();};
$("after").onchange=()=>{cfg.after=$("after").value;store();};
$("size").onchange=()=>{cfg.size=num($("size").value)||5;store();paint();};
$("addGroup").onclick=()=>{cfg.groups.push([...cfg.groups[cfg.groups.length-1]]);store();paint();};
async function getSettings(){
 return {cfg,customRow:$("row").value.trim(),customFields:$("fields").value.trim()};
}
(async()=>{
 const s=await chrome.storage.local.get({customRow:"",customFields:"",bcoCfg:""});
 $("row").value=s.customRow; $("fields").value=s.customFields;
 try{ if(s.bcoCfg) cfg=JSON.parse(s.bcoCfg); }catch(e){}
 paint();
})();
$("save").onclick=async()=>{await chrome.storage.local.set({customRow:$("row").value.trim(),customFields:$("fields").value.trim()});$("status").textContent="Selectors saved. Leave both empty for auto detect.";};
async function send(type){
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 if(!tab?.id){$("status").textContent="No active tab.";return;}
 try{
  const result=await chrome.tabs.sendMessage(tab.id,{type,settings:await getSettings()});
  $("status").textContent=result?.message||"Done.";
 }catch(e){$("status").textContent="Cannot read this page. Refresh the website and try again. Some browser-internal pages cannot be accessed.";}
}
$("detect").onclick=()=>send("AB_AUTO_DETECT");
$("fill").onclick=()=>{
 if(cfg.mode==="custom"&&cfg.groups.some(g=>!g.some(n=>n>0))){$("status").textContent="Every group needs at least one number above 0.";return;}
 send("AB_FILL");
};

async function sendRaw(type){
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 if(!tab?.id) return null;
 try{ return await chrome.tabs.sendMessage(tab.id,{type,settings:await getSettings()}); }catch(e){ return null; }
}
function paintManual(on){
 const b=$("manualMode");
 b.dataset.on=on?"1":"0";
 b.textContent=on?"Manual A/B/C/D Mode: ON (tap to turn off)":"Manual A/B/C/D Mode: OFF (tap to turn on)";
 b.style.background=on?"#15803d":"#1769aa";
}
$("manualMode").onclick=async()=>{
 const turnOn=$("manualMode").dataset.on!=="1";
 const r=await sendRaw(turnOn?"AB_MANUAL_ON":"AB_MANUAL_OFF");
 if(!r){ $("status").textContent="Cannot read this page. Refresh the website and try again."; return; }
 paintManual(!!r.enabled);
 $("status").textContent=r.message||"Done.";
};
(async()=>{ const r=await sendRaw("AB_MANUAL_STATUS"); paintManual(!!(r&&r.enabled)); })();

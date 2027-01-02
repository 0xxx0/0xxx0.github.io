import {
  parseConversation,deriveSignals,createHumanMark,createMachineMark,confirmMachine,dismissMachine,mergeSignals,
  coverageSummary,buildAgentPacket,makeReturn,stateFromReturn,demoConversation,SIGNAL_STATES
} from './core.js';
import {hashText} from '../../lib/id.js';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const SESSION='human.port.comms-spine.session.v01';
const PINNED='human.port.comms-spine.pinned.v01';
const PORT_SESSION='human.port.object.session.v01';
const DAYLINE_RETURN='atlas.dayline.source-return.v01';
const enc=new TextEncoder();

let state={
  source:'',sourceId:'',title:'COMMS SPINE',doc:null,humanMarks:[],machineMarks:[],states:{},
  draft:'',coverageLinks:[],targets:[],currentMessage:0,selectedClause:null,filter:'ALL'
};

const toast=text=>{const el=$('#toast');el.textContent=text;el.classList.remove('on');void el.offsetWidth;el.classList.add('on')};
const nextState=s=>SIGNAL_STATES[(SIGNAL_STATES.indexOf(s)+1)%SIGNAL_STATES.length];
const fmtAddr=(a,b)=>'char '+a+'–'+b;

async function sourceHash(text){
  return hashText(String(text));
}
function derived(){return state.doc?deriveSignals(state.doc):[]}
function signals(){
  return mergeSignals(derived(),state.machineMarks,state.humanMarks).map(x=>({...x,state:state.states[x.id]||x.state||'OPEN'}));
}
function persist(){
  const snap={
    picks:state.picks,source:state.source,sourceId:state.sourceId,title:state.title,humanMarks:state.humanMarks,machineMarks:state.machineMarks,
    states:state.states,draft:state.draft,coverageLinks:state.coverageLinks,targets:state.targets,
    currentMessage:state.currentMessage,selectedClause:state.selectedClause,filter:state.filter
  };
  try{sessionStorage.setItem(SESSION,JSON.stringify(snap))}catch(_){}
}
function restore(raw){
  try{
    const x=typeof raw==='string'?JSON.parse(raw):raw;
    if(!x?.source)return false;
    state={...state,picks:null,...x,doc:parseConversation(x.source)};
    state.currentMessage=Math.max(0,Math.min(state.currentMessage,state.doc.messages.length-1));
    return true;
  }catch(_){return false}
}
function portText(){
  try{
    const s=JSON.parse(sessionStorage.getItem(PORT_SESSION)||'null'),obj=s?.obj;
    if(!obj||!['TEXT','JSON'].includes(obj.media_class))return null;
    if(typeof obj.text_payload!=='string'||!obj.text_payload.trim())return null;
    return {text:obj.text_payload,title:obj.label||'HUMAN PORT'};
  }catch(_){return null}
}
function updatePortButtons(){
  const p=portText(),pin=localStorage.getItem(PINNED);
  $('#portBtn').hidden=!p;$('#usePortObject').disabled=!p;$('#usePinned').disabled=!pin;
}
async function loadSource(text,title='COMMS SPINE'){
  const source=String(text||'').trim();
  if(!source){toast('PASTE A THREAD FIRST');return}
  state={
    source,sourceId:await sourceHash(source),title:String(title||'COMMS SPINE').trim()||'COMMS SPINE',
    doc:parseConversation(source),humanMarks:[],machineMarks:[],states:{},draft:'',coverageLinks:[],targets:[],
    currentMessage:0,selectedClause:null,filter:'ALL'
  };
  state.selectedClause=state.doc.messages[0]?.clauses?.[0]?.id||null;
  persist();hideIntake();render();if(new URLSearchParams(location.search).get("focus")==="1")focusLine();
}
function showIntake(){
  $('#titleInput').value=state.source?state.title:'';
  $('#sourceInput').value=state.source||'';
  $('#intake').hidden=false;updatePortButtons();setTimeout(()=>$('#sourceInput').focus(),20);
}
function hideIntake(){if(state.source)$('#intake').hidden=true}
function currentMessage(){return state.doc?.messages?.[state.currentMessage]||null}
function currentClause(){
  const m=currentMessage();if(!m)return null;
  return m.clauses.find(c=>c.id===state.selectedClause)||m.clauses[0]||null;
}
function jumpMessage(index,clauseId=null){
  if(!state.doc?.messages?.length)return;
  state.currentMessage=Math.max(0,Math.min(state.doc.messages.length-1,index));
  const m=currentMessage();
  state.selectedClause=clauseId&&m.clauses.some(c=>c.id===clauseId)?clauseId:m.clauses[0]?.id||null;
  persist();renderSource();renderSpine();renderSignals();
}
function jumpSignal(sig){
  const mi=state.doc.messages.findIndex(m=>m.id===sig.messageId);
  if(mi>=0)jumpMessage(mi,sig.clauseId);
}
function renderSpine(){
  const rail=$('#turnRail'),srail=$('#signalRail');
  rail.replaceChildren();srail.replaceChildren();
  if(!state.doc){$('#spineMeta').textContent='NO SOURCE · address survives projection';return}
  const ss=signals(),total=Math.max(1,state.doc.source.length);
  $('#spineMeta').textContent=state.title+' · '+state.doc.messages.length+' turns · '+total+' chars · '+state.sourceId.slice(0,23)+'…';
  state.doc.messages.forEach((m,i)=>{
    const cell=document.createElement('button');cell.className='turnCell '+(m.speaker==='USER'?'user':'assistant')+(i===state.currentMessage?' on':'');
    cell.style.flexGrow=String(Math.max(1,m.end-m.start));cell.style.flexBasis='0';cell.title=m.speaker+' · '+fmtAddr(m.start,m.end);
    cell.innerHTML='<span>'+escapeHtml(m.speaker)+' · '+(i+1)+'</span>';cell.onclick=()=>jumpMessage(i);rail.append(cell);
    const sc=document.createElement('div');sc.className='signalCell';sc.style.flexGrow=String(Math.max(1,m.end-m.start));sc.style.flexBasis='0';
    for(const sig of ss.filter(x=>x.messageId===m.id)){
      const tick=document.createElement('i'),span=Math.max(1,m.end-m.start);
      tick.dataset.kind=sig.kind;tick.dataset.origin=sig.origin;tick.style.left=(((sig.start-m.start)/span)*100).toFixed(2)+'%';
      tick.title=sig.kind+' · '+sig.origin;sc.append(tick);
    }
    srail.append(sc);
  });
}
function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))}
function renderSource(){
  const m=currentMessage(),wrap=$('#clauses');wrap.replaceChildren();
  if(!m){
    $('#speaker').textContent='NO SOURCE';$('#msgNum').textContent='—';$('#msgRange').textContent='—';$('#sourceAddr').textContent='—';return;
  }
  $('#speaker').textContent=m.speaker;$('#msgNum').textContent='TURN '+(state.currentMessage+1)+' / '+state.doc.messages.length;
  $('#msgRange').textContent=fmtAddr(m.start,m.end);$('#sourceAddr').textContent=state.sourceId.slice(0,18)+'… / '+m.id;
  m.clauses.forEach((c,i)=>{
    const b=document.createElement('button');b.className='clause'+(c.id===state.selectedClause?' on':'');
    b.dataset.index=String(i+1).padStart(2,'0');b.textContent=c.text;b.title=fmtAddr(c.start,c.end);
    b.onclick=()=>{state.selectedClause=c.id;persist();renderSource();renderSignals();};
    wrap.append(b);
  });
  const c=currentClause();$('#markHint').textContent=c?c.id+' · '+fmtAddr(c.start,c.end)+' · HUMAN MARK':'SELECT A CLAUSE → AUTHOR A MARK';
  $('#prevMsg').disabled=state.currentMessage<=0;$('#nextMsg').disabled=state.currentMessage>=state.doc.messages.length-1;
}
function addMark(kind){
  const m=currentMessage(),c=currentClause();if(!m||!c)return;
  const mark=createHumanMark({kind,messageId:m.id,clauseId:c.id,speaker:m.speaker,start:c.start,end:c.end,text:c.text});
  if(!state.humanMarks.some(x=>x.id===mark.id))state.humanMarks.push(mark);
  state.states[mark.id]=state.states[mark.id]||'OPEN';persist();render();toast('HUMAN '+kind+' MARKED');
}
function setState(id,next){
  state.states[id]=next;persist();renderSignals();renderCompose();renderSpine();
}
function toggleTarget(id){
  const set=new Set(state.targets);set.has(id)?set.delete(id):set.add(id);state.targets=[...set];persist();renderSignals();
}
function removeHuman(id){
  state.humanMarks=state.humanMarks.filter(x=>x.id!==id);delete state.states[id];
  state.targets=state.targets.filter(x=>x!==id);state.coverageLinks=state.coverageLinks.filter(x=>x!==id);
  persist();render();
}
/* Machine ingress — the machine-spotted class. One bounded call the machine side uses to hand over
   a claim about an exact source range; it must resolve to the source text or it is refused. The
   item stays MACHINE until the operator acts. */
function spotMachine(spec){
  if(!state.doc||!state.source)return null;
  let item;try{item=createMachineMark(spec||{})}catch(error){toast('MACHINE SPOT REJECTED · '+String(error?.message||error).slice(0,80));return null}
  if(state.doc.source.slice(item.start,item.end)!==item.text){toast('MACHINE SPOT REJECTED · ADDRESS DOES NOT RESOLVE');return null}
  if([...state.humanMarks,...state.machineMarks].some(x=>x.id===item.id))return null;
  state.machineMarks.push(item);state.states[item.id]=state.states[item.id]||'OPEN';
  persist();render();toast('MACHINE SPOT · '+item.kind+' · CONFIRM OR DISMISS');
  return item;
}
/* The only two exits from MACHINE. CONFIRM promotes to HUMAN with confidence 1 (the operator now
   owns it); DISMISS sets state DROPPED and deletes nothing. Both refuse any other origin. */
function resolveMachine(id,action){
  const item=state.machineMarks.find(x=>x.id===id);if(!item)return;
  if(action==='CONFIRM'){
    const owned=confirmMachine(item);
    state.machineMarks=state.machineMarks.filter(x=>x.id!==id);
    if(!state.humanMarks.some(x=>x.id===owned.id))state.humanMarks.push(owned);
    state.states[owned.id]=state.states[owned.id]||'OPEN';
    persist();render();toast('MACHINE → HUMAN · CONFIRMED');
  }else if(action==='DISMISS'){
    state.states[id]=dismissMachine(item).state;
    persist();render();toast('MACHINE SPOT DISMISSED · NOTHING DELETED');
  }
}
const standardActions=sig=>'<button data-jump>LOCATE</button><button data-target>'+(state.targets.includes(sig.id)?'TARGET ✓':'TARGET')+'</button>'+(sig.origin==='HUMAN'?'<button data-remove>REMOVE MARK</button>':'');
const machineActions=sig=>'<button data-jump>LOCATE</button><button data-confirm>CONFIRM → HUMAN</button><button data-dismiss>DISMISS → DROPPED</button>';
function renderSignals(){
  const all=signals(),visible=all.filter(s=>state.filter==='ALL'||s.kind===state.filter),list=$('#signalList');list.replaceChildren();
  $('#signalMeta').textContent=all.length+' SIGNALS · '+all.filter(x=>x.state==='OPEN').length+' OPEN';
  $$('.filters button').forEach(b=>b.classList.toggle('on',b.dataset.filter===state.filter));
  if(!visible.length){list.innerHTML='<div class="signalCard"><div class="signalText">No signals in this projection. Derived labels are intentionally conservative; author a mark from the source fovea when something matters.</div></div>';return}
  for(const sig of visible){
    const card=document.createElement('article'),focused=sig.clauseId===state.selectedClause&&sig.messageId===currentMessage()?.id,machine=sig.origin==='MACHINE';
    card.className='signalCard '+sig.origin.toLowerCase()+(focused?' focus':'');
    /* MACHINE = the third provenance class: machine-spotted, never authored. It exposes exactly two
       resolving actions (CONFIRM → HUMAN confidence 1 · DISMISS → DROPPED, nothing deleted) beside
       the shared LOCATE reading path. No TARGET, no state cycling, no REMOVE — and neither resolving
       action exists on HUMAN or DERIVED items. */
    const chip=machine?'<span class="state '+sig.state+'" data-stateview>'+sig.state+'</span>':'<button class="state '+sig.state+'" data-state>'+sig.state+'</button>';
    const actions=machine?machineActions(sig):standardActions(sig);
    card.innerHTML='<div class="signalTop"><span class="kind '+sig.kind+'">'+sig.kind+'</span><span class="origin">'+sig.origin+(sig.origin==='DERIVED'?' · '+Math.round(sig.confidence*100)+'%':'')+'</span>'+chip+'</div><div class="signalText"></div><div class="signalAddr"></div><div class="signalActions">'+actions+'</div>';
    card.querySelector('.signalText').textContent=sig.text;card.querySelector('.signalAddr').textContent=sig.messageId+' · '+fmtAddr(sig.start,sig.end)+' · '+sig.id;
    card.querySelector('[data-state]')?.addEventListener('click',()=>setState(sig.id,nextState(sig.state)));
    card.querySelector('[data-jump]').onclick=()=>jumpSignal(sig);
    card.querySelector('[data-confirm]')?.addEventListener('click',()=>resolveMachine(sig.id,'CONFIRM'));
    card.querySelector('[data-dismiss]')?.addEventListener('click',()=>resolveMachine(sig.id,'DISMISS'));
    const target=card.querySelector('[data-target]');
    if(target){target.classList.toggle('selected',state.targets.includes(sig.id));target.onclick=()=>toggleTarget(sig.id)}
    card.querySelector('[data-remove]')?.addEventListener('click',()=>removeHuman(sig.id));
    list.append(card);
  }
}
function applyTargetState(next){
  if(!state.targets.length){toast('TARGET SIGNALS FIRST');return}
  for(const id of state.targets)state.states[id]=next;
  if(next==='COVERED')state.coverageLinks=[...new Set([...state.coverageLinks,...state.targets])];
  if(next==='OPEN')state.coverageLinks=state.coverageLinks.filter(id=>!state.targets.includes(id));
  persist();render();toast(state.targets.length+' → '+next);
}
function renderCompose(){
  const ss=signals(),c=coverageSummary(ss);
  if(document.activeElement!==$('#draft'))$('#draft').value=state.draft;
  $('#coverage').innerHTML=['OPEN','COVERED','DEFERRED','DROPPED'].map(k=>'<div><span>'+k+'</span><b>'+(c[k]||0)+'</b></div>').join('');
  const packet=buildAgentPacket({doc:state.doc,signals:ss,draft:state.draft,title:state.title});
  $('#packetPreview').textContent=JSON.stringify(packet,null,2);
}
function readDaylineReturnOffer(){
  try{
    const bundle=JSON.parse(sessionStorage.getItem(DAYLINE_RETURN)||'null');
    if(!bundle||bundle.schema!=='atlas-dayline-source-return-bundle/v0.1'||!Array.isArray(bundle.offers))return null;
    const age=Date.now()-Date.parse(bundle.created_at||0);if(!Number.isFinite(age)||age<0||age>43200000){sessionStorage.removeItem(DAYLINE_RETURN);return null}
    return bundle.offers.find(o=>o?.schema==='atlas-dayline-source-return/v0.1'&&o?.authority==='OFFER_ONLY'&&o?.source?.route==='/port/comms/'&&o.source.object_id===state.sourceId)||null
  }catch(_){return null}
}
function consumeDaylineReturnOffer(id){
  try{
    const bundle=JSON.parse(sessionStorage.getItem(DAYLINE_RETURN)||'null');if(!bundle?.offers)return;
    bundle.offers=bundle.offers.filter(o=>o.id!==id);
    if(bundle.offers.length)sessionStorage.setItem(DAYLINE_RETURN,JSON.stringify(bundle));else sessionStorage.removeItem(DAYLINE_RETURN)
  }catch(_){}
}
function offerSignal(o){
  const a=o?.source?.address||{};
  return signals().find(x=>x.id===o?.source?.signal_id&&x.messageId===a.message_id&&x.start===a.start&&x.end===a.end)||null
}
function renderDaylineReturnOffer(){
  const host=$('#daylineReturnOffer');if(!host)return;const o=state.doc?readDaylineReturnOffer():null;
  if(!o){host.hidden=true;return}
  const sig=offerSignal(o),task=o.task||{},w=o.witness||{},fresh=!!sig&&sig.state==='OPEN';
  host.hidden=false;$('#daylineReturnMeta').textContent=(sig?(sig.kind+' · '+sig.origin+' · '+fmtAddr(sig.start,sig.end)+' · SOURCE '+sig.state):'EXACT SOURCE SIGNAL UNRESOLVED')+' · DAYLINE '+(task.status||'open')+' · '+(w.return_class||'RETURN')+' · '+(w.after_checksum||'no checksum')+(fresh?'':' · OFFER STALE / READ ONLY');
  const locate=$('#daylineLocate'),cover=$('#daylineCover'),defer=$('#daylineDefer'),keep=$('#daylineKeep'),dismiss=$('#daylineDismiss');
  locate.disabled=!sig;cover.disabled=!fresh;defer.disabled=!fresh;keep.disabled=!fresh;
  locate.onclick=()=>sig&&jumpSignal(sig);
  const accept=next=>{if(!fresh)return;state.states[sig.id]=next;if(next==='COVERED')state.coverageLinks=[...new Set([...state.coverageLinks,sig.id])];if(next==='OPEN')state.coverageLinks=state.coverageLinks.filter(id=>id!==sig.id);persist();consumeDaylineReturnOffer(o.id);render();toast('DAYLINE OFFER → '+next)};
  cover.onclick=()=>accept('COVERED');defer.onclick=()=>accept('DEFERRED');keep.onclick=()=>accept('OPEN');dismiss.onclick=()=>{consumeDaylineReturnOffer(o.id);renderDaylineReturnOffer();toast('DAYLINE OFFER DISMISSED')}
}
function render(){
  $('#threeFold').hidden=!fold||!currentClause();
  if(activeDoc!==state.doc){
    activeDoc=state.doc;
    lines=state.doc?.messages.flatMap(m=>m.clauses.map(c=>({...c,speaker:m.speaker,turn:m.index})))||[];
    undo=null;if(focusPanel.open)showLine();
    if(fold&&currentClause()&&!readDaylineReturnOffer()&&new URLSearchParams(location.search).get('fold')==='1'){focusLine();fold.open()}
  }
  if(!state.doc){document.documentElement.dataset.commsSpine='idle';showIntake();renderSpine();renderSource();renderSignals();renderCompose();renderDaylineReturnOffer();return}
  hideIntake();renderSpine();renderSource();renderSignals();renderCompose();renderDaylineReturnOffer();
  const ss=signals();document.documentElement.dataset.commsSpine='ready';document.documentElement.dataset.commsMessages=String(state.doc.messages.length);document.documentElement.dataset.commsSignals=String(ss.length);document.documentElement.dataset.commsOpen=String(ss.filter(x=>x.state==='OPEN').length);
}
async function copy(text,label='COPIED'){
  try{await navigator.clipboard.writeText(text);toast(label)}catch(_){toast('COPY BLOCKED')}
}
function openLoopsText(){
  const ss=signals().filter(x=>x.state==='OPEN');
  return ss.map(s=>'['+s.kind+'] '+s.text+'\\n  ↳ '+s.messageId+' '+fmtAddr(s.start,s.end)+' · '+s.origin).join('\\n\\n')||'NO OPEN SIGNALS';
}
function returnObject(){
  if(!state.doc)return null;
  return makeReturn({doc:state.doc,sourceId:state.sourceId,signals:signals(),draft:state.draft,coverageLinks:state.coverageLinks,title:state.title,includeSource:true});
}
function loadReturn(value){
  try{
    const next=stateFromReturn(value);
    state={...state,picks:null,...next};
    persist();hideIntake();render();toast('RETURN RESUMED');
    return true;
  }catch(error){
    toast('RETURN REJECTED · '+String(error?.message||error).slice(0,90));
    return false;
  }
}
async function importReturnFile(file){
  if(!file)return false;
  try{return loadReturn(JSON.parse(await file.text()))}
  catch(error){toast('RETURN REJECTED · INVALID JSON');return false}
}
function exportReturn(){
  if(!state.doc)return;
  const r=returnObject();
  const blob=new Blob([JSON.stringify(r,null,2)],{type:'application/json'}),a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download='comms-spine-return-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),800);toast('RETURN EXPORTED');
}
function daylineHandoff(){
  if(!state.doc){toast('NO SOURCE');return}
  const open=signals().filter(x=>x.state==='OPEN'),eligible=open.filter(x=>x.origin!=='MACHINE'),sig=eligible.find(x=>(state.targets||[]).includes(x.id))||eligible.find(x=>x.origin==='HUMAN')||eligible[0];
  if(!sig){toast(open.length?'MACHINE SPOTS NEED CONFIRM FIRST':'NO OPEN SIGNAL');return}
  const packet={schema:'atlas-dayline-handoff/v0.1',id:'comms-'+Date.now(),created_at:new Date().toISOString(),kind:'TASK',source:{route:'/port/comms/',object_id:state.sourceId,address:{message_id:sig.messageId,start:sig.start,end:sig.end},label:state.title,signal_id:sig.id,origin:sig.origin},payload:{task:{title:'COMMS · '+sig.kind+' · '+String(sig.text||'').slice(0,96),contexts:['phone','computer'],duration:15,value:sig.origin==='HUMAN'?5:3,provenance:'COMMS SPINE '+sig.origin+' explicit handoff · '+state.sourceId,sourceRef:'/port/comms/#'+state.sourceId+'|'+sig.messageId+'|'+sig.start+'-'+sig.end,notes:['SIGNAL '+sig.kind,'ORIGIN '+sig.origin,'ADDRESS '+sig.messageId+' '+fmtAddr(sig.start,sig.end),'TEXT '+sig.text,'SOURCE HASH '+state.sourceId].join('\n')}},return_to:'/port/comms/'};
  sessionStorage.setItem('atlas.dayline.handoff.v01',JSON.stringify(packet));location.assign('/dayline/?handoff=comms')
}
function pinLocal(){
  if(!state.doc)return;
  const snap={source:state.source,sourceId:state.sourceId,title:state.title,humanMarks:state.humanMarks,machineMarks:state.machineMarks,states:state.states,draft:state.draft,coverageLinks:state.coverageLinks,targets:state.targets,currentMessage:state.currentMessage,selectedClause:state.selectedClause,filter:state.filter};
  try{localStorage.setItem(PINNED,JSON.stringify(snap));toast('PINNED IN THIS BROWSER');updatePortButtons()}catch(_){toast('LOCAL PIN FAILED')}
}
function purgeLocal(){
  if(!confirm('Purge COMMS SPINE pinned + session state from this browser?'))return;
  localStorage.removeItem(PINNED);sessionStorage.removeItem(SESSION);
  state={source:'',sourceId:'',title:'COMMS SPINE',doc:null,humanMarks:[],machineMarks:[],states:{},draft:'',coverageLinks:[],targets:[],currentMessage:0,selectedClause:null,filter:'ALL'};
  updatePortButtons();render();toast('LOCAL COMMS STATE PURGED');
}

$('#daylineBtn').onclick=daylineHandoff;$('#newBtn').onclick=showIntake;$('#closeIntake').onclick=hideIntake;
$('#loadSource').onclick=()=>loadSource($('#sourceInput').value,$('#titleInput').value);
$('#loadDemo').onclick=()=>{$('#sourceInput').value=demoConversation();$('#titleInput').value='COMMS SPINE DEMO'};
$('#prevMsg').onclick=()=>jumpMessage(state.currentMessage-1);$('#nextMsg').onclick=()=>jumpMessage(state.currentMessage+1);
$$('[data-mark]').forEach(b=>b.onclick=()=>addMark(b.dataset.mark));
$$('[data-filter]').forEach(b=>b.onclick=()=>{state.filter=b.dataset.filter;persist();renderSignals()});
$('#draft').oninput=e=>{state.draft=e.target.value;persist();renderCompose()};
$('#selectOpen').onclick=()=>{state.targets=signals().filter(x=>x.state==='OPEN'&&x.origin!=='MACHINE').map(x=>x.id);persist();renderSignals()};
$('#clearTargets').onclick=()=>{state.targets=[];persist();renderSignals()};
$('#coverBtn').onclick=()=>applyTargetState('COVERED');$('#deferBtn').onclick=()=>applyTargetState('DEFERRED');$('#reopenBtn').onclick=()=>applyTargetState('OPEN');
$('#copyOpenBtn').onclick=()=>copy(openLoopsText(),'OPEN LOOPS COPIED');
$('#copyPacketBtn').onclick=()=>state.doc&&copy(JSON.stringify(buildAgentPacket({doc:state.doc,signals:signals(),draft:state.draft,title:state.title}),null,2),'AGENT PACKET COPIED');
$('#exportBtn').onclick=exportReturn;$('#importReturnBtn').onclick=()=>$('#returnFile').click();$('#returnFile').onchange=async e=>{const file=e.target.files?.[0];if(file)await importReturnFile(file);e.target.value=''};$('#pinBtn').onclick=pinLocal;$('#purgeBtn').onclick=purgeLocal;
$('#usePinned').onclick=()=>{const raw=localStorage.getItem(PINNED);if(raw&&restore(raw)){persist();render();toast('PINNED SESSION RESTORED')}};
$('#usePortObject').onclick=()=>{const p=portText();if(p)loadSource(p.text,p.title)};
$('#portBtn').onclick=()=>{const p=portText();if(p)loadSource(p.text,p.title)};

addEventListener('keydown',e=>{
  if(fold?.active()||focusPanel.open||e.target?.matches?.('textarea,input'))return;
  if(e.key==='ArrowLeft'){e.preventDefault();jumpMessage(state.currentMessage-1)}
  else if(e.key==='ArrowRight'){e.preventDefault();jumpMessage(state.currentMessage+1)}
  else if(/^[1-6]$/.test(e.key)){const kinds=['ASK','PROMISE','DECISION','WAITING','CONSTRAINT','NOTE'];addMark(kinds[Number(e.key)-1])}
  else if(e.key.toLowerCase()==='n')showIntake();
});


// One projection of the existing source cursor. The original draft node moves with it.
const draftHint=$('#draft').placeholder;
const focusPanel=document.createElement('dialog'),draftNode=$('#draft'),slot=document.createComment('draft home')
draftNode.before(slot)
focusPanel.id='oneTurn'
focusPanel.setAttribute('aria-label','Read and draft')
focusPanel.innerHTML=`<style>
#oneTurn{width:min(100vw,680px);height:100dvh;max-height:100dvh;max-width:100vw;padding:clamp(10px,3vw,22px);background:var(--bg);color:var(--ink);border:0;overflow:auto;margin:auto}
#oneTurn[open]{display:grid;grid-template-rows:auto minmax(55px,1fr) auto auto minmax(60px,1fr);gap:9px}
#oneTurn::backdrop{background:#040708ee}html:has(#oneTurn[open]){overflow:hidden}
#oneTurn div{display:flex;align-items:center;justify-content:space-between;gap:6px}
#oneTurn button{border:1px solid var(--line);background:var(--panel2);color:var(--ink);font:14px system-ui;
min-height:44px;padding:6px 9px}
#oneTurn button:disabled{opacity:.45}
#oneTurn #threeFold{background:#a3e7d5;color:#101518}
#oneTurn strong{color:var(--cool);overflow-wrap:anywhere;font-size:14px}
#oneTurn blockquote{overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:clamp(18px,3vw,24px)/1.45 Georgia,serif;margin:0;padding:14px;border-left:3px solid var(--cool);background:var(--panel2)}
#oneTurn label{color:var(--gold);font-size:14px}
#oneTurn #draft{background:var(--panel2);color:var(--ink);border:1px solid var(--line);padding:12px;display:block;min-height:0;width:100%;height:100%;resize:none;font:16px/1.45 system-ui}
</style><div><strong id="lineWho"></strong><button id="expandLine">Expand</button></div>
<blockquote tabindex="0" id="lineText"></blockquote>
<div><button id="linePrev">Previous</button><button id="threeFold" hidden>△ Sort</button><button id="lineQuote">Quote</button><button id="lineNext">Next</button></div>
<label for="draft">Your draft · <span id="lineFeedback" role="status">nothing sent</span></label>`
document.body.append(focusPanel)
const focusBtn=document.createElement('button')
focusBtn.textContent='Focus'
$('#speaker').parentElement.prepend(focusBtn)
function lineAt(step){
 let i=state.currentMessage,m=currentMessage(),c=currentClause()
 if(!m||!c)return null
 let j=m.clauses.indexOf(c)+step
 if(m.clauses[j])return [i,m.clauses[j].id]
 for(i+=step;step&&state.doc.messages[i];i+=step){
 const cs=state.doc.messages[i].clauses
 if(cs.length)return [i,cs[step>0?0:cs.length-1].id]
 }
 return null
}
function showLine(){
 const m=currentMessage(),c=currentClause()
 if(!c)return
 $('#lineWho').textContent=(state.title==='COMMS SPINE DEMO'?'DEMO · ':'')+m.speaker+' · '+c.id+' · '+c.start+'–'+c.end
 $('#lineText').textContent=state.doc.source.slice(c.start,c.end)
 $('#lineText').scrollTop=0
 $('#linePrev').disabled=!lineAt(-1);$('#lineNext').disabled=!lineAt(1)
 $('#lineFeedback').textContent='nothing sent'
}
function focusLine(){
 if(!currentClause()||focusPanel.open)return
 const u=new URL(location.href);u.searchParams.set("focus","1");history.replaceState(history.state,"",u);draftNode.placeholder="Write a reply or sort lines into a brief.";focusPanel.append(draftNode);showLine();focusPanel.showModal()
}
focusBtn.onclick=focusLine
for(const [id,n] of [['#linePrev',-1],['#lineNext',1]])$(id).onclick=()=>{
 const to=lineAt(n);if(to){jumpMessage(...to);showLine()}
}
$('#lineQuote').onclick=async()=>{
 const c=currentClause(),m=currentMessage()
 const q=m.speaker+' · '+state.sourceId+' / '+c.id+' ['+c.start+','+c.end+')\n'+state.doc.source.slice(c.start,c.end)
 try{await navigator.clipboard.writeText(q);$('#lineFeedback').textContent='quote copied'}catch{$('#lineFeedback').textContent='copy blocked · select text above'}
}
$('#expandLine').onclick=()=>focusPanel.close()
focusPanel.onclose=()=>{
 draftNode.placeholder=draftHint;slot.after(draftNode);renderCompose()
 const u=new URL(location.href);u.searchParams.delete('fold');u.searchParams.delete('focus');history.replaceState(history.state,'',u)
 const selected=$('#clauses .on');if(selected){selected.focus();selected.scrollIntoView({block:'center'})}
}

const params=new URLSearchParams(location.search),session=sessionStorage.getItem(SESSION),pinned=localStorage.getItem(PINNED);
// Only clause IDs live in the session. No implicit coverage, transport or cross-app copy.
let activeDoc,lines=[],matches=null,undo=null;
const roles=['Signal','Bound','Ask'],hints=['What matters','What must stay true','What you want back'];
function selectedLines(){
  return roles.map((_,i)=>lines.find(c=>c.id===state.picks?.[i]));
}
function excerpt(){
  return selectedLines().map((c,i)=>c?roles[i]+' · '+c.speaker+' ['+c.id+' @ '+c.start+'–'+c.end+'] “'+c.text+'”':'').filter(Boolean).join('\n');
}
function move(c){
  state.currentMessage=c.turn;state.selectedClause=c.id;persist();
}
const fold=window.threeFold?.({
  title:'△  COMMS',back:'Draft ↗',
  find(input){
    const key=input.trim().toLowerCase();
    matches=!key?null:/^#\d+$/.test(key)?[lines[Number(key.slice(1))-1]].filter(Boolean)
      :lines.filter(x=>x.text.toLowerCase().includes(key)||x.id===key);
    if(matches?.length&&!matches.some(x=>x.id===currentClause().id))move(matches[0]);
  },
  read(){
    const list=matches||lines;
    const c=currentClause(),n=list.findIndex(x=>x.id===c.id),chosen=selectedLines(),index=chosen.findIndex(x=>x?.id===c.id);
    const empty=!list.length;
    const block=excerpt(),added=block&&state.draft.endsWith(block);
    return {caption:(state.title==='COMMS SPINE DEMO'?'Demo · ':'')+currentMessage().speaker+' · '+(n+1)+' / '+list.length,empty,line:empty?'No match. Clear the search to return.':c.text,prev:n>0,next:n<list.length-1,index,
      slots:chosen.map((x,i)=>({label:roles[i]+(i===index?'  × Remove':x?'  ↗': '  +'),text:x?.text,hint:hints[i],help:x?.id})),
      note:matches?(empty?'No matches':currentMessage().speaker+' · '+(n+1)+' / '+list.length+' matches'):index>=0?'Tap again to remove':chosen.every(Boolean)?'Tap a quote to revisit':'Tap + to keep this line',
      action:added?(undo?.after===state.draft?'Undo addition':'In draft'):'Add to draft',ready:!!block&&(!added||undo?.after===state.draft)};
  },
  step(d){const list=matches||lines;move(list[list.findIndex(c=>c.id===currentClause().id)+d])},
  select(i){
    const c=currentClause(),target=selectedLines()[i];
    if(target&&target.id!==c.id){move(target);return}
    state.picks=roles.map((_,k)=>k===i?(target?null:c.id):state.picks?.[k]===c.id?null:state.picks?.[k]);
    const next=lines[lines.findIndex(x=>x.id===c.id)+1];
    if(!target&&next)move(next);else persist();
  },
  commit(){
    const block=excerpt();
    if(state.draft.endsWith(block)){
      if(undo?.after!==state.draft)return;
      state.draft=undo.before;undo=null;
    }else{
      undo={before:state.draft,after:state.draft+(state.draft?'\n\n':'')+block};
      state.draft=undo.after;
    }
    persist();renderCompose();return undo?'Added · unsent':'Restored';
  },
  expand(){
    const u=new URL(location.href);u.searchParams.delete('fold');history.replaceState(history.state,'',u);
    render();showLine();
    if(undo?.after===state.draft)draftNode.scrollTop=draftNode.scrollHeight;
  }
});
$('#threeFold').onclick=()=>{
  const u=new URL(location.href);u.searchParams.set('fold','1');history.replaceState(history.state,'',u);
  fold?.open();
};
if(session)restore(session);else if(params.get('resume')==='1'&&pinned)restore(pinned);
updatePortButtons();
if(params.get('demo')==='1'&&!state.doc)loadSource(demoConversation(),'COMMS SPINE DEMO');else render();
if(state.doc&&params.get('focus')==='1')focusLine();
window.CommsSpine={
  version:'0.1',
  state:()=>({sourceId:state.sourceId,title:state.title,doc:state.doc,signals:signals(),draft:state.draft,coverageLinks:[...state.coverageLinks]}),
  loadSource,loadReturn,returnObject,spotMachine,
  buildAgentPacket:()=>buildAgentPacket({doc:state.doc,signals:signals(),draft:state.draft,title:state.title})
};

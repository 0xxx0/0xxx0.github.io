/* A reversible projection of the removable work surface comparison.
   No writes to the general Bench model or to household state. */
(() => {
  if (parent!==window && new URLSearchParams(location.search).get('embedded')==='1') return;
  if (!new URLSearchParams(location.search).has('fit')) return;
  const core=window.DecisionBenchCore, $=id=>document.getElementById(id);
  document.title='Triangle · How much desk fits?';
  document.body.className='fit';
  document.body.innerHTML=`
  <div id="sheet">
    <nav><a href="../" aria-label="Open Triangle">△ TRIANGLE</a><span>01 / FIT</span><button id="fresh">Use my space</button></nav>
    <section class="headline"><div id="tag"></div><h1 id="answer" aria-live="polite"></h1><div id="instruction"></div></section>
    <section id="plan">
      <svg viewBox="0 0 340 248" aria-hidden="true">
        <defs>
          <pattern id="wood" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(37)"><path d="M1 0V6" stroke="#c9f690" stroke-opacity=".32"/></pattern>
          <pattern id="floor" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r=".8" fill="#4f6268"/></pattern>
          <pattern id="wall" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 0V5" stroke="#627075" stroke-width="2"/></pattern>
        </defs>
        <g fill="#bcc7c4" font-size="11" text-anchor="middle">
          <path d="M16 35V20M324 35V20M16 27H324" stroke="#90a09f"/><rect x="116" y="15" width="108" height="22" fill="#090c0f"/><text x="170" y="31" id="dim"></text>
          <rect x="16" y="47" width="308" height="146" fill="url(#floor)"/>
          <path fill="url(#wall)" d="M6 42H16V198H6ZM324 42H334V198H324Z"/>
          <path d="M16 42V198M324 42V198" stroke="#bbcac8" stroke-width="1.3"/>
          <g id="geometry">
            <rect id="lane" y="47" height="146" fill="#7bcbf5" opacity=".09"/>
            <rect id="board" x="16" y="64" height="112" fill="#253626" stroke="#cefa97"/>
            <rect id="grain" x="16" y="64" height="112" fill="url(#wood)"/>
            <rect id="over" y="64" height="112" fill="#fa7456" opacity=".78"/>
            <path id="pin" stroke="#91d2ff" stroke-width="1.6" stroke-dasharray="4 3"/>
            <path id="ghost" stroke="#f6db9f" stroke-width="2" stroke-dasharray="2 2"/>
            <path id="arrow" stroke="#91d2ff" fill="none" stroke-width="1.4"/>
            <g id="cursor"><rect x="-9" y="101" width="18" height="38" rx="3" fill="#cefa97"/><path stroke="#1f3025" d="M-2 111v18m4 -18v18"/></g>
            <text id="edgeDim" x="16" y="219" text-anchor="start" fill="#cefa97"></text>
            <text id="laneDim" x="324" y="219" text-anchor="end" fill="#91d2ff"></text>
          </g>
        </g>
      </svg>
      <input type="range" id="drag" min="0" max="1500" step="1" aria-label="Slide the work surface edge, millimetres">
    </section>
    <div id="numbers">
      <label>Wall to obstacle<input id="span" inputmode="numeric" maxlength="5" placeholder="?" autocomplete="off"></label>
      <label>Keep clear<input id="keep" inputmode="numeric" maxlength="5" placeholder="?" autocomplete="off"></label>
      <label>Desk depth<input id="depth" inputmode="numeric" maxlength="5" placeholder="?" autocomplete="off"></label>
    </div>
    <div class="legend"><span>mm · measured across the narrowest point</span><span id="saved"></span></div>
    <div id="compare"><button id="hold"></button><span id="delta"></span><button id="limit">Set to limit</button></div>
    <div id="foot"><button id="more">Notes / export</button><button id="inspect" title="Compare in Scale Lens">Scale Lens ↗</button></div>
  </div>
  <dialog id="details"><form method="dialog"><b>Compare the time to clear</b>
  <div class="timing"><label>Current · seconds<input id="seconds" inputmode="numeric" maxlength="5" placeholder="?"></label>
  <label id="heldLabel">Held · seconds<input id="heldSeconds" inputmode="numeric" maxlength="5" placeholder="?"></label></div>
  <p id="durationHelp"></p><div id="triView" hidden></div>
  <details><summary>Check the footprint</summary><p>Measure from the wall to the nearest obstruction. Choose the passage you need. Include the full projection of handles, clamps or supports in desk depth.</p><p>Try tape on the floor first. Check the door swing and your actual route. This tests one width only. Stability, mounting, required clearance and movement remain unverified.</p></details>
  <label>Where did you stop?<textarea id="note" maxlength="350" rows="3" placeholder="e.g. Check with the cart turned sideways"></textarea></label>
  <p>Held depth stays fixed when the span changes. Export saves a Bench model for comparison. Notes stay in this tab unless exported.</p>
  <button id="exportFit" type="button">Export model</button> <button>Done</button></form></dialog>`;
  const demo=()=>({span:'1450',keep:'900',depth:'620',held:null,note:'',sample:true});
  const fields=['span','keep','depth'], key='triangle.fit.v1.', url=new URL(location.href);
  let prior=url.searchParams.get('visit');
  if(!prior){try{prior=sessionStorage.getItem(key+'last')}catch(_){}}
  const valid=id=>id&&/^[a-z0-9-]{8,60}$/.test(id);
  const id=valid(prior)?prior:crypto.randomUUID();
  let s=demo(),missing=false,stored=true,model,rows;
  try{
    const data=sessionStorage.getItem(key+id);
    if(data)s=JSON.parse(data);
    else if(prior)missing=true;
  }catch(_){stored=false}
  if(missing)s={span:'',keep:'',depth:'',held:null,note:'',sample:false};
  url.searchParams.set('visit',id);
  history.replaceState(history.state,'',url);
  function remember(){
    try{
      // An expired link must neither create a blank visit nor displace a useful one.
      if(!missing){
        sessionStorage.setItem(key+id,JSON.stringify(s));
        if(!s.sample)sessionStorage.setItem(key+'last',id);
      }
      stored=true
    }
    catch(_){stored=false}
    $('saved').textContent=missing?'Expired':stored?'In tab':'Unsaved';
  }
  function number(v){return /^\d{1,5}$/.test(v)?Number(v):null}
  function render(){
    const [w,k,d]=fields.map(f=>number(s[f]));
    const validWidth=w>0, validKeep=k!==null, ok=validWidth&&validKeep, cap=ok?w-k:null;
    const full=ok&&d!==null, margin=full?cap-d:null;
    $("fresh").textContent=s.sample?'Use my space':'New space';
    const title=missing?'Visit expired · enter dimensions':s.sample?'Example · try sliding the edge':'Your dimensions · width only';
    $('tag').textContent=title;
    $('answer').textContent=!validWidth?'Measure the span':!validKeep?'Set the passage':cap<0?'Short by '+(-cap)+' mm':cap===0?'No space left':cap+' mm max depth';
    $('instruction').textContent=!validWidth?'Wall to the nearest obstacle, in mm.':!validKeep?'How much space do you want to keep clear?':cap<0?'Even with the desk removed, the gap is too narrow.':d===null?'Enter a depth or slide the edge to try one.':margin<0?'Reduce depth by '+(-margin)+' mm to meet the line.':margin===0?'Exactly on the line. No allowance left.':margin+' mm to spare. Tape the edge at '+d+' mm.';
    $('instruction').classList.toggle('warn',full&&margin<0||ok&&cap<0);
    for(const f of fields)$(f).setAttribute('aria-invalid',String(s[f]!==''&&(number(s[f])===null||f==='span'&&!validWidth)));
    $('dim').textContent=validWidth?w+' mm':'? mm';
    $('geometry').style.display=validWidth?'':'none';
    const x=v=>16+308*Math.min(1,Math.max(0,v/(w||1))), edge=x(d), line=x(cap);
    const attrs=(name,obj)=>Object.entries(obj).forEach(([k,v])=>$(name).setAttribute(k,v));
    attrs('board',{width:edge-16});attrs('grain',{width:edge-16});attrs('over',{x:line,width:ok?Math.max(0,edge-line):0});
    attrs('lane',{x:line,width:ok?324-line:0});
    attrs('pin',{d:ok?'M'+line+' 42V198':''});
    attrs('ghost',{d:s.held===null?'':'M'+x(s.held)+' 58V182'});
    attrs('arrow',{d:ok&&line<286?'M'+(line+324)/2+' 159v-84m-6 7 6-7 6 7':''});
    attrs('cursor',{transform:'translate('+edge+',0)',visibility:d===null?'hidden':'visible'});
    $('edgeDim').textContent=d===null?'Desk ?':'Desk '+d;
    $('laneDim').textContent=d===null?'Clear ?':d>w?'Beyond wall by '+(d-w):'Clear '+(w-d);
    $('drag').disabled=!validWidth;$('drag').max=w||1;$('drag').value=d||0;
    $('hold').disabled=!full;$('hold').textContent=s.held===null?'Hold depth':s.held===d?'Release':'Swap';
    $('limit').disabled=!ok||cap<0||cap===d;
    $('delta').textContent=s.held===null?'':('Held '+s.held+' mm'+(ok?' · '+(cap<s.held?(s.held-cap)+' short':(cap-s.held)+' spare'):''));
    $('inspect').disabled=!full;$('exportFit').disabled=!full;
    $('heldLabel').hidden=s.held===null;
    const timing=[number(s.seconds??''),s.held===null?null:number(s.heldSeconds??'')];
    const timed=timing.some(t=>t!==null);
    $('triView').hidden=true;
    $('durationHelp').textContent=!full?'Enter all three dimensions first.':s.held===null?'Hold a depth, then try a second to compare.':d===s.held?'Try another depth with the slider.':'Time both setups to draw the triangle. Leave unknowns blank.';
    if(!full)return;
    const option=(label,depth)=>({id:label,label,values:{depth,clear:w-depth},evidence:(s.sample?'Example':'Entered')+' · span '+w+' mm. '+s.note,next:depth>w?'Reduce the depth to fit the span.':'Mark the edge at '+depth+' mm and check the passage.'});
    model={id:'fit-'+id,title:'Removable desk · '+w+' mm span',sample:s.sample,context:'One-dimensional footprint · '+w+' mm span',
      criteria:[{id:'depth',label:'Desk depth',unit:'mm',direction:'max',min:0,max:null},{id:'clear',label:'Passage',unit:'mm',direction:'max',min:k,max:null}],
      options:[option('Current',d),...(s.held===null?[]:[option('Held',s.held)]),...(cap<0||s.held===cap||d===cap?[]:[option('Limit',cap)])],selected:'Current'};
    if(timed){
      model.criteria.push({id:'restore',label:'Clear away',unit:'s',direction:'min',min:0,max:null});
      for(const o of model.options)o.values.restore=o.id==='Current'?timing[0]:o.id==='Held'?timing[1]:null;
    }
    model=core.validate(model);
    const result=core.evaluate(model);
    if(timed&&timing.every(t=>t!==null)&&s.held!==d){
      $('triView').hidden=false;
      $('triView').innerHTML=TriangleView.markup(model,result);
      $('durationHelp').textContent='Current '+d+' mm · held '+s.held+' mm. Faster clearing pulls toward the right corner.';
    }
    rows=model.options.map((o,i)=>({Position:o.label,'Depth (mm)':o.values.depth,'Clear (mm)':o.values.clear,'Spare (mm)':cap-o.values.depth,'Span (mm)':w,'Target (mm)':k,Fit:result.rows[i].status,...(timed?{'Clear away (s)':o.values.restore??'?'}:{}),Source:s.sample?'Example':'Entered',Note:s.note}));
  }
  function load(){for(const f of [...fields,'note','seconds','heldSeconds'])$(f).value=s[f]??'';render();remember()}
  function changed(){missing=false;render();remember()}
  for(const f of [...fields,'note','seconds','heldSeconds'])$(f).oninput=()=>{
    if(f==='depth')s.seconds=$('seconds').value='';
    if((f==='seconds'||f==='heldSeconds')&&number($(f).value)===null)$(f).value='';
    s[f]=$(f).value;changed()
  };
  function setDepth(v){if(+s.depth!==+v)s.seconds=$('seconds').value='';s.depth=$('depth').value=String(v);changed()}
  $('drag').oninput=()=>setDepth($('drag').value);
  $('limit').onclick=()=>setDepth(+s.span- +s.keep);
  $('hold').onclick=()=>{const old=s.held,other=s.heldSeconds;
    s.held=old===+s.depth?null:+s.depth;
    s.heldSeconds=$('heldSeconds').value=s.held===null?'':s.seconds??'';
    if(old!==null&&s.held!==null){s.depth=$('depth').value=String(old);s.seconds=$('seconds').value=other??''}
    changed()};
  $('fresh').onclick=()=>{const u=new URL(location.href);u.searchParams.set('visit',crypto.randomUUID());try{sessionStorage.setItem(key+u.searchParams.get('visit'),JSON.stringify({span:'',keep:'',depth:'',held:null,note:'',sample:false}));location.assign(u)}catch(_){s={span:'',keep:'',depth:'',held:null,note:'',sample:false};load()}};
  $('more').onclick=()=>$('details').showModal();
  $('exportFit').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([core.serialize(model)],{type:'application/json'}));a.download='triangle-fit.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)};
  $('inspect').onclick=()=>{
    try{
      remember();if(!stored)throw Error();
      const title=(s.sample?'Example · ':'')+'Desk / '+s.span+' mm';
      const state=LensState.fromFieldRoute({id:model.id,href:location.pathname,title},{returnAddress:location.pathname+location.search});
      state.meta.compareField='Spare (mm)';
      LensState.storeHandoff(state,{title,text:JSON.stringify(rows)});
      location.assign('/fold-bloom/lens/');
    }catch(_){$('instruction').textContent='Storage unavailable. Export a model from Notes to keep this view.'}
  };
  load();
})();

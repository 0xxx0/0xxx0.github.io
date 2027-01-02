// Views own no source data. Read the three slots from the host each time.
// A slot can be direct text (Triangle) or a reversible source address (Comms).
window.threeFold=function({title,back,find,read,select,write,step,commit,expand}){
  const host=document.createElement('div'), root=host.attachShadow({mode:'open'});
  document.body.append(host);
  root.innerHTML=`<style>
  *{box-sizing:border-box}dialog{background:#101518;color:#f5f0de;width:100%;max-width:none;height:100dvh;max-height:none;padding:0;border:0;margin:0;font:17px/1.4 system-ui,sans-serif;overflow:auto;color-scheme:dark}
  dialog::backdrop{background:#101518}
  main{margin:auto;width:min(100%,620px);height:100%;max-height:880px;display:flex;flex-direction:column;padding: max(8px,env(safe-area-inset-top)) 5% max(14px,env(safe-area-inset-bottom));gap:clamp(6px,2vh,20px)}
  header,footer,nav{display:flex;align-items:center;justify-content:space-between;gap:8px}
  header,nav,small{font:12px/1.4 ui-monospace,monospace;letter-spacing:.05em;color:#bdcbc8}
  button{background:none;color:inherit;border:0;padding:8px;min-width:44px;min-height:44px;font:inherit;cursor:pointer;border-radius:5px}
  button:disabled{opacity:.38;cursor:default}button:focus-visible,textarea:focus-visible{outline:2px solid #ffcf83;outline-offset:-2px}
  button:hover:enabled{background:#263337}nav button{font:25px system-ui;background:#1b2529}
  nav input{min-width:0;width:100%;height:44px;border:0;border-bottom:1px solid #435354;border-radius:0;background:none;color:inherit;font:16px system-ui;text-align:center}
  nav input::placeholder{font:12px ui-monospace,monospace;color:#c0d1cf}
  nav span{text-align:center;overflow-wrap:anywhere}
  section{flex:1 1 0;min-height:72px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:clamp(19px,3.3vh,28px)/1.32 Georgia,serif}
  textarea{resize:none;background:none;color:inherit;font:inherit;width:100%;height:100%;border:none;padding:8px}
  textarea::placeholder{color:#a0afae}
  article{display:grid;grid-template-columns:44px minmax(0,1fr);align-items:center;border-top:1px solid #354144;min-height:60px}
  svg{width:36px;stroke:var(--ink);fill:none;stroke-width:1.5}
  article button{display:block;text-align:left;width:100%;min-width:0}
  strong{display:block;color:var(--ink);font:600 13px/1.5 ui-monospace,monospace;letter-spacing:.05em}
  article span{display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
  article[aria-current=true]{background:#1c282b}
  footer{border-top:1px solid #354144;padding-top:10px}
  #action{color:#101518;background:#a3e7d5;font-weight:600;padding-inline:16px;white-space:nowrap}
  #action:hover:enabled{background:#dcfff6}
  @media(max-height:540px){main{gap:2px;padding-block:2px}article{min-height:44px}article button{padding:2px}footer{padding-top:0}article strong{display:inline;margin-right:10px}article span{display:inline}article button{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}}
  </style><dialog><main><header><b></b><button id="expand">Expand ↗</button></header>
  <nav><button aria-label="Previous line">‹</button><span></span><button aria-label="Next line">›</button></nav>
  <section tabindex="0" aria-live="polite"></section><div id="rows"></div>
  <footer><small role="status"></small><button id="action"></button></footer></main></dialog>`;
  const q=s=>root.querySelector(s),dialog=q('dialog'),area=q('section'),editor=document.createElement('textarea');
  
  q('b').textContent=title;if(back)q('#expand').textContent=back;dialog.setAttribute('aria-label',title);
  const search=document.createElement('input');
  if(find){
    search.type='search';search.autocomplete='off';search.spellcheck=false;
    search.setAttribute('aria-label','Find text or jump to a line with # and its number');
    q('nav span').replaceWith(search);
    search.oninput=()=>{find(search.value);paint()};
    search.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing){e.preventDefault();search.blur()}
      if(e.key==='Escape'&&search.value){e.preventDefault();reset();paint()}
    };
  }
  function reset(){if(find){search.value='';find('')}}
  const rows=['#a3e7d5','#ffcf83','#b6caff'].map((ink,i)=>{
    const el=document.createElement('article');el.style.setProperty('--ink',ink);
    el.innerHTML=`<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 5L4 33H36Z"/><circle cx="${[20,4,36][i]}" cy="${i?33:5}" r="4" fill="var(--ink)"/></svg><button><strong></strong><span></span></button>`;
    q('#rows').append(el);
    el.querySelector('button').onclick=()=>{reset();select(i);paint();if(write)editor.focus()};
    return el;
  });
  function paint(){
    const s=read();
    if(find){
      search.placeholder='Find · '+s.caption;
      search.setAttribute('aria-description',s.caption);
    }else q('nav span').textContent=s.caption;
    q('nav button').style.visibility=q('nav button:last-child').style.visibility=step?'visible':'hidden';
    q('nav button').disabled=!s.prev;q('nav button:last-child').disabled=!s.next;
    if(write){
      const a=s.slots[s.index];if(!editor.parentNode)area.replaceChildren(editor);
      editor.placeholder=a.hint;editor.setAttribute('aria-label',a.label);
      if(editor.value!==a.text)editor.value=a.text;
    }else if(area.textContent!==s.line){area.textContent=s.line;area.scrollTop=0}
    rows.forEach((r,i)=>{
      const a=s.slots[i];r.setAttribute('aria-current',String(i===s.index));
      r.querySelector('strong').textContent=a.label;
      r.querySelector('span').textContent=a.text||a.hint;
      r.querySelector('button').disabled=!!s.empty;
      r.querySelector('button').title=a.help||a.text||a.hint;
    });
    q('small').textContent=s.note;q('#action').textContent=s.action;q('#action').disabled=!s.ready;
  }
  editor.oninput=()=>{write(editor.value);paint()};
  q('nav button').onclick=()=>{step(-1);paint()};
  q('nav button:last-child').onclick=()=>{step(1);paint()};
  q('#action').onclick=async()=>{const msg=await commit();paint();if(msg)q('small').textContent=msg};
  function close(){
    reset();dialog.close();
    document.documentElement.style.overflow=prior;
    expand();
  }
  q('#expand').onclick=close;
  dialog.oncancel=e=>{e.preventDefault();close()};
  let prior='';
  return {open(){reset();paint();if(!dialog.open){prior=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';dialog.showModal()}},active:()=>dialog.open};
};

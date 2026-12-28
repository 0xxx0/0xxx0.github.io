// Read two existing indexes. Only explicit public addresses enter the picker.
export function works(plates,entries,routes){
 const out=new Map(),at=h=>typeof h==='string'&&/^\/(?!\/)[^?#\\]*$/.test(h)&&!h.includes('..');
 for(const p of plates)out.set(p.href,p);
 for(const e of entries)if(e.basis==='ROUTE'&&at(e.location))out.set(e.location,{href:e.location,title:e.label,note:e.note,group:e.action||'Artifacts',catalog:true,disc:!!e.action});
 for(const r of routes)if(at(r.href)&&!out.has(r.href))out.set(r.href,{href:r.href,title:r.title||r.href,note:typeof r.role==='string'?r.role.slice(0,360):r.href,group:'FIELD',state:r.state});
 return [...out.values()];
}
export const knobs=[['ink','Contrast',50,180,100],['light','Light',50,150,100],['colour','Colour',0,200,100],['angle','Hue',-180,180,0]];
export const initial=href=>({plate:href,...Object.fromEntries(knobs.map(([k,,,,v])=>[k,v]))});
export function valid(r,h){return r?.plate===h&&Object.keys(r).length===knobs.length+1&&knobs.every(([k,,a,b])=>Number.isInteger(r[k])&&r[k]>=a&&r[k]<=b)}
export function select(rows,kind,q){return rows.filter(r=>(kind==='All'||kind===r.group||kind==='Artifacts'&&r.catalog)&&[r.title,r.href,r.note,r.group].join(' ').toLowerCase().includes(q.trim().toLowerCase()))}
if(typeof document!=='undefined')start();
async function start(){
 const $=id=>document.getElementById(id),node=(tag,t)=>{const x=document.createElement(tag);x.textContent=t;return x};
 const base='/20261007-art-atlas/',dir='/artifacts/pages/',gh='https://github.com/0xxx0/0xxx0.github.io/';
 const plates=[...document.querySelectorAll('#posters figure')].map(f=>({title:f.querySelector('a').textContent.trim().replace(/^\d+\s*/,''),href:new URL(f.querySelector('a').href).pathname,note:f.querySelector('figcaption').textContent,group:'Plates'}));
 for(const a of document.querySelectorAll('#posters a:not(:has(img))'))plates.push({title:a.textContent,href:new URL(a.href).pathname,note:'REGISTER · single sheet folding study',group:'Plates'});
 const fetchRows=async(path,k)=>{try{const res=await fetch(path,{cache:'no-store'});if(!res.ok)throw Error();const a=(await res.json())[k];if(!Array.isArray(a))throw Error();return a}catch{return null}};
 const [c,m]=await Promise.all([fetchRows('/artifacts/catalog.json','entries'),fetchRows('/showcase-manifest.json','routes')]);
 const all=works(plates,c||[],m||[]),drafts=new Map(),historyByPlate=new Map();
 const q=$('aq'),kind=$('ak'),stage=$('astage'),list=$('alist'),msg=$('amsg');
 let current,rows,canvas,img,recipe,buttons=new Map(),wanted=new URLSearchParams(location.search).get('work');
 $('aload').textContent=all.length+' distinct addresses · '+(c?'catalog':'catalog unavailable')+' · '+(m?'FIELD':'manifest unavailable')+(wanted&&!all.some(x=>x.href===wanted)?' · requested work unavailable, showing first':'');
 function draw(){
  if(!canvas||!img?.naturalWidth)return;
  const g=canvas.getContext('2d'),r=recipe;
  const filter='contrast('+r.ink+'%) brightness('+r.light+'%) saturate('+r.colour+'%) hue-rotate('+r.angle+'deg)';
  if(!('filter' in g)){canvas.style.filter=filter;$('apng').disabled=true;msg.textContent='This browser supports preview only. Save JSON or export PNG in a browser with canvas filters.'}
  else g.filter=filter;
  g.clearRect(0,0,canvas.width,canvas.height);g.drawImage(img,0,0);
 }
 function sync(){
  for(const [k] of knobs){$('knob-'+k).value=recipe[k];$('val-'+k).value=recipe[k]}
  $('arecipe').value=JSON.stringify(recipe,null,2);$('aundo').disabled=!historyByPlate.get(current.href)?.length;draw()
 }
 function change(next,remember=true){
  if(!valid(next,current.href)){msg.textContent='Use the current plate and values in the slider ranges.';return}
  if(remember){const h=historyByPlate.get(current.href)||[];h.push(recipe);historyByPlate.set(current.href,h.slice(-50))}
  recipe=next;drafts.set(current.href,next);msg.textContent='';sync()
 }
 for(const [k,title,min,max] of knobs){
  const l=node('label',title),i=node('input',''),v=node('output','');i.type='range';i.min=min;i.max=max;i.id='knob-'+k;v.id='val-'+k;
  let before;
  i.oninput=()=>{before??=recipe;change(window.InterphasePath.setIn(recipe,[k],Number(i.value)),false)};
  i.onchange=()=>{if(before?.plate===current.href){let next=recipe;recipe=before;change(next)}before=null};
  l.append(i,v);$('aknobs').append(l)
 }
 $('aundo').onclick=()=>{const h=historyByPlate.get(current.href);if(h?.length)change(h.pop(),false)};
 $('areset').onclick=()=>change(initial(current.href));
 $('aapply').onclick=()=>{try{change(JSON.parse($('arecipe').value))}catch{msg.textContent='Invalid JSON. Original settings retained.'}};
 const save=(blob,ext)=>{if(!blob)return;const a=node('a','');a.href=URL.createObjectURL(blob);a.download=blob.name||'atlas-study.'+ext;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)};
 $('apng').onclick=()=>canvas?.toBlob(b=>save(b,'png'));
 $('asave').onclick=()=>save(new Blob([JSON.stringify(recipe,null,2)],{type:'application/json'}),'json');
 $('aedit').onclick=()=>{$('aform').hidden=!$('aform').hidden;$('aedit').textContent=$('aform').hidden?'Refine':'Close controls'};
 $('asend').onclick=()=>{const box=$('refinery'),s=$('media-source');box.open=true;s.value=current.href;s.dispatchEvent(new Event('input'));box.scrollIntoView({block:'start'});s.focus({preventScroll:true})};
 $('apreview').onclick=()=>{
  if(stage.querySelector('iframe')){stage.replaceChildren();$('apreview').textContent='Preview';return}
  const frame=node('iframe','');frame.title=current.title;frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';frame.src=current.href;stage.replaceChildren(frame);$('apreview').textContent='Close';$('anote').textContent='Isolated preview. Use Open for storage, sound, downloads and full controls.'
 };
 function hold(r,scroll=false){
  current=r;const h=r.href,isPlate=h.endsWith('.webp'),path=h.endsWith('/')?h+'index.html':h;
  $('atag').textContent=r.group+' · '+(rows.indexOf(r)+1)+' / '+rows.length;$('atitle').textContent=r.title;$('anote').textContent=r.note||h;
  $('aopen').href=h;$('aopen').textContent='Open ↗';$('aopen').target='_blank';$('aopen').rel='noopener';
  $('aaddr').textContent=h;$('agit').href=gh+'blob/master'+path;$('apatch').href=gh+'edit/master'+path;$('apatch').hidden=!/\.(html|svg)$/.test(path);
  $('adisc').hidden=!r.disc||h===dir+'DataDisc.html';$('adisc').href=dir+'DataDisc.html?work='+encodeURIComponent(h);
  $('aedit').hidden=!isPlate;$('aedit').textContent='Refine';$('aform').hidden=true;$('asource').open=false;
  $('apreview').hidden=!h.startsWith(dir)||!h.endsWith('.html');$('apreview').textContent='Preview';msg.textContent='';
  stage.replaceChildren();img=canvas=null;
  if(isPlate){
   recipe=drafts.get(h)||initial(h);sync();$('apng').disabled=true;
   const im=new Image();img=im;im.onload=()=>{if(img!==im)return;canvas=node('canvas','');canvas.setAttribute('aria-label',r.note);canvas.width=im.naturalWidth;canvas.height=im.naturalHeight;stage.replaceChildren(canvas);$('apng').disabled=false;draw()};
   im.onerror=()=>{if(img===im)stage.textContent='Image unavailable. Try Open.'};im.src=h;
  }
  for(const [x,b] of buttons)b.setAttribute('aria-current',String(x===r));
  if(scroll){const b=buttons.get(r);if(b){list.scrollLeft=b.offsetLeft-list.offsetLeft;list.scrollTop=b.offsetTop-list.offsetTop}}
  const u=new URL(location.href);u.searchParams.set('work',h);if(scroll)u.hash='studio';history.replaceState(null,'',u);
 }
 function filter(target){
  rows=select(all,kind.value,q.value);buttons.clear();list.replaceChildren();$('acount').textContent=rows.length+' works'+(!rows.length?' · selection held':'');
  $('aprev').disabled=$('anext').disabled=rows.length<2;
  for(const r of rows){
   const b=node('button','');if(r.href.endsWith('.webp')){const p=node('img','');p.alt='';p.src=r.href;p.loading='lazy';b.append(p)}
   b.append(node('small',r.group+(r.state?' · '+r.state:'')),document.createTextNode(r.title));b.onclick=()=>hold(r,true);buttons.set(r,b);list.append(b)
  }
  if(rows.length)hold(rows.find(x=>x.href===target)||rows[0],!!target)
 }
 q.oninput=kind.onchange=()=>filter();
 for(const b of document.querySelectorAll('[data-pick]'))b.onclick=()=>{kind.value='All';q.value='';filter(dir+b.dataset.pick+'.html')};
 for(const [id,d] of [['aprev',-1],['anext',1]])$(id).onclick=()=>hold(rows[(rows.indexOf(current)+d+rows.length)%rows.length],true);
 filter(wanted)
}

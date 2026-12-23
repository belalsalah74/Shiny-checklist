const DATA_URL='https://raw.githubusercontent.com/Rplus/pokemongo-shiny/main/src/assets/data/pm.csv';
const NAME_URL='https://raw.githubusercontent.com/Rplus/pokemongo-shiny/main/src/assets/data/name.csv';
const LEGACY_DATA_URL='https://raw.githubusercontent.com/Rplus/pokemongo-shiny/main/src/assets/data/pms.json';
const USER_COLLECTION_URL='./shiny-scout.json.gz.base64';
const ASSET_BASE='https://cdn.jsdelivr.net/gh/PokeMiners/pogo_assets@master/Images/Pokemon%20-%20256x256/Addressable%20Assets/';
const $=id=>document.getElementById(id);
let rows=[],nameMap={},owned=new Set(JSON.parse(localStorage.getItem('shiny-scout-owned')||'[]')),view='missing';

const legendary=new Set([144,145,146,150,243,244,245,249,250,377,378,379,380,381,382,383,384,480,481,482,483,484,485,486,487,488,638,639,640,641,642,643,644,645,646,647,648,649,716,717,718,772,773,785,786,787,788,789,790,791,792,800,888,889,890,894,895,896,897,898,905,1001,1002,1003,1004,1007,1008,1014,1015,1016,1017]);
const mythical=new Set([151,251,385,386,489,490,491,492,493,494,647,648,649,719,720,721,801,802,807,808,809,893,1025]);

function gen(d){return d<=151?1:d<=251?2:d<=386?3:d<=493?4:d<=649?5:d<=721?6:d<=809?7:d<=905?8:9}
function label(r){return nameMap[r.dex]||r.group||('Pokémon #'+r.dex)}
function isLegend(r){return legendary.has(+r.dex)}
function isMythical(r){return mythical.has(+r.dex)}
function isMega(r){return /\.fMEGA(?:_|$)/i.test(r.pid||'')}
function isDmax(r){return /\.f(?:DYNAMAX|GIGANTAMAX)(?:_|$)/i.test(r.pid||'')}
function isShadow(r){return /shadow/i.test((r.tag||'')+' '+(r.suffix||'')+' '+(r.pid||''))}
function isOriginal(r){return r.pid==='pm'+r.dex}
function isVariant(r){return !isOriginal(r)&&!isDmax(r)}
function isReleased(r){if(!r.debut)return false;const d=new Date(r.debut+'T00:00:00Z');return !Number.isNaN(+d)&&d<=new Date()}
function key(r){return r.pid}
function variantName(r){
 if(isOriginal(r))return '';
 const suffix=String(r.suffix||'').replace(/\s+/g,' ').trim();
 const pid=String(r.pid||'');
 if(/\.fMEGA_X$/i.test(pid))return 'Mega X';
 if(/\.fMEGA_Y$/i.test(pid))return 'Mega Y';
 if(isMega(r))return 'Mega';
 if(/\.fGIGANTAMAX$/i.test(pid))return 'Gigantamax';
 if(/\.fDYNAMAX$/i.test(pid))return 'Dynamax';
 if(/\.fALOLA$/i.test(pid))return 'Alolan Form';
 if(/\.fGALARIAN$/i.test(pid))return 'Galarian Form';
 if(/\.fHISUIAN$/i.test(pid))return 'Hisuian Form';
 if(/\.fPALDEA(?:N)?$/i.test(pid))return 'Paldean Form';
 if(/\.fNORMAL$/i.test(pid))return 'Normal Form';
 if(/\.fATTACK$/i.test(pid))return 'Attack Form';
 if(/\.fDEFENSE$/i.test(pid))return 'Defense Form';
 if(/\.fSPEED$/i.test(pid))return 'Speed Form';
 if(/\.fALTERED$/i.test(pid))return 'Altered Form';
 if(/\.fORIGIN$/i.test(pid))return 'Origin Form';
 if(/\.fINCARNATE$/i.test(pid))return 'Incarnate Form';
 if(/\.fTHERIAN$/i.test(pid))return 'Therian Form';
 if(/\.fSKY$/i.test(pid))return 'Sky Form';
 if(suffix){
  if(suffix==='(A)'&&/\.fALOLA$/i.test(pid))return 'Alolan Form';
  if(suffix==='(G)'&&/\.fGALARIAN$/i.test(pid))return 'Galarian Form';
  if(suffix==='(H)'&&/\.fHISUIAN$/i.test(pid))return 'Hisuian Form';
  if(suffix==='(P)'&&/\.fPALDEA(?:N)?$/i.test(pid))return 'Paldean Form';
  if(suffix==='(M)')return 'Mega';
  if(suffix==='(M-X)')return 'Mega X';
  if(suffix==='(M-Y)')return 'Mega Y';
  if(suffix==='(GM)')return 'Gigantamax';
  return suffix.replace(/^\(|\)$/g,'');
 }
 const m=pid.match(/\.(?:c|f)(.+)$/i);
 return m?m[1].replace(/_NOEVOLVE$/i,'').replace(/_/g,' ').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()):'Special Form';
}
function imageCandidates(r){
 const stem=String(r.pid||'pm'+r.dex);
 if(r.src)return [r.src];
 // Always use the exact form/costume asset ID from Rplus' pm.csv.
 // If the shiny icon is unavailable, fall back only to the non-shiny icon
 // for that same form; never show the base species sprite for a costume.
 const candidates=[ASSET_BASE+encodeURIComponent(stem)+'.s.icon.png',ASSET_BASE+encodeURIComponent(stem)+'.icon.png'];
 if(isOriginal(r))candidates.push('https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/'+r.dex+'.png','https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/'+r.dex+'.png');
 return candidates;
}
function parseCSV(text){
 const records=[];let row=[],value='',quoted=false;
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(ch==='"'&&quoted&&text[i+1]==='"'){value+='"';i++}
  else if(ch==='"')quoted=!quoted;
  else if(ch===','&&!quoted){row.push(value);value=''}
  else if((ch==='\n'||ch==='\r')&&!quoted){
   if(ch==='\r'&&text[i+1]==='\n')i++;
   row.push(value);if(row.some(v=>v!==''))records.push(row);row=[];value='';
  }else value+=ch;
 }
 if(value!==''||row.length){row.push(value);records.push(row)}
 const headers=records.shift()||[];
 return records.map(values=>Object.fromEntries(headers.map((h,i)=>[h,values[i]??''])));
}
function parseNameCSV(text){
 const data=parseCSV(text);
 for(const r of data)if(/^\d+$/.test(r.dex||''))nameMap[+r.dex]=r.en||'';
}
function persist(){localStorage.setItem('shiny-scout-owned',JSON.stringify([...owned]));render()}
function matches(r){
 if(!isReleased(r))return false;
 const q=$('search').value.trim().toLowerCase();
 const text=(label(r)+' '+variantName(r)+' '+(r.group||'')+' '+r.dex).toLowerCase();
 if(q&&!text.includes(q))return false;
 const g=$('generation').value;if(g&&gen(+r.dex)!==+g)return false;
 const k=$('kind').value;
 if(k==='legendary'&&!isLegend(r)&&!isMythical(r))return false;
 if(k==='shadow'&&!isShadow(r))return false;
 if(k==='mega'&&!isMega(r))return false;
 if(k==='variant'&&!isVariant(r))return false;
 if($('wild').checked&&r.wild===false)return false;
 if($('variants').value==='exclude'&&isVariant(r))return false;\n if($('dmax').value==='exclude'&&isDmax(r))return false;
 if($('shadows').value==='exclude'&&isShadow(r))return false;
 if($('megas').value==='exclude'&&isMega(r))return false;
 const collected=owned.has(key(r));
 if(view==='missing'&&collected)return false;
 if(view==='collected'&&!collected)return false;
 return true;
}
function render(){
 let list=rows.filter(matches);
 if($('sort').value==='name')list.sort((a,b)=>(label(a)+' '+variantName(a)).localeCompare(label(b)+' '+variantName(b)));
 else if($('sort').value==='recent')list.sort((a,b)=>(Date.parse(b.debut)||0)-(Date.parse(a.debut)||0));
 else list.sort((a,b)=>a.dex-b.dex||a.pid.localeCompare(b.pid));
 $('total').textContent=list.length.toLocaleString();
 $('caught').textContent=owned.size.toLocaleString();
 const all=rows.filter(isReleased),pct=all.length?Math.round(owned.size/all.length*100):0;
 $('percent').textContent=pct+'%';$('bar').style.width=Math.min(100,pct)+'%';
 $('resultCount').textContent=list.length.toLocaleString()+' Pokémon';
 $('resultSub').textContent=view==='missing'?'Tap a Pokémon to mark it collected.':view==='collected'?'Tap a collected Pokémon to move it back to missing.':'Tap any Pokémon to update its collection status.';
 document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
 const grid=$('grid');grid.innerHTML='';
 if(!list.length){grid.innerHTML='<div class="empty">No Pokémon match these filters.<br>Try changing your search or filters.</div>';return}
 const frag=document.createDocumentFragment();
 for(const r of list){
  const k=key(r),yes=owned.has(k),card=document.createElement('button');
  card.className='card'+(yes?' owned':'');
  card.setAttribute('aria-label',(yes?'Unmark ':'Mark ')+variantName(r)+' '+label(r));
  const sprite=document.createElement('div');sprite.className='sprite';
  if(r.style)sprite.style.cssText=r.style;
  const img=document.createElement('img');img.loading='lazy';img.alt=variantName(r)+' '+label(r);img.crossOrigin='anonymous';img.style.width='var(--w, 100%)';img.style.height='auto';img.style.maxWidth='none';img.style.maxHeight='100%';img.style.transform='translate(var(--l, 0), var(--t, 0))';
  const candidates=imageCandidates(r);let imageIndex=0;
  const loadNextImage=()=>{if(imageIndex<candidates.length){img.src=candidates[imageIndex++]}else{img.onerror=null;img.removeAttribute('src');img.alt='Sprite unavailable: '+r.pid}};
  img.onerror=loadNextImage;loadNextImage();sprite.append(img);
  const dex=document.createElement('div');dex.className='dex';dex.textContent='#'+String(r.dex).padStart(4,'0')+' · Gen '+gen(+r.dex);
  const nm=document.createElement('div');nm.className='name';nm.textContent=label(r);
  const form=document.createElement('div');form.className='form';form.textContent=variantName(r);
  const tag=document.createElement('div');tag.className='tag';
  tag.textContent=yes?'✓ Collected':(isLegend(r)||isMythical(r)?'Legendary / Mythical':isMega(r)?'Mega form':isShadow(r)?'Shadow':r.tag==='costume'?'Costume':r.debut?'Shiny released':'Shiny variant');
  const check=document.createElement('span');check.className='check';check.textContent=yes?'✓':'+';
  card.append(check,sprite,dex,nm,form,tag);
  card.addEventListener('click',()=>{owned.has(k)?owned.delete(k):owned.add(k);persist()});
  frag.append(card);
 }
 grid.append(frag);
}
async function fetchLatest(url){
 const fresh=url+(url.includes('?')?'&':'?')+'_='+Date.now();
 return fetch(fresh,{cache:'no-store'});
}
function oldKey(r){return [r.dex,r.family||'',r.isotope||'',r.type||'',r.fn||'',r.aa_fn||'',r.name_suffix||''].join('|')}
function oldPid(r){
 if(r.aa_fn)return r.aa_fn;
 if(r.fn){
  const m=r.fn.match(/^pm0*(\d+)_00_pgo_(.+)$/i);
  if(m)return 'pm'+(+m[1])+'.f'+m[2].replace(/([a-z]+)(20\d{2})/i,'$1_$2').toUpperCase();
  return null;
 }
 if(r.type==='_51')return 'pm'+r.dex+(/M-X/i.test(r.name_suffix||'')?'.fMEGA_X':'.fMEGA');
 if(r.type==='_52')return 'pm'+r.dex+'.fMEGA_Y';
 if(r.type==='_61')return 'pm'+r.dex+'.fALOLA';
 if(r.type==='_31')return 'pm'+r.dex+'.fGALARIAN';
 if(+r.dex===94&&r.type==='_26')return 'pm94.fCOSTUME_2020';
 if(+r.dex===94&&r.isotope==='_11')return 'pm94.cJAN_2020_NOEVOLVE';
 if(+r.dex===6&&r.type==='_51')return 'pm6.fMEGA_X';
 if(r.name_suffix&&+r.dex===201)return 'pm201.fUNOWN_'+r.name_suffix.replace(/[()]/g,'').toUpperCase();
 return 'pm'+r.dex;
}
function migrateOldCollection(legacyRows){
 let migrated=0;
 for(const r of legacyRows){
  const previous=oldKey(r);if(!owned.has(previous))continue;
  let target=rows.find(x=>x.pid===oldPid(r));
  if(!target&&r.released_date){
   const date=r.released_date.replace(/\//g,'-');
   const dated=rows.filter(x=>+x.dex===+r.dex&&x.debut===date);if(dated.length===1)target=dated[0];
  }
  if(target){if(!owned.has(target.pid)){owned.add(target.pid);migrated++}owned.delete(previous)}
 }
 if(migrated||[...owned].some(k=>k.includes('|')))localStorage.setItem('shiny-scout-owned',JSON.stringify([...owned]));
 return migrated;
}
async function init(){
 try{
  $('status').textContent='Fetching the latest Pokémon list and variant names from Rplus…';
  const needMigration=[...owned].some(k=>k.includes('|'));
  const requests=[fetchLatest(DATA_URL),fetchLatest(NAME_URL),fetchLatest(USER_COLLECTION_URL).catch(()=>null)];
  if(needMigration)requests.push(fetchLatest(LEGACY_DATA_URL).catch(()=>null));
  const results=await Promise.all(requests);
  const [dataRes,nameRes,userCollectionRes,legacyRes]=results;
  if(!dataRes.ok)throw new Error('Pokémon list request failed ('+dataRes.status+')');
  if(!nameRes.ok)throw new Error('Pokémon name list request failed ('+nameRes.status+')');
  const [dataText,nameText]=await Promise.all([dataRes.text(),nameRes.text()]);
  parseNameCSV(nameText);
  const parsed=parseCSV(dataText);
  rows=parsed.map(r=>{
   const m=String(r.pid||'').match(/^pm(\d+)/i);
   if(!m)return null;
   return {...r,dex:+m[1],debut:r.debut||'',family_dex:+r.family_dex,tag:r.tag||'',suffix:r.suffix||'',style:r.style||'',wild:r.wild==='true'?true:r.wild==='false'?false:undefined};
  }).filter(r=>r&&isReleased(r));
  if(legacyRes&&legacyRes.ok){try{const legacy=await legacyRes.json();if(Array.isArray(legacy))migrateOldCollection(legacy)}catch(e){console.warn('Legacy collection migration skipped',e)}}
  const genSel=$('generation');
  if(!genSel.dataset.loaded){for(let i=1;i<=9;i++){const o=document.createElement('option');o.value=i;o.textContent=['Kanto','Johto','Hoenn','Sinnoh','Unova','Kalos','Alola','Galar','Paldea'][i-1];genSel.append(o)}genSel.dataset.loaded='1'}
  let restored=0;
  if(userCollectionRes&&userCollectionRes.ok){try{const saved=await decodeUserCollection(await userCollectionRes.text());restored=applyCollectionData(saved,true);if(restored)localStorage.setItem('shiny-scout-owned',JSON.stringify([...owned]));}catch(err){console.warn('Saved Shiny Scout collection import skipped',err)}}
  $('status').textContent='Loaded '+rows.length.toLocaleString()+' shiny entries from Rplus. Restored '+restored.toLocaleString()+' saved collection marks.';
  render();
 }catch(e){
  $('status').textContent='Could not load Pokémon data. Check your connection or try again. ('+e.message+')';
  $('grid').innerHTML='<div class="empty">Data could not be loaded from Rplus.</div>';
 }
}
function exportList(){
 const pokemon={};
 for(const r of rows){
  const dex=String(r.dex),name=label(r);
  if(!pokemon[dex])pokemon[dex]={name,legendary:isLegend(r),mythical:isMythical(r),gen:gen(+dex),wild:false,original:false,variant:{shadow:false,mega:false,dmax:false}};
  const entry=pokemon[dex],collected=owned.has(key(r));
  if(isShadow(r))entry.variant.shadow=collected;
  else if(isMega(r))entry.variant.mega=collected;
  else if(isDmax(r))entry.variant.dmax=collected;
  else if(isOriginal(r))entry.original=collected;
  else entry.variant[variantName(r)]=collected;
 }
 const blob=new Blob([JSON.stringify({pokemon},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='shiny-scout-list.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportText(){
 const collected=rows.filter(r=>owned.has(key(r))).sort((a,b)=>a.dex-b.dex||a.pid.localeCompare(b.pid));
 const lines=collected.map(r=>'#'+String(r.dex).padStart(4,'0')+' '+label(r)+(variantName(r)?' — '+variantName(r):' — Original'));
 const content='Shiny Scout collection\n'+collected.length+' collected entries\n\n'+(lines.length?lines.join('\n'):'No collected Pokémon yet.');
 const blob=new Blob([content],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='shiny-scout-list.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('status').textContent='Exported '+collected.length.toLocaleString()+' collected entries as a text file.';
}
function normalizeVariantText(value){return String(value||'').toLowerCase().replace(/[^a-z0-9]/g,'')}
function collectionVariantMatches(name,entryName,speciesRows){
 const wanted=normalizeVariantText(name),speciesNames=[entryName,...speciesRows.map(label)].map(normalizeVariantText).filter(Boolean);
 return speciesRows.filter(r=>{
  if(isOriginal(r))return false;
  if(wanted==='shadow'||wanted.startsWith('shadow'))return isShadow(r);
  const pid=String(r.pid||'').toUpperCase();
  const region=[['alolan','.FALOLA'],['galarian','.FGALARIAN'],['hisuian','.FHISUIAN'],['paldean','.FPALDEA']].find(([prefix])=>wanted.startsWith(prefix));
  if(region&&pid.includes(region[1]))return true;
  const variant=normalizeVariantText(variantName(r));
  if(!variant)return false;
  if(wanted===variant)return true;
  for(const species of speciesNames){
   if(wanted===variant+species||wanted===species+variant)return true;
   if(species&&wanted.includes(species)&&wanted.split(species).join('')===variant)return true;
  }
  return false;
 });
}
function applyCollectionData(data,mergeOnly=false){
 if(!data||!data.pokemon||typeof data.pokemon!=='object')throw new Error('Unsupported JSON format');
 let changed=0;
 for(const [dex,entry] of Object.entries(data.pokemon)){
  if(!entry||typeof entry!=='object')continue;
  const speciesRows=rows.filter(r=>String(r.dex)===String(dex));
  const setStatus=(matches,value)=>{
   if(typeof value!=='boolean'||(mergeOnly&&!value))return;
   for(const r of matches){const k=key(r),before=owned.has(k);if(value&&!before){owned.add(k);changed++}else if(!value&&before){owned.delete(k);changed++}}
  };
  if(typeof entry.original==='boolean')setStatus(speciesRows.filter(isOriginal),entry.original);
  if(entry.variant&&typeof entry.variant==='object')for(const [name,value] of Object.entries(entry.variant)){
   if(name==='shadow')setStatus(speciesRows.filter(isShadow),value);
   else if(name==='mega')setStatus(speciesRows.filter(isMega),value);
   else if(name==='dmax')setStatus(speciesRows.filter(isDmax),value);
   else setStatus(collectionVariantMatches(name,entry.name,speciesRows),value);
  }
  for(const [name,value] of Object.entries(entry)){
   if(['name','legendary','mythical','gen','wild','original','variant'].includes(name)||typeof value!=='boolean')continue;
   setStatus(collectionVariantMatches(name,entry.name,speciesRows),value);
  }
 }
 return changed;
}
async function decodeUserCollection(text){
 const binary=atob(text.trim()),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
 if(typeof DecompressionStream==='undefined')throw new Error('This browser does not support gzip decompression');
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 return new Response(stream).json();
}
async function importList(file){
 const data=JSON.parse(await file.text());
 if(data.pokemon&&typeof data.pokemon==='object'){
  const changed=applyCollectionData(data,false);persist();$('status').textContent='Import applied: '+changed+' collection status changes. Unlisted entries were left unchanged.';
 }else if(Array.isArray(data.owned)){
  owned=new Set(data.owned.filter(k=>typeof k==='string'));persist();$('status').textContent='Legacy collected list imported successfully.';
 }else throw new Error('Unsupported JSON format');
}
async function exportCurrentViewImage(){
 const button=$('exportImage'),grid=$('grid');
 if(!window.html2canvas){$('status').textContent='Image exporter is still loading. Try again in a moment.';return}
 const oldText=button.textContent;button.disabled=true;button.textContent='Preparing image…';
 try{
  const images=[...grid.querySelectorAll('img')];
  await Promise.all(images.map(img=>{img.loading='eager';if(img.complete&&img.naturalWidth)return Promise.resolve();return new Promise(resolve=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',resolve,{once:true});setTimeout(resolve,10000)})}));
  const canvas=await html2canvas(grid,{backgroundColor:'#101218',scale:1.25,useCORS:true,allowTaint:false,logging:false});
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.78));
  if(!blob)throw new Error('Could not encode the image');
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='shiny-scout-current-view.jpg';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
  $('status').textContent='Current view exported as a compact JPEG ('+(blob.size/1024).toFixed(0)+' KB).';
 }catch(err){$('status').textContent='Image export failed: '+err.message}
 finally{button.disabled=false;button.textContent=oldText}
}
['search','generation','kind','wild','variants','dmax','shadows','megas','sort'].forEach(id=>$(id).addEventListener('input',render));
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{view=b.dataset.view;render()}));
$('exportImage').addEventListener('click',exportCurrentViewImage);
$('export').onclick=exportList;
$('exportText').onclick=exportText;
$('importBtn').onclick=()=>$('importFile').click();
$('importFile').onchange=async e=>{try{const file=e.target.files[0];if(file)await importList(file)}catch(err){alert('Could not import this list: '+err.message)}finally{e.target.value=''}};
$('clear').onclick=()=>{if(confirm('Clear all collected marks saved in this browser?')){owned.clear();persist()}};
init();

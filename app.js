const $=id=>document.getElementById(id);
const m=$('model'),progress=$('progress'),fallback=$('fallback'),plan=$('plan');
let lighting='day',hdOpen=false;const buttons=['overview','top','detail'];let angle=27*Math.PI/180,elev=43*Math.PI/180,zoom=1,center=[7,3.55],isFallback=false,loaded=false;
const presets={overview:{orbit:'27deg 43deg 52m',target:'7m 0.6m -3.55m',a:27,e:43,z:1,c:[7,3.55]},top:{orbit:'0deg 4deg 52m',target:'7m 0.6m -3.55m',a:0,e:4,z:1,c:[7,3.55]},detail:{orbit:'15deg 31deg 31m',target:'7m 0.6m -6.6m',a:15,e:31,z:1.48,c:[7,6.6]}};
let showQuotes=true;let showingOriginal=false,working=null,baselineRaster=null;let selectedPreset='overview',original=[],walls=[],selection=null,mode='select',start=null,history=[],glbData=null,glbBin=null,blobUrl=null,nodeMap=new Map();
const rooms=[['Camera A',0,0,4.55,5.33],['Bagno 1',0,5.48,4.55,1.55],['Camera B',0,7.18,4.55,6.04],['Camera C',4.70,9.14,4.44,4.08],['Salottino',9.29,9.22,4.70,4],['Cucina',10.73,6.90,3.26,2.17],['Bagno 2',10.63,4.76,3.36,1.99],['Camera D',9.55,0,4.44,4.61],['Ripostiglio',6.51,7.09,2.90,1.90],['Corridoio',4.70,0,1.66,8.99],['Dis. 1',6.36,4.76,4.12,2.18],['Dis. 2',9.56,6.94,1.02,2.28]];
const copy=x=>JSON.parse(JSON.stringify(x));
function view(key){closeHD();selectedPreset=key;const v=presets[key];for(const id of buttons)$(id).classList.toggle('active',id===key);if(isFallback){angle=v.a*Math.PI/180;elev=v.e*Math.PI/180;zoom=v.z;center=v.c;drawFallback()}else{m.cameraTarget=v.target;m.cameraOrbit=v.orbit;m.fieldOfView='30deg'}}
for(const id of buttons)$(id).onclick=()=>view(id);
for(const key of ['dawn','day','sunset'])$(key).onclick=()=>{lighting=key;for(const k of ['dawn','day','sunset'])$(k).classList.toggle('active',k===key);m.environmentImage='lighting/'+key+'.hdr';m.exposure=key==='day'?1.05:1.12;if(hdOpen)$('hdStill').src='render-'+key+'.jpg';drawFallback()};
function doZoom(mult){closeHD();if(isFallback){zoom=Math.min(4,Math.max(.5,zoom/mult));drawFallback()}else if(loaded){const q=m.getCameraOrbit();m.cameraOrbit=q.theta+'rad '+q.phi+'rad '+Math.min(110,Math.max(5,q.radius*mult))+'m'}}
$('zoomIn').onclick=()=>doZoom(.8);$('zoomOut').onclick=()=>doZoom(1.25);
function closeHD(){if(!hdOpen)return;hdOpen=false;$('hdStill').hidden=true;$('hdMode').classList.remove('active');$(selectedPreset).classList.add('active');document.querySelector('.hint').textContent=isFallback?'Trascina per ruotare · Vista 3D schematica':'Trascina per ruotare · Pizzica per ingrandire'}
$('hdMode').onclick=()=>{hdOpen=!hdOpen;$('hdStill').src='render-'+lighting+'.jpg';$('hdStill').hidden=!hdOpen;$('hdMode').classList.toggle('active',hdOpen);for(const id of buttons)$(id).classList.toggle('active',!hdOpen&&id===selectedPreset);document.querySelector('.hint').textContent=hdOpen?'Render HD del rilievo originale · tocca per tornare alla vista live':isFallback?'Trascina per ruotare · Vista 3D schematica':'Trascina per ruotare · Pizzica per ingrandire'};
$('hdStill').onclick=()=>closeHD();
function setupFallback(){isFallback=true;m.hidden=true;fallback.hidden=false;progress.hidden=true;drawFallback();document.querySelector('.hint').textContent=hdOpen?'Render HD del rilievo originale · tocca per tornare alla vista live':'Trascina per ruotare · Vista 3D schematica';}
const ns='http://www.w3.org/2000/svg',sy=y=>13.22-y;
function el(tag,attrs={},text=''){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;return e}
function box(x,y,w,h,fill,stroke='none',sw=0){return el('rect',{x,y:sy(y+h),width:w,height:h,fill,stroke,'stroke-width':sw})}
function roomColor(name){if(name.startsWith('Bagno'))return '#dceee9';if(name.startsWith('Camera'))return '#e8f0f1';if(name==='Cucina'||name==='Salottino')return '#f6ead7';if(name==='Ripostiglio')return '#eeeadf';return '#f5efdf'}
function svgLabel(x,y,t,size=.23){return el('text',{x,y:sy(y),'font-size':size,'text-anchor':'middle','dominant-baseline':'middle',fill:'#59685e','pointer-events':'none'},t)}
const doorSymbols=[
 ['P0',6.36,.10,1.20,90,180],['P1',4.55,3.94,.80,90,180],['P2',4.55,5.50,.80,90,180],['P3',4.55,7.23,.80,90,180],
 ['P4',4.94,9.14,.80,0,90],['P5',6.51,7.64,.80,90,0],['P6',9.68,9.22,.80,0,90],['P7',11.52,9.07,.80,0,270],
 ['P8',10.63,5.58,.80,90,0],['P9',10.48,3.78,.80,180,270]
];
const windowSymbols=[['F0',4.95,0,1.16,false,-.20],['F1',0,3.43,1.16,true,-.20],['F2',0,6.03,.70,true,-.20],['F3',0,7.78,1.16,true,-.20],['F4',6.31,13.22,1.16,false,.20],['F5',13.99,7.21,1.16,true,.20],['F6',13.99,5.50,.70,true,.20],['PF1',9.71,13.22,1.32,false,.20],['PF2',11.10,0,1.32,false,-.20],['PF3',1.47,13.22,1.32,false,.20]];
const originalAreas={'Camera A':24.3,'Bagno 1':7.1,'Camera B':27.5,'Camera C':18.1,'Salottino':18.8,'Cucina':7.0,'Bagno 2':6.6,'Camera D':19.5,'Ripostiglio':5.5};
const fmt=v=>v.toFixed(2).replace('.',',');
function line(x1,y1,x2,y2,c='#788d96',sw=.025,dash=null){let a=el('line',{x1,y1:sy(y1),x2,y2:sy(y2),stroke:c,'stroke-width':sw,'pointer-events':'none'});if(dash)a.setAttribute('stroke-dasharray',dash);return a}
function planText(x,y,text,size=.30,c='#21343f',bold=false,rotate=0){const t=svgLabel(x,y,text,size);t.setAttribute('fill',c);if(bold)t.setAttribute('font-weight','700');if(rotate)t.setAttribute('transform','rotate('+rotate+' '+x+' '+sy(y)+')');return t}
function dimension(x1,y1,x2,y2,txt,offset=.13){const vert=Math.abs(x1-x2)<.01;plan.append(line(x1,y1,x2,y2,'#70838b',.018));if(vert){for(const y of [y1,y2])plan.append(line(x1-.12,y,x1+.12,y,'#70838b',.018))}else for(const x of [x1,x2])plan.append(line(x,y1-.12,x,y1+.12,'#70838b',.018));const t=planText((x1+x2)/2+(vert?offset:0),(y1+y2)/2+(vert?0:offset),txt,.21,'#58707e',false,vert?-90:0);t.setAttribute('paint-order','stroke');t.setAttribute('stroke','#faf9f5');t.setAttribute('stroke-width','.055');plan.append(t)}
function drawPlan(){
 plan.replaceChildren();plan.append(el('rect',{x:-1.1,y:-1.02,width:16.3,height:15.55,fill:'#faf9f5'}));
 for(const [name,x,y,w,h] of rooms)plan.append(box(x,y,w,h,roomColor(name)));
 plan.append(box(9.55,3.93,.93,.83,'#f5efdf'));
 if(walls.some(r=>r.removed||r.changed||r.new))for(const r of measureRows)if(r.path)plan.append(el('path',{d:r.path,fill:r.fill,'pointer-events':'none'}));
 plan.append(box(6.56,.04,2.79,4.52,'#eeefeb'));
 for(const [x,w] of [[6.65,1.23],[8.02,1.24]]){plan.append(box(x,1.3,w,2.24,'#e1e3df'));for(let i=0;i<9;i++)plan.append(line(x,1.3+i*.28,x+w,1.3+i*.28,'#8e9795',.022))}
 plan.append(box(6.65,3.54,2.61,.91,'#d7dad4'));plan.append(box(6.65,.10,1.23,1.20,'#d7dad4'));plan.append(box(8.02,.10,1.24,1.20,'#d7dad4'));
 plan.append(line(7.27,1.45,7.27,3.46,'#58707e',.025),line(7.27,3.46,7.20,3.30,'#58707e',.025),line(7.27,3.46,7.34,3.30,'#58707e',.025),line(8.64,3.46,8.64,1.45,'#58707e',.025),line(8.64,1.45,8.57,1.61,'#58707e',.025),line(8.64,1.45,8.71,1.61,'#58707e',.025));
 plan.append(planText(7.96,4.05,'VANO SCALA',.25,'#21343f',true),planText(7,14.04,'STRADA',.24,'#58707e',true),planText(7,-.72,'GIARDINO',.24,'#758568',true),planText(7.95,.72,'INGRESSO',.25,'#17749a',true));
 for(const r of walls){if(r.removed||r.type==='door'||r.type==='window')continue;
  const col=r.id===selection?'#d88734':r.new?'#368361':r.changed?'#609877':'#34454c';
  const g=el('g',{'data-id':r.id,role:'button','aria-label':r.locked?'Elemento protetto': 'Parete '+r.id});
  g.append(box(r.x,r.y,r.w,r.h,col,r.id===selection?'#b3611e':'none',.04));
  if(!r.locked||r.type==='wall'){let pad=.07;g.append(box(r.x-pad,r.y-pad,r.w+2*pad,r.h+2*pad,'transparent'))}
  g.style.cursor=r.locked?'not-allowed':'pointer';g.addEventListener('click',event=>{if(mode==='add')return;event.stopPropagation();if(mode==='door'||mode==='window'){addOpening(r,planPoint(event.clientX,event.clientY));return}select(r.id)});plan.append(g)
 }
 for(const [id,x,y,w,vertical,depth] of windowSymbols){
  const win=walls.find(r=>r.type==='window'&&r.id.startsWith(id+' ')&&!r.removed);const c='#17749a';if(!win)continue;if(vertical){const xx=x+depth/2;plan.append(box(Math.min(x,x+depth)-.025,y,Math.abs(depth)+.05,w,'#faf9f5'),line(xx-.035,y,xx-.035,y+w,c,.035),line(xx+.035,y,xx+.035,y+w,c,.035),line(x,y,x+depth,y,c,.024),line(x,y+w,x+depth,y+w,c,.024));if(showQuotes)plan.append(planText(x+(depth<0?.21:-.21),y+w/2,id+' '+fmt(w),.18,c,true,-90))}
  else{const yy=y+depth/2;plan.append(box(x,Math.min(y,y+depth)-.025,w,Math.abs(depth)+.05,'#faf9f5'),line(x,yy-.035,x+w,yy-.035,c,.035),line(x,yy+.035,x+w,yy+.035,c,.035),line(x,y,x,y+depth,c,.024),line(x+w,y,x+w,y+depth,c,.024));if(showQuotes)plan.append(planText(x+w/2,y+(depth>0?-.18:.18),id+' '+fmt(w),.18,c,true))}
  const hit=vertical?box(Math.min(x,x+depth)-.08,y,Math.abs(depth)+.16,w,'transparent'):box(x,Math.min(y,y+depth)-.08,w,Math.abs(depth)+.16,'transparent');hit.setAttribute('role','button');hit.setAttribute('aria-label','Finestra '+id);hit.style.cursor='pointer';hit.addEventListener('click',ev=>{if(mode!=='select')return;ev.stopPropagation();select(win.id)});plan.append(hit);

 }
 for(const [id,x,y,w,closed,opened] of doorSymbols){const r=walls.find(r=>r.type==='door'&&r.id.startsWith(id+' ')&&!r.removed);if(!r)continue;const a=closed*Math.PI/180,b=opened*Math.PI/180;const sx=x+w*Math.cos(a),syy=y+w*Math.sin(a),ex=x+w*Math.cos(b),ey=y+w*Math.sin(b);const sweep=(opened-closed)>0?0:1;const g=el('g',{'data-id':r.id,role:'button','aria-label':'Porta '+id});const c=selection?.startsWith(id+' ')?'#d88734':'#74868c';
  g.append(el('path',{d:'M '+sx+' '+sy(syy)+' A '+w+' '+w+' 0 0 '+sweep+' '+ex+' '+sy(ey),stroke:c,'stroke-width':.025,fill:'none'}),line(x,y,ex,ey,c,.04),el('circle',{cx:x,cy:sy(y),r:.035,fill:c}),el('path',{d:'M '+sx+' '+sy(syy)+' A '+w+' '+w+' 0 0 '+sweep+' '+ex+' '+sy(ey)+' L '+x+' '+sy(y)+' Z',fill:'transparent'}));g.addEventListener('click',event=>{if(mode==='add')return;event.stopPropagation();select(r.id)});g.style.cursor=r.locked?'not-allowed':'pointer';plan.append(g);
  if(showQuotes)plan.append(planText((x+sx)/2+(Math.abs(x-sx)<.02?.15:0),(y+syy)/2+(Math.abs(y-syy)<.02?.14:0),id+' '+fmt(w),.18,c,false,Math.abs(x-sx)<.02?-90:0))
 }
 for(const r of walls)if(r.opening&&!r.removed)drawOpeningSymbol(r);
 const edited=walls.some(r=>r.removed||r.changed||r.new);
 if(!edited){
  for(const [name,x,y,w,h] of rooms){const cx=x+w/2,cy=y+h/2;
   if(name==='Corridoio'){plan.append(planText(cx-.18,cy-1.6,'CORRIDOIO',.30,'#21343f',true,-90));if(showQuotes)plan.append(planText(cx+.20,cy+.75,'≈ 8,90 m · larg. 1,66 m',.21,'#65767d',false,-90));continue}
   if(name==='Dis. 1'){plan.append(planText(cx,cy+.23,'DISIMPEGNO 1',.27,'#21343f',true));if(showQuotes)plan.append(planText(cx,cy-.12,'4,12 × 2,18 m',.21,'#65767d'));continue}
   if(name==='Dis. 2'){plan.append(planText(cx,cy,'DIS. 2 · 1,02 m',.23,'#21343f',true,-90));continue}
   plan.append(planText(cx,cy+.24,name,.30,'#21343f',true));if(showQuotes){plan.append(planText(cx,cy-.09,fmt(w)+' × '+fmt(h)+' m',.23,'#21343f'));if(originalAreas[name])plan.append(planText(cx,cy-.39,'≈ '+originalAreas[name].toFixed(1).replace('.',',')+' m²',.22,'#17749a',true))}
  }
 }else{
  for(const r of measureRows){let t=r.name.replace('Corridoio + Dis. 1 + Dis. 2','Disimpegni');if(t.length>30)t=t.slice(0,27)+'…';const size=r.w<2.1?.23:.29;plan.append(planText(r.cx,r.cy+.14,t,size,'#21343f',true));if(showQuotes){plan.append(planText(r.cx,r.cy-.20,'≈ '+r.area.toFixed(1).replace('.',',')+' m²',.22,'#17749a',true));if(r.w>2&&r.h>1.3)plan.append(planText(r.cx,r.cy-.48,fmt(r.w)+' × '+fmt(r.h)+' m',.19,'#58707e'))}}
  if(showQuotes)for(const r of walls.filter(r=>!r.removed&&(r.new||r.changed||r.id===selection)&&r.type==='wall')){const horizontal=r.w>=r.h,len=fmt(Math.max(r.w,r.h))+' m';const t=planText(r.x+r.w/2+(horizontal?0:.18),r.y+r.h/2+(horizontal?.20:0),len,.23,'#26724d',true,horizontal?0:-90);t.setAttribute('paint-order','stroke');t.setAttribute('stroke','#faf9f5');t.setAttribute('stroke-width','.045');plan.append(t)}
 }
 if(showQuotes){for(const [a,b,t] of [[0,5.33,'5,33*'],[5.48,7.03,'1,55'],[7.18,13.22,'6,04']])dimension(-.53,a,-.53,b,t,-.03);for(const [a,b,t] of [[0,4.61,'4,61'],[4.76,6.75,'1,99'],[6.9,9.07,'2,17'],[9.22,13.22,'4,00*']])dimension(14.55,a,14.55,b,t,.02);dimension(4.70,13.68,13.99,13.68,'C + salottino ≈ 9,29 m*',.12);dimension(9.55,-.51,13.99,-.51,'4,44 m',-.09)}
 if(start)plan.append(el('circle',{cx:start[0],cy:sy(start[1]),r:.14,fill:'#ff8c26',stroke:'#fff','stroke-width':.025,'pointer-events':'none'}))
}

function planPoint(clientX,clientY){const pt=plan.createSVGPoint();pt.x=clientX;pt.y=clientY;const q=pt.matrixTransform(plan.getScreenCTM().inverse());return [Math.round(q.x*20)/20,Math.round((13.22-q.y)*20)/20]}
function nearestWall(axis,v,c){let best=v,dist=.32;
 for(const r of walls){if(r.removed||!['wall','pillar'].includes(r.type))continue;
  const cross=axis==='x'?[r.y,r.y+r.h]:[r.x,r.x+r.w];if(c<cross[0]-.10||c>cross[1]+.10)continue;
  const vals=axis==='x'?[r.x,r.x+r.w]:[r.y,r.y+r.h];for(const k of vals){if(Math.abs(k-v)<dist){best=k;dist=Math.abs(k-v)}}
 }
 return best;
}
function wallFromPoints(p,q){let [x0,y0]=p,[x1,y1]=q;const horizontal=Math.abs(x1-x0)>=Math.abs(y1-y0);if(horizontal){x0=nearestWall('x',x0,y0);x1=nearestWall('x',x1,y0);return {x:Math.min(x0,x1),y:y0-.075,w:Math.abs(x1-x0),h:.15}}else{y0=nearestWall('y',y0,x0);y1=nearestWall('y',y1,x0);return {x:x0-.075,y:Math.min(y0,y1),w:.15,h:Math.abs(y1-y0)}}}
function fitPoint(xy){if(xy[0]<-.35||xy[0]>14.34||xy[1]<-.35||xy[1]>13.57)return null;return [Math.max(0,Math.min(13.99,xy[0])),Math.max(0,Math.min(13.22,xy[1]))]}
function applyWallPoint(xy){
 if(showingOriginal||mode!=='add')return;
 xy=fitPoint(xy);if(!xy){$('selection').textContent='Punto fuori casa: tocca dentro la piantina o sul muro.';return}
 if(!start){start=xy;drawPlan();$('selection').textContent='1/2 · Primo punto fissato. Tocca ora il punto finale.';return}
 const r=wallFromPoints(start,xy);
 if(Math.max(r.w,r.h)<.25){$('selection').textContent='Il secondo punto è troppo vicino. Tocca più lontano.';return}
 state();const id='Nuova-'+Date.now();walls.push({...r,id,type:'wall',new:true,locked:false});setMode('select');select(id);updated('Parete creata · '+fmt(Math.max(r.w,r.h))+' m. Superfici aggiornate.');$('selection').textContent='✓ Parete creata: '+fmt(Math.max(r.w,r.h))+' m. Tocca + Parete per continuare.';
}
function drawPointerPreview(ev){if(mode!=='add'||!start)return;const xy=fitPoint(planPoint(ev.clientX,ev.clientY));if(!xy)return;const r=wallFromPoints(start,xy);let preview=plan.querySelector('#drawPreview');if(preview)preview.remove();preview=box(r.x,r.y,r.w,r.h,'#47946e','#1c7046',.018);preview.id='drawPreview';preview.setAttribute('pointer-events','none');preview.setAttribute('opacity','.75');plan.append(preview);const old=plan.querySelector('#drawLength');if(old)old.remove();const t=planText(r.x+r.w/2,r.y+r.h/2+.24,fmt(Math.max(r.w,r.h))+' m',.25,'#276647',true);t.id='drawLength';t.setAttribute('paint-order','stroke');t.setAttribute('stroke','#fff');t.setAttribute('stroke-width','.05');plan.append(t)}
let lastTouch=0,lastPointer=0;let dragStart=null;
plan.addEventListener('touchstart',ev=>{if(mode!=='add'||showingOriginal)return;ev.preventDefault();ev.stopPropagation();lastTouch=Date.now();const t=ev.changedTouches[0];dragStart=planPoint(t.clientX,t.clientY)},{passive:false,capture:true});
plan.addEventListener('touchend',ev=>{if(mode!=='add'||showingOriginal)return;ev.preventDefault();ev.stopPropagation();lastTouch=Date.now();const t=ev.changedTouches[0],end=planPoint(t.clientX,t.clientY);if(!start&&dragStart&&Math.hypot(dragStart[0]-end[0],dragStart[1]-end[1])>.35){applyWallPoint(dragStart);applyWallPoint(end)}else applyWallPoint(end);dragStart=null},{passive:false,capture:true});
plan.addEventListener('pointerdown',ev=>{if(mode!=='add'||showingOriginal||ev.pointerType==='touch')return;ev.preventDefault();ev.stopPropagation();dragStart=planPoint(ev.clientX,ev.clientY);try{plan.setPointerCapture(ev.pointerId)}catch(e){}},{capture:true});
plan.addEventListener('pointerup',ev=>{if(mode!=='add'||showingOriginal||ev.pointerType==='touch'||Date.now()-lastTouch<600)return;ev.preventDefault();ev.stopPropagation();let end=planPoint(ev.clientX,ev.clientY);if(!start&&dragStart&&Math.hypot(dragStart[0]-end[0],dragStart[1]-end[1])>.35){applyWallPoint(dragStart);applyWallPoint(end)}else applyWallPoint(end);dragStart=null;lastPointer=Date.now()},{capture:true});
plan.addEventListener('pointermove',drawPointerPreview);
plan.addEventListener('click',ev=>{if(mode==='add'||Date.now()-lastTouch<350||Date.now()-lastPointer<350){ev.preventDefault();ev.stopImmediatePropagation();if(mode==='add'&&Date.now()-lastTouch>=350&&Date.now()-lastPointer>=350)applyWallPoint(planPoint(ev.clientX,ev.clientY));return}},true);

function openingGroup(r){if(r.opening)return r.id;return r.id.split(' ')[0]}
function findOpening(r){if(r.opening)return {x:r.x,y:r.y,w:r.w,h:r.h,type:r.type,id:r.id,vertical:r.h>r.w};
 const id=openingGroup(r);
 if(r.type==='door'){const d=doorBarriers.find(x=>x[0]===id);if(!d)return null;return {x:d[1],y:d[2],w:d[3],h:d[4],type:'door',id}}
 const d=windowSymbols.find(x=>x[0]===id);if(!d)return null;const [key,x,y,w,vertical,depth]=d;return vertical?{x:Math.min(x,x+depth),y,w:Math.abs(depth),h:w,type:'window',id:key}:{x,y:Math.min(y,y+depth),w,h:Math.abs(depth),type:'window',id:key}}
function addOpening(r,point){
 if(showingOriginal||!['door','window'].includes(mode))return;
 if(!r||r.removed||r.type!=='wall'){ $('selection').textContent='Tocca un tratto di parete, non un pilastro o un serramento.';return }
 const width=Number($('openingWidth').value)/100;const horizontal=r.w>=r.h,len=horizontal?r.w:r.h;
 if(!Number.isFinite(width)||width<.4||width>2.2||len<width+.15){$('selection').textContent='L’apertura non entra in questo tratto. Riduci la larghezza o scegli un altro muro.';return}
 const a=horizontal?r.x:r.y,b=a+len;let c=(horizontal?point[0]:point[1])-width/2;c=Math.max(a+.07,Math.min(b-width-.07,c));
 const id='Apertura-'+Date.now(),kind=mode;
 const op=horizontal?{x:c,y:r.y,w:width,h:r.h}:{x:r.x,y:c,w:r.w,h:width};
 state();r.removed=true;
 if(c-a>.035)walls.push({id:id+'-1',x:r.x,y:r.y,w:horizontal?c-a:r.w,h:horizontal?r.h:c-a,type:'wall',new:true,locked:r.locked});
 if(b-c-width>.035)walls.push({id:id+'-2',x:horizontal?c+width:r.x,y:horizontal?r.y:c+width,w:horizontal?b-c-width:r.w,h:horizontal?r.h:b-c-width,type:'wall',new:true,locked:r.locked});
 walls.push({...op,id,opening:true,type:kind,new:true,locked:false,vertical:!horizontal});
 setMode('select');select(id);updated((kind==='door'?'Porta':'Finestra')+' inserita · '+fmt(width)+' m.');$('selection').textContent='✓ '+(kind==='door'?'Porta':'Finestra')+' inserita. Le superfici sono aggiornate.';
}
function removeOpening(r,close=false){
 let op=findOpening(r);if(!op)return;
 const id=openingGroup(r);state();for(const a of walls)if(a.type===r.type&&openingGroup(a)===id)a.removed=true;
 if(close)walls.push({id:'Chiusura-'+Date.now(),x:op.x,y:op.y,w:op.w,h:op.h,type:'wall',new:true,locked:false});
 select(null);updated(close?'Vano chiuso con una nuova parete.':'Serramento rimosso; il vano rimane aperto.');
}
function drawOpeningSymbol(r){
 const x=r.x,y=r.y,w=r.w,h=r.h,vertical=r.vertical??h>w,id=r.id,c=r.id===selection?'#d88734':'#17749a',g=el('g',{'data-id':id,role:'button','aria-label':r.type==='door'?'Nuova porta':'Nuova finestra'});
 g.append(box(x,y,w,h,'#faf9f5'));const len=vertical?h:w;
 if(r.type==='window'){if(vertical){g.append(line(x+w*.35,y,x+w*.35,y+h,c,.035),line(x+w*.65,y,x+w*.65,y+h,c,.035))}else g.append(line(x,y+h*.35,x+w,y+h*.35,c,.035),line(x,y+h*.65,x+w,y+h*.65,c,.035))}
 else{const [hx,hy]=vertical?[x+w/2,y]:[x,y+h/2];const [sx,yy]=vertical?[hx,hy+len]:[hx+len,hy];const [ex,ey]=vertical?[hx-len,hy]:[hx,hy+len];g.append(el('path',{d:'M '+sx+' '+sy(yy)+' A '+len+' '+len+' 0 0 0 '+ex+' '+sy(ey)+' L '+hx+' '+sy(hy)+' Z',fill:'transparent',stroke:'#74868c','stroke-width':.025}),line(hx,hy,ex,ey,'#74868c',.04))}
 g.append(box(x-.06,y-.06,w+.12,h+.12,'transparent'));g.addEventListener('click',ev=>{if(mode!=='select')return;ev.stopPropagation();select(r.id)});plan.append(g);if(showQuotes)plan.append(planText(x+w/2+(vertical?.16:0),y+h/2+(vertical?0:.18),fmt(len)+' m',.18,c,true,vertical?-90:0));
}

function state(){history.push(copy(walls));if(history.length>50)history.shift()}
function select(id){selection=id;drawPlan();const r=walls.find(w=>w.id===id&&!w.removed);const aperture=r&&['door','window'].includes(r.type);const editable=r&&(!r.locked||aperture);
 $('fields').hidden=true;$('quickActions').hidden=showingOriginal||!editable;$('editMeasures').hidden=!r||aperture;$('closeOpening').hidden=!aperture;$('remove').textContent=aperture?'Rimuovi serramento':'Rimuovi parete';
 $('selection').textContent=!r?'Tocca una parete o un serramento.':aperture?(r.type==='door'?'Porta':'Finestra')+' · '+openingGroup(r):r.locked?'Elemento protetto. Puoi progettare un’apertura, da verificare con un tecnico.':('Parete · '+fmt(Math.max(r.w,r.h))+' m');
 if(editable&&!aperture){for(const k of ['x','y','w','h'])$(k).value=r[k];$('apply').disabled=false}
}
function setMode(v){if(showingOriginal&&v!=='select'){status('Torna alla variante per apportare modifiche.');return}mode=v;start=null;selection=null;plan.classList.toggle('drawing',v==='add');
 for(const [id,key] of [['selectMode','select'],['addMode','add'],['doorMode','door'],['windowMode','window']])$(id).classList.toggle('active',v===key);
 $('openingTools').hidden=!['door','window'].includes(v);if(v==='door')$('openingWidth').value=80;if(v==='window')$('openingWidth').value=116;
 select(null);if(v==='add')$('selection').textContent='Tocca il punto iniziale e quello finale del muro, oppure trascina.';if(['door','window'].includes(v))$('selection').textContent='Tocca la parete nel punto in cui inserire '+(v==='door'?'la porta.':'la finestra.')}
 $('selectMode').onclick=()=>setMode('select');$('addMode').onclick=()=>setMode('add');$('doorMode').onclick=()=>setMode('door');$('windowMode').onclick=()=>setMode('window');
plan.addEventListener('click',e=>{if(showingOriginal)return;if(mode==='select')select(null)});
$('editMeasures').onclick=()=>{$('fields').hidden=!$('fields').hidden;if(!$('fields').hidden)$('fields').scrollIntoView({block:'nearest',behavior:'smooth'})};
$('apply').onclick=()=>{const r=walls.find(w=>w.id===selection&&!w.removed&&!w.locked);if(!r||r.type==='door')return;const v=Object.fromEntries(['x','y','w','h'].map(k=>[k,Number($(k).value)]));if(Object.values(v).some(n=>!Number.isFinite(n))||v.w<.04||v.h<.04||v.x<-.2||v.y<-.2||v.x+v.w>14.2||v.y+v.h>13.43){status('Controlla le dimensioni: il muro deve rimanere entro la casa.');return}state();Object.assign(r,v,{changed:true});select(r.id);updated('Parete aggiornata.')}
$('remove').onclick=()=>{const r=walls.find(w=>w.id===selection&&!w.removed);if(!r||showingOriginal)return;if(['door','window'].includes(r.type)){removeOpening(r);return}if(r.locked)return;state();r.removed=true;select(null);updated('Parete rimossa dalla variante.')};
$('closeOpening').onclick=()=>{const r=walls.find(w=>w.id===selection&&!w.removed);if(r&&['door','window'].includes(r.type)&&!showingOriginal)removeOpening(r,true)};
$('undo').onclick=()=>{if(!history.length)return;walls=history.pop();select(null);updated('Ultima modifica annullata.')}
$('reset').onclick=()=>{if(!original.length)return;state();walls=copy(original);select(null);updated('Rilievo originale ripristinato.')}
function status(t){$('editorStatus').textContent=t}
function updateLabels(){if(showingOriginal){$('variantLabel').textContent='Rilievo originale · protetto';return}const n=walls.filter(w=>w.removed||w.changed||w.new).length;$('variantLabel').textContent=n?('Variante · '+n+' modifiche'):'Rilievo originale'}
function storeVariants(){try{return JSON.parse(localStorage.getItem('house-variants-v1')||'{}')}catch(e){return {}}}
function refreshVariants(){const s=$('variants');s.replaceChildren(new Option('Apri una variante salvata',''));for(const n of Object.keys(storeVariants()))s.append(new Option(n,n))}
$('save').onclick=()=>{const n=$('variantName').value.trim();if(!n){status('Inserisci un nome per la variante.');return}try{const all=storeVariants();all[n]=copy(walls);localStorage.setItem('house-variants-v1',JSON.stringify(all));refreshVariants();status('Variante salvata su questo dispositivo.')}catch(e){status('Salvataggio locale non disponibile. Scarica il GLB.')}};
$('variants').onchange=()=>{const name=$('variants').value;if(!name)return;const data=storeVariants()[name];if(Array.isArray(data)){state();walls=copy(data);select(null);updated('Variante aperta: '+name)}};
function makeBlob(){if(!glbData)return null;const j=copy(glbData),base=glbData.nodes.findIndex(n=>n.name==='Muratura.005'),template=original.find(x=>x.id==='Muratura.005'),remove=new Set();
 const materialIndex=name=>j.materials.findIndex(m=>m.name===name);
 function cube(name,x,y,w,h,z0,z1,material=null){
  if(w<=.001||h<=.001||z1-z0<=.001)return;
  const node=copy(j.nodes[base]);node.name=name;const sx=w/template.w,sz=h/template.h,sy=(z1-z0)/1.81;
  node.scale=[sx,sy,sz];node.translation=[x-template.x*sx,z0+.03*sy,-y+template.y*sz];
  if(material){const mi=materialIndex(material);if(mi>=0){const mesh=copy(j.meshes[node.mesh]);mesh.name=name;for(const p of mesh.primitives)p.material=mi;j.meshes.push(mesh);node.mesh=j.meshes.length-1}}
  j.nodes.push(node);j.scenes[j.scene].nodes.push(j.nodes.length-1)
 }
 function opening3d(r){
  const v=r.vertical??r.h>r.w,depth=v?r.w:r.h,len=v?r.h:r.w,x=r.x,y=r.y;
  if(r.type==='window'){
   cube(r.id+' parapetto',x,y,r.w,r.h,0,.76);
   if(v){cube(r.id+' telaio A',x,y,.06,.05,.76,1.78,'Infissi antracite');cube(r.id+' telaio B',x,y+len-.05,.06,.05,.76,1.78,'Infissi antracite');cube(r.id+' vetro',x+depth/2-.012,y+.05,.024,len-.10,.76,1.78,'Vetro azzurro')}
   else{cube(r.id+' telaio A',x,y,.05,.06,.76,1.78,'Infissi antracite');cube(r.id+' telaio B',x+len-.05,y,.05,.06,.76,1.78,'Infissi antracite');cube(r.id+' vetro',x+.05,y+depth/2-.012,len-.10,.024,.76,1.78,'Vetro azzurro')}
  }else{
   if(v){cube(r.id+' stipite A',x,y,depth,.045,0,1.78,'Rovere naturale');cube(r.id+' stipite B',x,y+len-.045,depth,.045,0,1.78,'Rovere naturale');cube(r.id+' anta',x-len+.065,y+.025,len-.065,.042,0,1.72,'Rovere naturale')}
   else{cube(r.id+' stipite A',x,y,.045,depth,0,1.78,'Rovere naturale');cube(r.id+' stipite B',x+len-.045,y,.045,depth,0,1.78,'Rovere naturale');cube(r.id+' anta',x+.025,y+depth,len*.0+.042,len-.065,0,1.72,'Rovere naturale')}
  }
 }
 for(const r of walls){const idx=nodeMap.get(r.id);if(r.removed){if(idx!==undefined)remove.add(idx);if(r.opening&&r.type==='window')cube(r.id+' parapetto conservato',r.x,r.y,r.w,r.h,0,.76);continue}
 if(r.opening){opening3d(r);continue}
 if(r.new){cube(r.id,r.x,r.y,r.w,r.h,-.03,1.78)}
 else if(r.changed&&idx!==undefined){const src=original.find(x=>x.id===r.id);if(!src)continue;const sx=r.w/src.w,sz=r.h/src.h;j.nodes[idx].scale=[sx,1,sz];j.nodes[idx].translation=[r.x-src.x*sx,0,-r.y+src.y*sz]}}
 j.scenes[j.scene].nodes=j.scenes[j.scene].nodes.filter(i=>!remove.has(i));const enc=new TextEncoder().encode(JSON.stringify(j)),pad=(4-enc.length%4)%4,sz=enc.length+pad,total=20+sz+8+glbBin.byteLength,head=new ArrayBuffer(20),d=new DataView(head);d.setUint32(0,0x46546c67,true);d.setUint32(4,2,true);d.setUint32(8,total,true);d.setUint32(12,sz,true);d.setUint32(16,0x4e4f534a,true);const binHead=new ArrayBuffer(8),b=new DataView(binHead);b.setUint32(0,glbBin.byteLength,true);b.setUint32(4,0x004e4942,true);return new Blob([head,enc,new Uint8Array(pad).fill(32),binHead,glbBin],{type:'model/gltf-binary'})}
let timer;function updated(t){closeHD();updateLabels();recalc();drawPlan();status(t);if(!showingOriginal){working=copy(walls);try{localStorage.setItem('house-working-v1',JSON.stringify(working))}catch(e){}}if(isFallback){drawFallback()}else{clearTimeout(timer);timer=setTimeout(()=>{const b=makeBlob();if(!b)return;const prev=blobUrl;blobUrl=URL.createObjectURL(b);m.src=blobUrl;if(prev)setTimeout(()=>URL.revokeObjectURL(prev),2000)},250)}}
$('export').onclick=()=>{const b=makeBlob();if(!b){status('Attendi il caricamento del modello.');return}const a=document.createElement('a'),u=URL.createObjectURL(b);a.href=u;a.download=($('variantName').value.trim()||'Casa-variante')+'.glb';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);status('File 3D preparato.')}
const palette={wood:'#cfaa81',bath:'#bfd3ca',kitchen:'#c6b194',stone:'#dad0b9',wall:'#dfd9cb',cap:'#48504e',grass:'#7b985d',road:'#646a65'};
const textureImages={};for(const key of ['wood','living','stone','storage','bath','kitchen','grass','road','path']){let im=new Image();im.src='textures/'+key+'.jpg';im.onload=()=>drawFallback();textureImages[key]=im}
function drawFallback(force=false){if(!isFallback&&!force)return;const rect=force?m.getBoundingClientRect():fallback.getBoundingClientRect();if(!rect.width)return;const dpr=Math.min(devicePixelRatio||1,2);fallback.width=rect.width*dpr;fallback.height=rect.height*dpr;const ctx=fallback.getContext('2d');ctx.scale(dpr,dpr);const W=rect.width,H=rect.height;const scale=Math.min(W/33,H/36)*zoom;
 const ca=Math.cos(angle),sa=Math.sin(angle),ce=Math.cos(elev),se=Math.sin(elev);
 function project(x,y,z){x-=center[0];y-=center[1];const hx=x*ca-y*sa,depth=x*sa+y*ca;return [W/2+hx*scale,H/2-depth*ce*scale-z*se*scale,depth*se-z*ce]}
 let faces=[];function ground(x,y,w,h,z,color,texture=null){const p=[project(x,y,z),project(x+w,y,z),project(x+w,y+h,z),project(x,y+h,z)];ctx.beginPath();p.forEach((v,i)=>i?ctx.lineTo(v[0],v[1]):ctx.moveTo(v[0],v[1]));ctx.closePath();ctx.fillStyle=color;ctx.fill();if(texture&&textureImages[texture]?.complete&&textureImages[texture].naturalWidth){ctx.save();ctx.clip();const q=project(0,0,z),px=project(1,0,z),py=project(0,1,z);ctx.transform(px[0]-q[0],px[1]-q[1],py[0]-q[0],py[1]-q[1],q[0],q[1]);const pat=ctx.createPattern(textureImages[texture],'repeat');if(pat?.setTransform){pat.setTransform(new DOMMatrix().scale(3/1024,3/1024));ctx.fillStyle=pat;ctx.globalAlpha=.6;ctx.fillRect(x,y,w,h)}ctx.restore()}}
 ground(-8,-12,31,37,-.31,'#8e9b71','grass');
 function addTree(x,y,sz,muted=false){const stem=project(x,y,.4*sz);const crown=project(x,y,1.30*sz);faces.push({tree:true,stem,crown,r:sz*.72*scale,d:crown[2],muted})}
 for(const [x,y,z] of [[1.55,-8.6,1.22],[12.3,-8.8,1.18],[12.25,-3,.95],[1.6,-3.15,.88]])addTree(x,y,z);
 for(const [x,y,z] of [[-4.1,-7,.95],[-5.3,10.6,.85],[17.9,-7.3,1],[20,10.7,.9],[5.4,22,.82],[16.4,22.2,.92]])addTree(x,y,z,true);
 function addBox(x,y,w,h,z0,z1,top,side){const p=[[x,y,z0],[x+w,y,z0],[x+w,y+h,z0],[x,y+h,z0],[x,y,z1],[x+w,y,z1],[x+w,y+h,z1],[x,y+h,z1]].map(v=>project(...v));for(const [ids,color] of [[[0,1,5,4],side],[[1,2,6,5],side],[[2,3,7,6],side],[[3,0,4,7],side],[[4,5,6,7],top]]){const ps=ids.map(i=>p[i]);const texture=ids[0]===4?Object.keys(palette).find(k=>palette[k]===top&&textureImages[k]):null;faces.push({p:ps,c:color,d:ps.reduce((s,v)=>s+v[2],0)/4,texture,z:z1,x,y,w,h})}}
 for(const [x,y,w,h,z] of [[-6.3,1.3,3.8,5.3,2.1],[16.6,4,3.7,5.3,2.25],[-2.7,20.2,5.3,3.5,2.25],[8.4,20.5,4.8,3.5,2]]){addBox(x,y,w,h,-.19,z,'#c3b9a7','#cfc8ba');addBox(x+.12,y+.12,w-.24,h-.24,z,z+.43,'#999a8d','#b0b0a1')}addBox(-5.8,14.3,4.2,4.25,-.21,-.18,'#b0b4b1','#b0b4b1');addBox(15.6,14.3,4.7,4.25,-.21,-.18,'#b0b4b1','#b0b4b1');
 addBox(-.3,-10.9,14.59,10.7,-.22,-.13,palette.grass,'#657c50');addBox(-1.6,14.3,17.2,4.25,-.22,-.18,palette.road,'#4e5854');addBox(-.3,13.43,14.59,.87,-.22,-.09,'#dad0ba','#a79d88');
 for(let i=0;i<10;i++)addBox(6.73,-10.25+i*.99,1.35,.66,-.13,-.04,'#d7cdb5','#a79c86');
 for(const [name,x,y,w,h] of rooms){addBox(x,y,w,h,-.16,0,name.startsWith('Bagno')?palette.bath:name==='Cucina'?palette.kitchen:name.startsWith('Camera')||name==='Salottino'?palette.wood:palette.stone,'#b3a68e')}
 for(let i=0;i<9;i++){let z=i*.11;addBox(6.65,1.3+i*.25,1.23,.25,-.1,z,'#d4c7af','#aca28f');addBox(8.02,1.3+i*.25,1.24,.25,-.1,.88-z,'#d4c7af','#aca28f')}
 for(const r of walls){if(r.removed&&!(r.opening&&r.type==='window'))continue;const door=r.type==='door',win=r.type==='window';
 if(r.opening){if(win){addBox(r.x,r.y,r.w,r.h,0,.76,palette.cap,palette.wall);if(!r.removed)addBox(r.x+(r.vertical?r.w*.4:0),r.y+(r.vertical?0:r.h*.4),r.vertical?r.w*.2:r.w,r.vertical?r.h:r.h*.2,.76,1.78,'#8bb5bd','#b8d7d9')}
 else if(!r.removed){const vertical=r.vertical??r.h>r.w;if(vertical){addBox(r.x,r.y,r.w,.045,0,1.78,'#947654','#b49a7e');addBox(r.x,r.y+r.h-.045,r.w,.045,0,1.78,'#947654','#b49a7e');addBox(r.x-r.h+.065,r.y+.025,r.h-.065,.042,0,1.72,'#b08d68','#c1a17f')}else{addBox(r.x,r.y,.045,r.h,0,1.78,'#947654','#b49a7e');addBox(r.x+r.w-.045,r.y,.045,r.h,0,1.78,'#947654','#b49a7e');addBox(r.x+.025,r.y+r.h,.042,r.w-.065,0,1.72,'#b08d68','#c1a17f')}}continue}
 addBox(r.x,r.y,r.w,r.h,0,door?.85:win?.76:1.78,r.new?'#6aab87':r.changed?'#88ac90':win?'#83aab3':door?'#ba9872':palette.cap,door?'#b09a80':win?'#b2d2d3':palette.wall)}
 faces.sort((a,b)=>b.d-a.d);for(const f of faces){if(f.tree){ctx.save();const [x,y]=f.crown;ctx.strokeStyle='#7c6951';ctx.lineWidth=Math.max(1,f.r*.10);ctx.beginPath();ctx.moveTo(f.stem[0],f.stem[1]);ctx.lineTo(x,y);ctx.stroke();for(const [dx,dy,k,color] of [[0,0,1,'#426b36'],[-.45,.14,.64,'#638344'],[.46,.12,.66,'#73914e'],[-.12,-.38,.67,'#8ba95c'],[.18,.40,.57,'#53763b']]){const xx=x+dx*f.r,yy=y+dy*f.r;const grad=ctx.createRadialGradient(xx-f.r*.15,yy-f.r*.22,0,xx,yy,f.r*k);grad.addColorStop(0,f.muted?'#92a67f':'#9ab26b');grad.addColorStop(1,f.muted?'#70856a':color);ctx.beginPath();ctx.arc(xx,yy,f.r*k,0,Math.PI*2);ctx.fillStyle=grad;ctx.fill()}ctx.restore();continue}ctx.beginPath();for(let i=0;i<f.p.length;i++){const [x,y]=f.p[i];i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();ctx.fillStyle=f.c;ctx.fill();if(f.texture&&textureImages[f.texture]?.complete&&textureImages[f.texture].naturalWidth){ctx.save();ctx.clip();const p0=project(0,0,f.z),px=project(1,0,f.z),py=project(0,1,f.z);ctx.transform(px[0]-p0[0],px[1]-p0[1],py[0]-p0[0],py[1]-p0[1],p0[0],p0[1]);const pattern=ctx.createPattern(textureImages[f.texture],'repeat');if(pattern&&pattern.setTransform){const [tx,ty]=f.texture==='wood'?[2.1,1.24]:[2.4,2.4];pattern.setTransform(new DOMMatrix().scale(tx/1024,ty/1024));ctx.fillStyle=pattern;ctx.fillRect(f.x,f.y,f.w,f.h)}ctx.restore()}ctx.strokeStyle='rgba(40,50,42,.13)';ctx.lineWidth=.6;ctx.stroke()}
 if(lighting!=='day'){ctx.save();ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.13;ctx.fillStyle=lighting==='dawn'?'#ffd4a6':'#f6b176';ctx.fillRect(0,0,W,H);ctx.restore()}
}
let pointer=null;fallback.addEventListener('pointerdown',e=>{pointer={x:e.clientX,y:e.clientY};fallback.setPointerCapture(e.pointerId)});fallback.addEventListener('pointermove',e=>{if(!pointer)return;angle+=(e.clientX-pointer.x)*.012;elev=Math.max(.07,Math.min(1.42,elev+(e.clientY-pointer.y)*.009));pointer={x:e.clientX,y:e.clientY};drawFallback()});fallback.addEventListener('pointerup',()=>pointer=null);fallback.addEventListener('pointercancel',()=>pointer=null);fallback.addEventListener('wheel',e=>{e.preventDefault();doZoom(e.deltaY>0?1.12:.9)},{passive:false});new ResizeObserver(drawFallback).observe(fallback);
const doorBarriers=[
 ['P0',6.36,.1,.20,1.20],['P1',4.55,3.94,.15,.80],['P2',4.55,5.50,.15,.80],['P3',4.55,7.23,.15,.80],
 ['P4',4.94,8.99,.80,.15],['P5',6.36,7.64,.15,.80],['P6',9.54,9.07,1.10,.15],['P7',11.52,9.07,.80,.15],
 ['P8',10.48,5.58,.15,.80],['P9',9.53,3.78,1.28,.30]
];
let measureRows=[],netArea=0;
try{original=await fetch('walls.json').then(r=>r.json());for(const r of original){if(r.id.startsWith('P0 '))r.locked=true;if(['Muratura.018','Muratura.019','Muratura.023','Muratura.028'].includes(r.id))r.locked=true;if(['Muratura.031','Muratura.035','Muratura.039'].includes(r.id))r.locked=false}
 walls=copy(original);drawPlan();recalc();baselineRaster=netArea;try{const saved=JSON.parse(localStorage.getItem('house-working-v1')||'null');if(Array.isArray(saved)){walls=copy(saved);working=copy(saved)}}catch(e){}recalc();drawPlan();updateLabels();drawFallback();refreshVariants();
 const buffer=await fetch('casa.glb').then(r=>r.arrayBuffer()),d=new DataView(buffer),n=d.getUint32(12,true);
 glbData=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)));glbBin=buffer.slice(20+n+8);glbData.nodes.forEach((v,i)=>nodeMap.set(v.name,i));
}catch(e){status('Errore di caricamento dei dati: ricarica la pagina.');console.error(e)}

try{const gl=document.createElement('canvas').getContext('webgl2');if(!gl){setupFallback()}else{
 const live=await import('./three-live.js');
 m.addEventListener('load',()=>{progress.hidden=true;loaded=true;if(!blobUrl){view('overview');m.jumpCameraToGoal();if(walls.some(r=>r.new||r.changed||r.removed))updated('Variante precedente ripristinata.')}});m.addEventListener('progress',e=>{progress.textContent='Caricamento 3D… '+Math.round(e.detail.totalProgress*100)+'%'});m.addEventListener('error',setupFallback);
 live.installLiveViewer(m);
 setTimeout(()=>{if(!loaded)setupFallback()},18000);
}}catch(e){setupFallback()}

function recalc(){
 // Raster calculation at 5 cm, with intact door thresholds used as room boundaries.
 const step=.05,nx=Math.round(13.99/step),ny=Math.round(13.22/step),grid=new Uint8Array(nx*ny),blocked=new Uint8Array(nx*ny),physical=new Uint8Array(nx*ny);
 function fill(a,x,y,w,h){const x0=Math.max(0,Math.ceil(x/step-.5)),x1=Math.min(nx,Math.ceil((x+w)/step-.5)),y0=Math.max(0,Math.ceil(y/step-.5)),y1=Math.min(ny,Math.ceil((y+h)/step-.5));for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++)a[j*nx+i]=1}
 // Solid interior footprint follows the approved plan, less the stairwell void.
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const x=(i+.5)*step,y=(j+.5)*step;if(!(x>=6.56&&x<9.35&&y<4.56))grid[j*nx+i]=1}
 for(const r of walls){if((r.removed&&!(r.opening&&r.type==='window'))||r.type==='door'||(r.type==='window'&&!r.opening))continue;fill(physical,r.x,r.y,r.w,r.h)}
 blocked.set(physical);
 for(const [id,x,y,w,h] of doorBarriers){if(!walls.some(r=>r.type==='door'&&r.id.startsWith(id+' ')&&!r.removed))continue;fill(blocked,x,y,w,h)}
 for(const r of walls)if(r.opening&&r.type==='door'&&!r.removed)fill(blocked,r.x,r.y,r.w,r.h);
 const seen=new Int32Array(nx*ny),queue=new Int32Array(nx*ny);let k=0,rows=[];
 let count=0;for(let i=0;i<grid.length;i++)if(grid[i]&&!physical[i])count++;
 netArea=count*step*step;
 for(let a=0;a<grid.length;a++){if(seen[a]||!grid[a]||blocked[a])continue;k++;let tail=1,head=0;queue[0]=a;seen[a]=k;let minX=nx,minY=ny,maxX=0,maxY=0,sx=0,syy=0;while(head<tail){const z=queue[head++],x=z%nx,y=Math.floor(z/nx);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);sx+=x;syy+=y;for(const p of [x>0?z-1:-1,x<nx-1?z+1:-1,y>0?z-nx:-1,y<ny-1?z+nx:-1])if(p>=0&&!seen[p]&&grid[p]&&!blocked[p]){seen[p]=k;queue[tail++]=p}}
 if(tail*step*step<.35)continue;rows.push({id:k,area:tail*step*step,w:(maxX-minX+1)*step,h:(maxY-minY+1)*step,cx:(sx/tail+.5)*step,cy:(syy/tail+.5)*step,names:[]})}
 // Attribute room names from actual overlapping area, not only the old center.
 const byId=new Map(rows.map(r=>[r.id,r]));
 const overlap=new Map(rows.map(r=>[r.id,new Map()]));
 for(const [name,x,y,w,h] of rooms){
  const x0=Math.max(0,Math.ceil(x/step-.5)),x1=Math.min(nx,Math.ceil((x+w)/step-.5)),y0=Math.max(0,Math.ceil(y/step-.5)),y1=Math.min(ny,Math.ceil((y+h)/step-.5));
  const counts=new Map();
  for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){const id=seen[j*nx+i];if(byId.has(id))counts.set(id,(counts.get(id)||0)+1)}
  for(const [id,n] of counts){const r=byId.get(id),a=n*step*step;if(a>=.30&&(a>=1.0||a>=r.area*.45)){overlap.get(id).set(name,a)}}
 }
 for(const r of rows)r.names=[...overlap.get(r.id)].filter(([name,a])=>a>=Math.min(1.0,r.area*.25)).map(([name])=>name);
 rows.sort((a,b)=>a.cy-b.cy||a.cx-b.cx);
 const totals=new Map();for(const r of rows)if(r.names.length===1)totals.set(r.names[0],(totals.get(r.names[0])||0)+1);
 const seq=new Map();measureRows=rows.map((r,i)=>{let name=r.names.join(' + ')||'Nuovo ambiente '+(i+1);if(r.names.length===1&&totals.get(name)>1){const n=(seq.get(name)||0)+1;seq.set(name,n);name+=' '+n}return {...r,name}});
 // Build the region fill from exact grid runs so merged rooms share one color.
 const regionPaths=new Map(rows.map(r=>[r.id,[]]));
 for(let y=0;y<ny;y++){for(let x=0;x<nx;){const id=seen[y*nx+x],start=x;while(x<nx&&seen[y*nx+x]===id)x++;if(regionPaths.has(id))regionPaths.get(id).push('M'+(start*step).toFixed(2)+' '+(13.22-(y+1)*step).toFixed(2)+'h'+((x-start)*step).toFixed(2)+'v'+step+'h-'+((x-start)*step).toFixed(2)+'z')}}
 measureRows.forEach((r,i)=>{r.path=regionPaths.get(r.id)?.join('')||'';r.fill=['#e6f0f3','#e5ece4','#f4e7d0','#dceee9','#eae5f1','#f5efdf'][i%6]});
 if(baselineRaster!==null)netArea=161.2645+(netArea-baselineRaster);$('areaTop').textContent=Math.round(netArea)+' m²';const fmt=v=>v.toFixed(2).replace('.',',');$('measureSummary').textContent='Superficie interna stimata: '+fmt(netArea)+' m² · '+measureRows.length+' zone rilevate';const holder=$('measureGrid');holder.replaceChildren();for(const r of measureRows){const el=document.createElement('div');el.className='measurecard';const b=document.createElement('strong');b.textContent=r.name;el.append(b,document.createTextNode(fmt(r.area)+' m² · ingombro '+fmt(r.w)+' × '+fmt(r.h)+' m'));holder.append(el)}
}
$('pdf').onclick=async()=>{try{status('Preparazione del PDF…');if(!window.jspdf){await new Promise((ok,fail)=>{const s=document.createElement('script');s.src='jspdf.umd.min.js';s.onload=ok;s.onerror=fail;document.head.append(s)})}
 const {jsPDF}=window.jspdf;const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a3'}),name=showingOriginal?'Rilievo originale':$('variantName').value.trim()||'Variante casa e giardino';
 const cloned=plan.cloneNode(true);cloned.setAttribute('width','1630');cloned.setAttribute('height','1555');const svg=new XMLSerializer().serializeToString(cloned),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));let im=new Image();im.src=url;await im.decode();const pc=document.createElement('canvas');pc.width=2100;pc.height=Math.round(2100*15.55/16.3);const cx=pc.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,pc.width,pc.height);cx.drawImage(im,0,0,pc.width,pc.height);URL.revokeObjectURL(url);
 let image3d;if(!isFallback&&loaded){try{image3d=m.toDataURL('image/png')}catch(e){}}if(!image3d){if(isFallback)drawFallback();else drawFallback(true);image3d=fallback.toDataURL('image/png')}
 const fmt=x=>x.toFixed(2).replace('.',',');
 doc.setFillColor('#f6f4ef').rect(0,0,420,297,'F');doc.setTextColor('#263a30');doc.setFontSize(25);doc.text(name,15,20);doc.setFontSize(11);doc.setTextColor('#64756a');doc.text('Studio di distribuzione • superficie interna stimata '+fmt(netArea)+' m²',15,29);
 const img=new Image();img.src=image3d;await img.decode();let iw=186,ih=iw*img.height/img.width;if(ih>180){ih=180;iw=ih*img.width/img.height}doc.setFontSize(14);doc.text('Vista 3D della variante',15,42);const temp=document.createElement('canvas');temp.width=img.width;temp.height=img.height;const jctx=temp.getContext('2d');jctx.fillStyle='#f6f4ef';jctx.fillRect(0,0,img.width,img.height);jctx.drawImage(img,0,0);doc.addImage(temp.toDataURL('image/jpeg',.95),'JPEG',15+(186-iw)/2,48+(180-ih)/2,iw,ih);
 doc.text('Planimetria modificata',215,42);doc.addImage(pc.toDataURL('image/jpeg',.95),'JPEG',215,48,184,184*pc.height/pc.width);
 doc.setFontSize(9);doc.text('Ricostruzione indicativa da rilievo video; modifiche da sottoporre a verifica tecnica. Finiture illustrative.',15,283);
 doc.addPage();doc.setFillColor('#f6f4ef').rect(0,0,420,297,'F');doc.setTextColor('#263a30');doc.setFontSize(22);doc.text('Superfici e quote automatiche',15,22);doc.setFontSize(12);doc.text('Calcolo indicativo su griglia di 5 cm. Le misure di ingombro non sostituiscono le quote di rilievo.',15,31);let y=50;doc.setFontSize(13);doc.text('Ambiente',15,y);doc.text('Superficie',250,y);doc.text('Ingombro (m)',320,y);y+=10;doc.setFontSize(11);
 for(const row of measureRows){if(y>275){doc.addPage();y=20}doc.text(row.name.slice(0,85),15,y);doc.text(fmt(row.area)+' m²',250,y);doc.text(fmt(row.w)+' × '+fmt(row.h),320,y);y+=9}
 doc.setFontSize(13);doc.text('Totale interno stimato '+fmt(netArea)+' m²',15,y+9);doc.save(name.replace(/[^\w\s-]/g,'').trim()+' - planimetria.pdf');status('PDF della variante scaricato.');
 }catch(e){console.error(e);status('Non è stato possibile generare il PDF. Riprova dopo il caricamento.')}}; 

function toggleOriginal(flag){
 if(flag===showingOriginal)return;
 if(flag){working=copy(walls);walls=copy(original)}else walls=copy(working||original);
 showingOriginal=flag;start=null;mode='select';plan.classList.remove('drawing');select(null);
 $('showOriginal').classList.toggle('active',flag);$('showVariant').classList.toggle('active',!flag);
 for(const id of ['addMode','doorMode','windowMode','undo','reset','save','variants'])$(id).disabled=flag;
 $('selection').textContent=flag?'Rilievo originale protetto. Torna alla variante per modificare.':'Tocca una parete nella piantina.';
 updated(flag?'Originale visualizzato. La variante è conservata.':'Variante ripristinata, incluse le modifiche non nominate.');
}
$('showOriginal').onclick=()=>toggleOriginal(true);$('showVariant').onclick=()=>toggleOriginal(false);

$('quoteToggle').onclick=()=>{showQuotes=!showQuotes;$('quoteToggle').classList.toggle('active',showQuotes);drawPlan()};
$('planZoom').onclick=()=>{const z=plan.classList.toggle('zoomed');$('planZoom').textContent=z?'Riduci':'Ingrandisci';$('planZoom').classList.toggle('active',z)}

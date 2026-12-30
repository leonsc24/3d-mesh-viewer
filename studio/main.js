import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {ThreeMFLoader} from 'three/addons/loaders/3MFLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import JSZip from 'jszip';
import {GIFEncoder,quantize,applyPalette} from 'gifenc';
import {parse3MF} from './.upstream/src/lib/parse3MF.ts';
import {buildSceneFromPlate} from './.upstream/src/lib/glbBuilder.ts';

const $=id=>document.getElementById(id);
const view=$('view'), status=$('status'), panel=$('panel');
const scene=new THREE.Scene();
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
view.appendChild(renderer.domElement);
const ortho=new THREE.OrthographicCamera(-2,2,2,-2,.01,100);
const perspective=new THREE.PerspectiveCamera(35,1,.01,100);
let camera=ortho, controls=null, frameSize=3.4;
const hemi=new THREE.HemisphereLight(0xf3f7ff,0x8e98a6,1.5);
const key=new THREE.DirectionalLight(0xfff4e6,1.25), rim=new THREE.DirectionalLight(0xffffff,.45);
key.position.set(4,6,4); rim.position.set(-4,3,-5);
key.castShadow=true; key.shadow.mapSize.set(1024,1024);
Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.1,far:20});
key.shadow.bias=-.0002; key.shadow.normalBias=.015;
scene.add(hemi,key,rim,key.target);
const floor=new THREE.Mesh(new THREE.CircleGeometry(16,96),new THREE.MeshStandardMaterial({color:0x8190a3,roughness:1}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.015;floor.receiveShadow=true;scene.add(floor);
const pivot=new THREE.Group(),normalizer=new THREE.Group();
pivot.add(normalizer);scene.add(pivot);
let raw=null, originalMaterials=new Map(), previewMaterials=new Set(), parsed=null, originalFile=null, activeName='', format='', archive=null, archiveEntries=[], busy=false, exporting=false, cancelled=false, spinning=false, lastTime=0, archiveLib=null, destroyed=false;
const waitFrame=()=>new Promise(r=>requestAnimationFrame(r));
const extension=name=>name.split('.').pop().toLowerCase();
const allowed=name=>/\.(3mf|stl|obj|glb|fbx)$/i.test(name)&&!/(^|[\\/])__MACOSX([\\/]|$)/.test(name);
function setStatus(s,error=false){status.textContent=s;status.classList.toggle('error',error)}
function setBusy(v,message='',canCancel=false){busy=v;$('busy').hidden=!v;$('progress').textContent=message;$('cancel').hidden=!canCancel;$('open').disabled=v}
function fail(e){console.error(e);setStatus(e.message||String(e),true)}
function disposeMaterial(m){if(m) m.dispose()}
function disposeRaw(){
 for(const m of previewMaterials)disposeMaterial(m);previewMaterials.clear();
 if(raw){const geom=new Set(), mats=new Set(), textures=new Set();raw.traverse(o=>{if(o.isMesh){geom.add(o.geometry);const orig=originalMaterials.get(o)||o.material;for(const m of [].concat(orig)){mats.add(m);for(const v of Object.values(m||{}))if(v?.isTexture)textures.add(v)}}});normalizer.remove(raw);for(const x of geom)x?.dispose();for(const x of mats)x?.dispose();for(const x of textures)x?.dispose()}
 raw=null;originalMaterials.clear();
}
function setCamera(mode,keep=true){
 const old=camera, target=controls?.target.clone()||new THREE.Vector3(0,1,0), position=keep?old.position.clone():new THREE.Vector3(3,2.4,4.5);
 controls?.dispose();camera=mode==='perspective'?perspective:ortho;camera.position.copy(position);
 controls=new OrbitControls(camera,renderer.domElement);controls.target.copy(target);controls.enableDamping=true;controls.dampingFactor=.09;controls.minDistance=.05;controls.maxDistance=70;controls.enablePan=true;controls.update();resize();
}
function setProjection(aspect){
 perspective.aspect=aspect;perspective.updateProjectionMatrix();
 const h=frameSize/Math.min(1,aspect);ortho.left=-h*aspect/2;ortho.right=h*aspect/2;ortho.top=h/2;ortho.bottom=-h/2;ortho.updateProjectionMatrix();
}
function resize(){if(exporting||destroyed)return;const w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));renderer.setSize(w,h,false);setProjection(w/h)}
function fit(front=false){
 if(!raw)return;
 const box=new THREE.Box3().setFromObject(normalizer),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
 const radius=Math.max(size.length()/2,.01);frameSize=radius*2.45;const dir=front?new THREE.Vector3(0,.16,1):new THREE.Vector3(.65,.33,1);
 controls.target.copy(center);camera.position.copy(center).addScaledVector(dir.normalize(),radius/Math.sin(THREE.MathUtils.degToRad(17.5))*1.25);camera.zoom=1;camera.updateProjectionMatrix();controls.update();resize();
}
function applyLighting(){
 scene.background=new THREE.Color($('background').value);floor.material.color.set($('groundColor').value);floor.visible=$('floor').checked;
 hemi.intensity=+$('fill').value;key.intensity=+$('light').value;
 const a=THREE.MathUtils.degToRad(+$('azimuth').value);key.position.set(5*Math.sin(a),6,5*Math.cos(a));
 renderer.shadowMap.enabled=$('shadows').checked;
 if(raw)raw.traverse(o=>{if(o.isMesh){o.castShadow=$('shadows').checked;o.receiveShadow=$('shadows').checked}});
}
const presets={catalog:['#c7c7c7','#8190a3',1.25,1.5,45,true,false,.7],white:['#f5f5f5','#e6e9ed',1.2,1.65,45,true,false,.75],dark:['#20242b','#333b48',1.7,1.1,45,true,false,.65],neutral:['#8b919a','#666d79',1.1,1.8,25,false,false,.8]};
function preset(){const p=presets[$('preset').value];['background','groundColor','light','fill','azimuth'].forEach((id,i)=>$(id).value=p[i]);$('floor').checked=p[5];$('shadows').checked=p[6];$('roughness').value=p[7];applyLighting();applyStyle()}
function applyStyle(){
 if(!raw)return;for(const m of previewMaterials)disposeMaterial(m);previewMaterials.clear();
 const mode=$('style').value, rough=+$('roughness').value;
 for(const [o,orig] of originalMaterials){
  const transform=m=>{let p;
    if(mode==='original'){p=m.clone();if('roughness' in p)p.roughness=rough}
    else if(mode==='unlit'){p=new THREE.MeshBasicMaterial({color:m.color||0xffffff,map:m.map||null,vertexColors:!!m.vertexColors,side:m.side})}
    else if(mode==='wire'){p=new THREE.MeshBasicMaterial({color:0x30465c,wireframe:true})}
    else p=new THREE.MeshStandardMaterial({color:0xb5b7bb,roughness:rough,metalness:0});
    previewMaterials.add(p);return p};
  o.material=Array.isArray(orig)?orig.map(transform):transform(orig)
 }
}
function addModel(group,name,unitLabel){
 let count=0,meshes=0;group.traverse(o=>{if(o.isMesh&&o.geometry?.attributes?.position){const p=o.geometry.attributes.position;count+=(o.geometry.index?.count||p.count)/3;meshes++}});
 if(!count)throw Error('No renderable triangles found.');
 disposeRaw();raw=group;normalizer.scale.setScalar(1);normalizer.position.set(0,0,0);pivot.rotation.set(0,0,0);normalizer.add(raw);
 raw.traverse(o=>{if(o.isMesh)originalMaterials.set(o,o.material)});
 normalizer.updateWorldMatrix(true,true);
 const box=new THREE.Box3().setFromObject(raw),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),long=Math.max(size.x,size.y,size.z);
 if(!Number.isFinite(long)||long<=0){disposeRaw();throw Error('Invalid model bounds.')}
 const scale=2.5/long;normalizer.scale.setScalar(scale);normalizer.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);normalizer.updateMatrixWorld(true);
 $('fileName').textContent=name;
 $('details').textContent= Math.round(count).toLocaleString()+' triangles · '+meshes+' mesh groups · '+unitLabel;
 applyStyle();applyLighting();fit();setStatus(name+'\n'+$('details').textContent);updateButtons();
}
function zUpToY(group,scale=1){const g=new THREE.Group();group.rotation.x-=Math.PI/2;group.scale.multiplyScalar(scale);g.add(group);return g}
function setPalette(){const p=$('palette');p.replaceChildren();if(parsed)for(const f of parsed.filaments){const s=document.createElement('span');s.className='swatch';s.style.backgroundColor=f.currentColor;s.textContent=f.index;s.title='Filament '+f.index+' '+f.currentColor;p.append(s)}}
function plate(id){
 const p=parsed.plates.find(p=>p.id===Number(id));if(!p)throw Error('Plate missing.');
 const group=buildSceneFromPlate(p.meshChunks,parsed.filaments,{unitToMeters:parsed.unitToMeters,sourceUnit:parsed.sourceUnit,pivotMode:'original'});
 addModel(zUpToY(group),activeName+' · '+p.name,'3MF project colors · '+parsed.sourceUnit);
}
const units={micron:1e-6,millimeter:1e-3,centimeter:1e-2,inch:.0254,foot:.3048,meter:1};
async function parseModel(file){
 // Do not leave a previous model connected to a failed import's export metadata.
 disposeRaw();updateButtons();$('fileName').textContent='Opening '+file.name;$('details').textContent='';
 const ext=extension(file.name);activeName=file.name;format=ext;originalFile=ext==='3mf'?file:null;parsed=null;$('plateRow').hidden=true;$('palette').replaceChildren();
 const bytes=await file.arrayBuffer();let g;
 if(ext==='3mf'){
  $('progress').textContent='Reading 3MF package and color metadata…';await waitFrame();
  const zip=await JSZip.loadAsync(bytes);
  const names=Object.keys(zip.files).map(x=>x.toLowerCase());
  const slicer=names.some(n=>/metadata\/(project_settings\.config|model_settings\.config|slic3r_pe(?:_model)?\.config)$/.test(n))||names.filter(n=>n.endsWith('.model')).length>1;
  if(slicer){
   parsed=await parse3MF(bytes);if(!parsed.plates.length)throw Error('No build plates found in slicer project.');
   const select=$('plateSelect');select.replaceChildren();for(const p of parsed.plates)select.add(new Option(p.name||('Plate '+p.id),p.id));
   $('plateRow').hidden=parsed.plates.length<2;setPalette();plate(parsed.plates[0].id);return;
  }
  // Standards-based 3MF uses materials / texture resources; do not flatten them into filament slots.
  const model=Object.values(zip.files).find(f=>!f.dir&&/\.model$/i.test(f.name));
  if(!model)throw Error('3MF contains no model XML.');
  const xml=await model.async('text');
  if(/(?:paint_color|mmu_segmentation)\s*=/.test(xml))throw Error('Slicer paint detected without recognized project metadata. This profile needs a dedicated adapter; refusing a misleading uncolored preview.');
  const doc=new DOMParser().parseFromString(xml,'application/xml');const unit=doc.documentElement.getAttribute('unit')||'millimeter';
  if(!(unit in units))throw Error('Unknown 3MF unit: '+unit);
  g=zUpToY(new ThreeMFLoader().parse(bytes),units[unit]);addModel(g,file.name,'standard 3MF · '+unit);return;
 }
 if(ext==='stl'){
  const geometry=new STLLoader().parse(bytes);if(!geometry.attributes.normal)geometry.computeVertexNormals();
  g=zUpToY(new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:geometry.hasColors?0xffffff:0xa9b6c7,vertexColors:!!geometry.attributes.color,roughness:.75})),.001);
 }else if(ext==='obj'){g=new OBJLoader().parse(new TextDecoder().decode(bytes));}
 else if(ext==='glb'){g=await new Promise((resolve,reject)=>new GLTFLoader().parse(bytes,'',d=>resolve(d.scene),reject));}
 else if(ext==='fbx'){g=new FBXLoader().parse(bytes,'');}
 else throw Error('Unsupported model: '+ext);
 addModel(g,file.name,ext==='stl'?'STL · assumed millimeters':ext==='glb'?'GLB · meters':'source units (unverified)');
}
async function closeArchive(){if(archive?.close)try{await archive.close()}catch(e){console.warn(e)}archive=null;archiveEntries=[];$('archiveRow').hidden=true;$('archiveSelect').replaceChildren()}
async function openArchive(file){
 const ext=extension(file.name);$('progress').textContent='Inspecting '+ext.toUpperCase()+' archive…';await waitFrame();
 if(ext==='zip'){
  const zip=await JSZip.loadAsync(await file.arrayBuffer());archiveEntries=Object.values(zip.files).filter(e=>!e.dir&&allowed(e.name)).map(e=>({name:e.name,extract:async()=>new File([await e.async('arraybuffer')],e.name.split('/').pop())}));
 }else{
  if(!archiveLib){const url=new URL('./vendor/libarchive/libarchive.js',document.baseURI);const {Archive}=await import(url.href);Archive.init({workerUrl:new URL('./vendor/libarchive/worker-bundle.js',document.baseURI).href});archiveLib=Archive}
  archive=await archiveLib.open(file);const entries=await archive.getFilesArray();
  archiveEntries=entries.filter(e=>e.file&&allowed(e.file.name)).map(e=>({name:(e.path||'')+'/'+e.file.name,extract:async()=>{const f=typeof e.file.extract==='function'?await e.file.extract():e.file;return new File([f],e.file.name)}}));
 }
 if(!archiveEntries.length)throw Error('No supported models found in archive.');
 // Prefer a print project over duplicated standalone meshes, but keep every archive entry selectable.
 archiveEntries.sort((a,b)=>(extension(a.name)==='3mf'?0:1)-(extension(b.name)==='3mf'?0:1)||a.name.localeCompare(b.name));
 const select=$('archiveSelect');select.replaceChildren();archiveEntries.forEach((e,i)=>select.add(new Option(e.name,i)));$('archiveRow').hidden=false;
 await parseModel(await archiveEntries[0].extract());if(archiveEntries.length>1)panel.hidden=false;
}
async function runLoad(fn){if(busy)return;spinning=false;setBusy(true,'Opening model…');try{await waitFrame();await fn()}catch(e){fail(e)}finally{setBusy(false);updateButtons()}}
$('open').onclick=()=>$('file').click();$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)runLoad(async()=>{await closeArchive();if(['zip','rar','7z'].includes(extension(f.name)))await openArchive(f);else await parseModel(f)})};
$('archiveSelect').onchange=()=>runLoad(async()=>parseModel(await archiveEntries[+$('archiveSelect').value].extract()));
$('plateSelect').onchange=()=>runLoad(async()=>plate($('plateSelect').value));
$('panelToggle').onclick=()=>panel.hidden=!panel.hidden;
$('preset').onchange=preset;$('style').onchange=applyStyle;$('roughness').onchange=applyStyle;
for(const id of ['background','groundColor','floor','shadows','light','fill','azimuth'])$(id).oninput=applyLighting;
$('cameraMode').onchange=()=>{setCamera($('cameraMode').value);fit()};
$('fit').onclick=()=>fit();$('front').onclick=()=>fit(true);
$('rotateX').onclick=()=>{if(raw){raw.rotateX(Math.PI/2);reframe()}};
$('rotateY').onclick=()=>{if(raw){raw.rotateY(Math.PI/2);reframe()}};
function reframe(){spinning=false;pivot.rotation.set(0,0,0);normalizer.position.set(0,0,0);normalizer.scale.setScalar(1);normalizer.updateWorldMatrix(true,true);const b=new THREE.Box3().setFromObject(raw),c=b.getCenter(new THREE.Vector3()),s=b.getSize(new THREE.Vector3());const f=2.5/Math.max(s.x,s.y,s.z);normalizer.scale.setScalar(f);normalizer.position.set(-c.x*f,-b.min.y*f,-c.z*f);normalizer.updateMatrixWorld(true);fit()}
$('duration').oninput=()=>$('seconds').value=$('duration').value+'s';
$('spin').onclick=()=>{if(raw)spinning=!spinning;$('spin').textContent=spinning?'Pause turntable':'Play turntable'};
$('stopSpin').onclick=()=>{spinning=false;pivot.rotation.y=0;$('spin').textContent='Play turntable'};
function updateButtons(){for(const id of ['fit','front','rotateX','rotateY','spin','stopSpin','png','jpg','webp','gif','glb'])$(id).disabled=!raw||busy;$('original').disabled=!raw||!originalFile||busy}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
function stem(){return activeName.replace(/\.[^.]+$/,'')||'model'}
function renderSize(cap=4096){const gl=renderer.getContext();const side=Math.min(cap,+$('resolution').value,renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)),a=+$('aspect').value;return a>=1?[side,Math.round(side/a)]:[Math.round(side*a),side]}
function canvasBlob(type,quality){return new Promise((res,rej)=>renderer.domElement.toBlob(b=>b?res(b):rej(Error('Image export failed')),type,quality))}
async function withCapture(fn,{cap=4096,transparent=false}={}){
 if(!raw||busy)return;const wasSpin=spinning, angle=pivot.rotation.y,bg=scene.background,vis=floor.visible,zoom=camera.zoom;
 setBusy(true,'Rendering export…',true);exporting=true;spinning=false;cancelled=false;updateButtons();try{
  const [w,h]=renderSize(cap);renderer.setPixelRatio(1);renderer.setSize(w,h,false);setProjection(w/h);
  if(transparent){scene.background=null;floor.visible=false}
  else if(!scene.background)scene.background=new THREE.Color(0xffffff);
  return await fn(w,h)
 }finally{pivot.rotation.y=angle;scene.background=bg;floor.visible=vis;camera.zoom=zoom;camera.updateProjectionMatrix();exporting=false;spinning=wasSpin;setBusy(false);resize();updateButtons()}
}
async function still(ext){try{await withCapture(async()=>{renderer.render(scene,camera);const type=ext==='jpg'?'image/jpeg':'image/'+ext;const blob=await canvasBlob(type,.96);if(blob.type!==type)throw Error('Browser does not support '+type);if(!cancelled)download(blob,stem()+'.'+ext);setStatus('Exported '+ext.toUpperCase())},{transparent:$('transparent').checked&&ext!=='jpg'})}catch(e){fail(e)}}
$('png').onclick=()=>still('png');$('jpg').onclick=()=>still('jpg');$('webp').onclick=()=>still('webp');
$('cancel').onclick=()=>{cancelled=true;$('progress').textContent='Cancelling…'};
$('gif').onclick=async()=>{try{await withCapture(async(w,h)=>{
 const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});
 const enc=GIFEncoder(),duration=+$('duration').value,frames=Math.min(72,Math.max(24,Math.round(duration*8))),delay=1000*duration/frames,start=pivot.rotation.y;
 for(let i=0;i<frames;i++){if(cancelled)break;pivot.rotation.y=start+2*Math.PI*i/frames;renderer.render(scene,camera);ctx.drawImage(renderer.domElement,0,0,w,h);const rgba=ctx.getImageData(0,0,w,h).data;const palette=quantize(rgba,256);enc.writeFrame(applyPalette(rgba,palette),w,h,{palette,delay,repeat:0});$('progress').textContent='Encoding turntable '+(i+1)+' / '+frames;await waitFrame()}
 if(cancelled){setStatus('GIF export cancelled');return}enc.finish();download(new Blob([enc.bytesView()],{type:'image/gif'}),stem()+'-360.gif');setStatus('Exported looping 360° GIF')
 },{cap:512})}catch(e){fail(e)}};
$('glb').onclick=async()=>{if(!raw||busy)return;setBusy(true,'Exporting original model colors…');try{await waitFrame();for(const [o,m] of originalMaterials)o.material=m;const result=await new GLTFExporter().parseAsync(raw,{binary:true,onlyVisible:false});download(new Blob([result],{type:'model/gltf-binary'}),stem()+'.glb');setStatus('Exported colored GLB (not a slicer project).')}catch(e){fail(e)}finally{applyStyle();setBusy(false);updateButtons()}};
$('original').onclick=()=>{if(originalFile&&!busy)download(originalFile,originalFile.name)};
window.addEventListener('resize',resize);new ResizeObserver(resize).observe(view);
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();destroyed=true;setStatus('GPU context lost. Reload and try a smaller model or lower export resolution.',true)});
setCamera('ortho',false);preset();updateButtons();
function loop(t){requestAnimationFrame(loop);const dt=Math.min(.1,(t-lastTime)/1000||0);lastTime=t;if(exporting||destroyed)return;if(spinning&&!busy)pivot.rotation.y+=dt*2*Math.PI/+$('duration').value;controls.update();renderer.render(scene,camera)}
requestAnimationFrame(loop);

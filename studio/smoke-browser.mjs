import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {mkdir,readFile,writeFile,stat,copyFile} from 'node:fs/promises';
import {resolve,extname,sep,basename} from 'node:path';
import assert from 'node:assert/strict';
import JSZip from 'jszip';

const out=resolve('test-results'), root=resolve('dist');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.wasm':'application/wasm','.txt':'text/plain'};
const server=createServer(async(req,res)=>{
 try{const path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));const file=path===root?resolve(root,'index.html'):path;if(!file.startsWith(root+sep))throw Error('Invalid path');const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(data)}
 catch{res.writeHead(404);res.end('Not found')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
const reports=[];
try{
 browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:412,height:880},deviceScaleFactor:1,isMobile:true,hasTouch:true,acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.error('browser:',m.text())});
 await page.goto('http://127.0.0.1:'+server.address().port+'/');
 await page.waitForFunction(()=>document.querySelector('#view canvas'));
 async function load(path){
  await page.locator('#file').setInputFiles(path);
  await page.waitForFunction(()=>document.querySelector('#busy').hidden&&(/triangles/.test(document.querySelector('#status').textContent)||document.querySelector('#status').classList.contains('error')),{},{timeout:180000});
  assert.equal(await page.locator('#status').evaluate(x=>x.classList.contains('error')),false,await page.locator('#status').textContent());
  assert.match(await page.locator('#status').textContent(),/triangles/);
  reports.push({file:basename(path),status:await page.locator('#status').textContent(),palette:await page.locator('.swatch').count()});
 }
 async function showPanel(){if(await page.locator('#panel').evaluate(x=>x.hidden))await page.locator('#panelToggle').click()}
 async function save(id,name){
  await showPanel();
  const [d]=await Promise.all([page.waitForEvent('download',{timeout:180000}),page.locator('#'+id).click()]);
  const path=resolve(out,name);await d.saveAs(path);await page.waitForFunction(()=>document.querySelector('#busy').hidden);return readFile(path)
 }
 // Minimal standard 3MF with two differently colored facets on a closed tetrahedron.
 const z=new JSZip();
 z.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>');
 z.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>');
 z.file('3D/3dmodel.model','<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><basematerials id="2"><base name="Red" displaycolor="#FF0000FF"/><base name="Green" displaycolor="#00FF00FF"/></basematerials><object id="1" type="model" pid="2" pindex="0"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="40" y="0" z="0"/><vertex x="0" y="40" z="0"/><vertex x="0" y="0" z="40"/></vertices><triangles><triangle v1="0" v2="2" v3="1" pid="2" p1="0"/><triangle v1="0" v2="1" v3="3" pid="2" p1="0"/><triangle v1="0" v2="3" v3="2" pid="2" p1="1"/><triangle v1="1" v2="2" v3="3" pid="2" p1="1"/></triangles></mesh></object></resources><build><item objectid="1"/></build></model>');
 const standard=resolve(out,'standard-colors.3mf');await writeFile(standard,await z.generateAsync({type:'nodebuffer'}));await load(standard);
 const sample=resolve('.upstream/samples/turkey.3mf');
 await load(sample);assert.ok(await page.locator('.swatch').count()>=2,'Slicer palette must contain at least 2 colors');
 await showPanel();const plateCount=await page.locator('#plateSelect option').count();assert.ok(plateCount>=2,'Multi-plate fixture must expose 2 plates');await page.locator('#plateSelect').selectOption({index:1});await page.waitForFunction(()=>document.querySelector('#busy').hidden);assert.equal(await page.locator('#status').evaluate(x=>x.classList.contains('error')),false);
 await page.locator('#plateSelect').selectOption({index:0});await page.waitForFunction(()=>document.querySelector('#busy').hidden);
 await page.locator('#resolution').selectOption('512');await page.locator('#aspect').selectOption('1');
 const png=await save('png','turkey.png');assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');assert.equal(png.readUInt32BE(16),512);assert.equal(png.readUInt32BE(20),512);
 const pixelStats=await page.evaluate(async data=>{const binary=Uint8Array.from(atob(data),c=>c.charCodeAt(0));const bitmap=await createImageBitmap(new Blob([binary],{type:'image/png'}));const c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);const p=ctx.getImageData(0,0,c.width,c.height).data;const colors=new Set();for(let i=0;i<p.length;i+=16)colors.add((p[i]>>3)+','+(p[i+1]>>3)+','+(p[i+2]>>3));bitmap.close();return colors.size},png.toString('base64'));assert.ok(pixelStats>15,'Render should not be blank or uniform');
 await page.locator('#transparent').check();const transparent=await save('png','turkey-transparent.png');assert.equal(transparent[25],6,'Transparent PNG must be RGBA');await page.locator('#transparent').uncheck();
 const glb=await save('glb','turkey.glb');assert.equal(glb.toString('ascii',0,4),'glTF');const json=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)).trim());assert.ok(json.meshes?.length);assert.ok(json.materials?.length>=2);
 const orig=await save('original','turkey-original.3mf');assert.deepEqual(orig,await readFile(sample),'Original project download must be byte-identical');
 await page.locator('#duration').evaluate(el=>{el.value='2';el.dispatchEvent(new Event('input'))});
 const gif=await save('gif','turkey-turntable.gif');assert.match(gif.toString('ascii',0,6),/^GIF8[79]a$/);assert.ok(gif.length>1000);assert.equal(gif[gif.length-1],0x3b);
 await page.locator('#panelToggle').click();await page.screenshot({path:resolve(out,'mobile-studio.png')});
 const prusa=resolve('.upstream/samples/prusa-indx-benchy-4t.3mf');await load(prusa);assert.ok(await page.locator('.swatch').count()>=2);
 const archive=new JSZip();archive.file('models/turkey.3mf',await readFile(sample));const archivePath=resolve(out,'fixture.zip');await writeFile(archivePath,await archive.generateAsync({type:'nodebuffer'}));await load(archivePath);assert.ok(await page.locator('#archiveSelect option').count()>=1);
 assert.deepEqual(errors,[],'Unexpected page errors');reports.push({pngColors:pixelStats,gifBytes:gif.length,glbMaterials:json.materials.length,originalByteIdentical:true});
 await writeFile(resolve(out,'report.json'),JSON.stringify(reports,null,2));console.log(JSON.stringify(reports,null,2));console.log('BROWSER SMOKE TEST PASSED');
}finally{await browser?.close();await new Promise(r=>server.close(r))}

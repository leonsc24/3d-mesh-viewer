import {execFileSync} from 'node:child_process';
import {mkdirSync,cpSync,copyFileSync,existsSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
const root=dirname(fileURLToPath(import.meta.url));process.chdir(root);
const upstream='89be547cb79a2e766c42ad84378e4fa55af6a423';
if(!existsSync('.upstream/.git')){
 mkdirSync('.upstream',{recursive:true});
 execFileSync('git',['init','.upstream'],{stdio:'inherit'});
 execFileSync('git',['-C','.upstream','remote','add','origin','https://github.com/SamiSalah221/3mf-to-glb.git'],{stdio:'inherit'});
}
execFileSync('git',['-C','.upstream','fetch','--depth=1','origin',upstream],{stdio:'inherit'});
execFileSync('git',['-C','.upstream','checkout','--detach','FETCH_HEAD'],{stdio:'inherit'});
rmSync('dist',{recursive:true,force:true});mkdirSync('dist',{recursive:true});
await build({entryPoints:['main.js'],bundle:true,format:'esm',platform:'browser',target:['chrome110'],outfile:'dist/studio.js',legalComments:'linked',minify:true});
copyFileSync('index.html','dist/index.html');
cpSync('../vendor/libarchive','dist/vendor/libarchive',{recursive:true});
mkdirSync('dist/licenses',{recursive:true});
copyFileSync('.upstream/LICENSE','dist/licenses/printproof-MIT.txt');
for(const [name,filename] of [['three','LICENSE'],['jszip','LICENSE.markdown'],['gifenc','LICENSE.md'],['@xmldom/xmldom','LICENSE']]){
 const folder=join('node_modules',name);const alternatives=[filename,'LICENSE','LICENSE.md','LICENSE.txt','LICENSE.markdown'];
 const found=alternatives.find(f=>existsSync(join(folder,f)));
 if(!found)throw Error('License missing: '+name);
 copyFileSync(join(folder,found),join('dist/licenses',name.replaceAll('/','-')+'.txt'));
}
writeFileSync('dist/licenses/UPSTREAM.txt','Printproof source: https://github.com/SamiSalah221/3mf-to-glb/tree/'+upstream+'\nArchive vendor files copied from original Mesh Viewer.\n');
console.log('Built studio/dist (static assets; no application backend).');

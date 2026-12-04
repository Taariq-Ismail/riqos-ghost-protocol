import {mkdir,writeFile,readFile,access,cp} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup,weld,simplify,prune,textureCompress,meshopt} from '@gltf-transform/functions';
import {MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer';
import sharp from 'sharp';
await mkdir('public/models',{recursive:true});await mkdir('public/textures',{recursive:true});
const manifest=[];
async function download(url,path){try{await access(path);return;}catch{}await mkdir(dirname(path),{recursive:true});const r=await fetch(url);if(!r.ok)throw Error(`${r.status}: ${url}`);await writeFile(path,Buffer.from(await r.arrayBuffer()));}
async function model(id,ratio){
 const file=await fetch(`https://api.polyhaven.com/files/${id}`).then(r=>r.json()),g=file.gltf['1k'].gltf,base=join('.assets-cache',id),source=join(base,id+'.gltf');
 await download(g.url,source);await Promise.all(Object.entries(g.include).map(([p,v])=>download(v.url,join(base,p))));
 const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
 const doc=await io.read(source);await doc.transform(dedup(),weld(),simplify({simplifier:MeshoptSimplifier,ratio,error:.02}),prune(),textureCompress({encoder:sharp,targetFormat:'webp',resize:[1024,1024],quality:78}),meshopt({encoder:MeshoptEncoder,level:'medium'}));
 const path=`public/models/${id}.glb`;await io.write(path,doc);const bytes=await readFile(path);manifest.push({id,type:'model',source:`https://polyhaven.com/a/${id}`,license:'CC0-1.0',path:path.replace('public',''),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
 console.log(id,Math.round(bytes.length/1024)+' KiB',doc.getRoot().listMeshes().length+' meshes');
}
async function textures(id,normal=true){const file=await fetch(`https://api.polyhaven.com/files/${id}`).then(r=>r.json());for(const [channel,key] of [['diff','Diffuse'],...(normal?[['normal','nor_gl']]:[])]){const url=file[key]['1k'].jpg.url,path=`public/textures/${id}-${channel}.webp`,raw=await fetch(url).then(r=>r.arrayBuffer());await sharp(Buffer.from(raw)).resize(1024,1024,{fit:'inside'}).webp({quality:80}).toFile(path);manifest.push({id,channel,source:`https://polyhaven.com/a/${id}`,license:'CC0-1.0',path:path.replace('public',''),bytes:(await readFile(path)).length});}}
await Promise.all([MeshoptEncoder.ready,MeshoptSimplifier.ready]);
await Promise.all([model('fern_02',.45),model('rock_moss_set_01',.12),textures('forest_ground_04'),textures('concrete_moss'),textures('pine_bark')]);
const fir=await fetch('https://api.polyhaven.com/files/fir_tree_01').then(r=>r.json());
for(const channel of ['diff','alpha']){const [,v]=Object.entries(fir.blend['1k'].blend.include).find(([k])=>k.includes(`twig_${channel}_1k`));const raw=await fetch(v.url).then(r=>r.arrayBuffer());await sharp(Buffer.from(raw)).resize(1024,1024).webp({quality:85}).toFile(`public/textures/fir-${channel}.webp`);}
manifest.push({id:'fir_tree_01',source:'https://polyhaven.com/a/fir_tree_01',license:'CC0-1.0',usage:'Scanned branch diffuse and opacity atlas for authored instanced pine canopy'});
await Promise.all([
 download('https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task','public/models/hand_landmarker.task'),
 download('https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task','public/models/pose_landmarker_lite.task'),
 cp('node_modules/@mediapipe/tasks-vision/wasm','public/wasm',{recursive:true})
]);
await writeFile('public/asset-manifest.json',JSON.stringify({license:'Poly Haven assets are CC0: https://polyhaven.com/license',models:'Google MediaPipe: Apache-2.0, https://github.com/google-ai-edge/mediapipe',assets:manifest},null,2));
console.log('Self-hosted models, WASM and compressed CC0 assets ready.');

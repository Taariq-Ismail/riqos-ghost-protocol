import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {bakedGeometry} from './geometry.js';
const rng=(seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;})(703003);
export function groundHeight(x,z){return Math.sin(x*.19)*Math.cos(z*.16)*.28+Math.sin(z*.43+x*.13)*.09;}
export async function createWorld(scene,renderer,onProgress){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),tex=new T.TextureLoader();
 const loadTex=async(id,type,repeat)=>{const t=await tex.loadAsync(`/textures/${id}-${type}.webp`);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());if(type==='diff')t.colorSpace=T.SRGBColorSpace;return t;};
 const [groundMap,groundNormal,wallMap,wallNormal,barkMap,barkNormal,ferns,rocks]=await Promise.all([
  loadTex('forest_ground_04','diff',38),loadTex('forest_ground_04','normal',38),loadTex('concrete_moss','diff',2),loadTex('concrete_moss','normal',2),loadTex('pine_bark','diff',2),loadTex('pine_bark','normal',2),loader.loadAsync('/models/fern_02.glb'),loader.loadAsync('/models/rock_moss_set_01.glb')
 ]);onProgress('FOREST ASSETS READY');
 const obstacles=[],occluders=[],lods=[],resources=[];const temp=new T.Object3D();
 const groundMat=new T.MeshStandardMaterial({map:groundMap,normalMap:groundNormal,normalScale:new T.Vector2(.6,.6),roughness:.76,color:'#a9b4a5'}),g=new T.PlaneGeometry(180,180,100,100);g.rotateX(-Math.PI/2);const pos=g.attributes.position;for(let i=0;i<pos.count;i++)pos.setY(i,groundHeight(pos.getX(i),pos.getZ(i)));g.computeVertexNormals();
 const ground=new T.Mesh(g,groundMat);ground.receiveShadow=true;scene.add(ground);
 const hemi=new T.HemisphereLight('#a7bec8','#333925',1.35);scene.add(hemi);
 const sun=new T.DirectionalLight('#dde3d0',3.1);sun.position.set(-14,32,-24);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-30,right:30,top:30,bottom:-30,near:1,far:90});sun.shadow.bias=-.0004;sun.shadow.normalBias=.16;scene.add(sun);scene.add(sun.target);
 const wall=new T.MeshStandardMaterial({map:wallMap,normalMap:wallNormal,color:'#808b78',roughness:.86}),steel=new T.MeshStandardMaterial({color:'#303b35',metalness:.72,roughness:.48}),rust=new T.MeshStandardMaterial({color:'#736247',metalness:.55,roughness:.8}),dark=new T.MeshStandardMaterial({color:'#111a17',roughness:.7});
 const lampMat=new T.MeshStandardMaterial({color:'#d6b27c',emissive:'#e8ac59',emissiveIntensity:2.8});
 // Static architectural details are merged by material to keep their draw count bounded.
 const batches=new Map();
 const add=(geometry,material,x,y,z,rx=0,ry=0,rz=0)=>{const m=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1));geometry=geometry.index?geometry.toNonIndexed():geometry;geometry.applyMatrix4(m);if(!batches.has(material))batches.set(material,[]);batches.get(material).push(geometry);};
 const box=(mat,x,y,z,w,h,d,ry=0)=>add(new T.BoxGeometry(w,h,d),mat,x,y,z,0,ry);
 const block=(mat,x,z,w,h,d)=>{box(mat,x,h/2,z,w,h,d);obstacles.push({kind:'box',x,z,w,d,height:h});};
 // Abandoned, walkable military outpost; individual walls collide, doorways remain open.
 block(wall,0,-17,15,3.8,.65);block(wall,-7.2,-12,.65,3.8,10);block(wall,7.2,-12,.65,3.8,10);
 block(wall,-4.9,-7,4.8,3.8,.6);block(wall,4.9,-7,4.8,3.8,.6);box(wall,0,3.4,-7,5, .8,.7);
 box(wall,-3.6,3.95,-12,7.8,.35,10.8);box(wall,5.5,3.95,-12,4,.35,10.8);
 box(steel,0,3.5,-6.59,3.2,.09,.12);box(lampMat,0,3.42,-6.48,1.4,.07,.12);
 for(const x of [-6.3,6.3]){box(steel,x,1.6,-6.6,.12,3.2,.15);for(let i=0;i<5;i++)box(rust,x+.28,1+i*.3,-6.48,.5,.08,.08);}
 const signCanvas=document.createElement('canvas');signCanvas.width=1024;signCanvas.height=256;const sc=signCanvas.getContext('2d');sc.fillStyle='#263029';sc.fillRect(0,0,1024,256);sc.fillStyle='#c3c8a5';sc.font='bold 70px Arial';sc.textAlign='center';sc.fillText('BLACK PINE / 07',512,108);sc.font='28px monospace';sc.fillStyle='#a8ac8d';sc.fillText('AUTONOMOUS DEFENCE PERIMETER',512,177);const signTex=new T.CanvasTexture(signCanvas);signTex.colorSpace=T.SRGBColorSpace;const sign=new T.Mesh(new T.PlaneGeometry(5,1.25),new T.MeshStandardMaterial({map:signTex,roughness:.8}));sign.position.set(0,2.9,-16.64);scene.add(sign);
 for(let i=0;i<9;i++){const x=(i%3-1)*1.3-4,z=-13-Math.floor(i/3)*1;block(i%3?steel:rust,x,z,1.15,.8+(i%2)*.4,.85);for(let s=-1;s<=1;s+=2)box(dark,x+s*.46,.45,z,.07,.8,.92);}
 // Low sandbag barricades leave several routes through the arena.
 for(const [cx,cz,rotation] of [[-11,0,.1],[13,-2,-.2],[-2,20,1.1]])for(let row=0;row<3;row++)for(let j=0;j<5-row;j++){const x=cx+(j-(4-row)/2)*.9,z=cz+Math.sin(rotation)*(j-2)*.9;add(new RoundedBoxGeometry(1,.34,.55,2,.1),wall,x,.18+row*.31,z,0,rotation);if(row===0)obstacles.push({kind:'box',x,z,w:.9,d:.6,height:.98});}
 // Perimeter poles, sagging cables, and a weathered observation platform.
 for(const x of [-24,24])for(let z=-24;z<=24;z+=8){add(new T.CylinderGeometry(.055,.07,2.8,6),rust,x,1.4,z);box(rust,x,2.55,z,1.8,.035,.035);}
 for(const z of [-24,24])for(let x=-24;x<24;x+=8)for(const y of [1,1.7,2.4]){const points=[];for(let i=0;i<=8;i++)points.push(new T.Vector3(x+i,y-Math.sin(i/8*Math.PI)*.2,z));const cable=new T.TubeGeometry(new T.CatmullRomCurve3(points),8,.013,3,false);add(cable,rust,0,0,0);}
 block(wall,17,-19,4,1.1,4);for(const x of [15.4,18.6])for(const z of [-20.6,-17.4])box(steel,x,3.8,z,.17,5.5,.17);box(steel,17,5.3,-19,4.5,.25,4.5);box(wall,17,7,-19,5,.25,5);for(const z of [-21.1,-16.9])box(steel,17,5.9,z,4.5,1,.1);
 for(let i=0;i<13;i++)box(rust,17,1.2+i*.32,-16.6,1,.05,.08);
 for(const [mat,geometries] of batches){const mesh=new T.Mesh(mergeGeometries(geometries),mat);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);occluders.push(mesh);geometries.forEach(g=>g.dispose());}
 const beacon=new T.PointLight('#ffc786',7,15,2);beacon.position.set(0,3,-9);scene.add(beacon);
 // Meshes retain their scanned materials. Each source variation gets an instanced batch.
 function instanceModel(gltf,placements,scaleFactor,shadow=true){
  gltf.scene.updateMatrixWorld(true);const sources=[];gltf.scene.traverse(n=>{if(n.isMesh)sources.push(n);});
  for(let idx=0;idx<sources.length;idx++){
   const src=sources[idx],subset=placements.filter((_,i)=>i%sources.length===idx);if(!subset.length)continue;
   const geometry=bakedGeometry(src);geometry.computeBoundingBox();const bounds=geometry.boundingBox,size=new T.Vector3();bounds.getSize(size);
   // Centre each scan at its own base, discarding the asset catalogue layout.
   geometry.translate(-(bounds.min.x+bounds.max.x)/2,-bounds.min.y,-(bounds.min.z+bounds.max.z)/2);
   const material=src.material.clone();material.roughness=Math.max(.65,material.roughness);material.envMapIntensity=.25;
   const near=new T.InstancedMesh(geometry,material,subset.length),far=new T.InstancedMesh(geometry,material,subset.length);near.castShadow=shadow;near.receiveShadow=true;far.receiveShadow=true;
   const entries=subset.map(p=>({...p,s:p.s*scaleFactor}));
   function fill(mesh,list){list.forEach((p,i)=>{temp.position.set(p.x,groundHeight(p.x,p.z)-.04,p.z);temp.rotation.set(0,p.r,0);temp.scale.setScalar(p.s);temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix);});mesh.count=list.length;mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();}
   fill(near,entries);far.count=0;scene.add(near,far);lods.push({near,far,entries,fill,size:size.length()});resources.push(geometry,material);
  }
 }
 const treePositions=[];
 for(let i=0;i<260;i++){const angle=rng()*Math.PI*2,r=12+rng()*60,x=Math.sin(angle)*r,z=Math.cos(angle)*r;if(Math.abs(x)<9&&z<0&&z>-20)continue;if(Math.abs(x)<5&&z>0&&z<18)continue;const s=.75+rng()*.65;treePositions.push({x,z,s,r:rng()*7});if(r<34)obstacles.push({kind:'circle',x,z,r:.24*s,height:15});}
 // Branches and trunks are separate glTF primitives; instantiate each variation together.
 const bark=new T.MeshStandardMaterial({map:barkMap,normalMap:barkNormal,color:'#8d9681',roughness:.82});
 const trunkGeo=new T.CylinderGeometry(.07,.32,15,9,5);const trunks=new T.InstancedMesh(trunkGeo,bark,treePositions.length);treePositions.forEach((p,i)=>{temp.position.set(p.x,7.5*p.s+groundHeight(p.x,p.z),p.z);temp.scale.setScalar(p.s);temp.rotation.set(0,p.r,0);temp.updateMatrix();trunks.setMatrixAt(i,temp.matrix);});trunks.castShadow=true;trunks.receiveShadow=true;scene.add(trunks);
 const twigMap=await tex.loadAsync('/textures/fir-diff.webp'),twigAlpha=await tex.loadAsync('/textures/fir-alpha.webp');twigMap.colorSpace=T.SRGBColorSpace;twigMap.anisotropy=4;twigAlpha.anisotropy=4;
 const foliageMat=new T.MeshStandardMaterial({map:twigMap,alphaMap:twigAlpha,alphaTest:.32,side:T.DoubleSide,color:'#a6b08b',roughness:.92});
 const wind={value:0};foliageMat.onBeforeCompile=shader=>{shader.uniforms.windTime=wind;shader.vertexShader='uniform float windTime;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.x += sin(windTime*.8+position.y*.7+instanceMatrix[3].x)*.10*max(0.,position.y/15.);');};
 function canopy(detail){const cards=[];for(let row=0;row<detail;row++){const y=4+row*(10/detail),length=3.7*(1-row/(detail+1))+.5;for(let j=0;j<7;j++){const angle=j/7*Math.PI*2+row*.47;for(let cross=0;cross<2;cross++){const plane=new T.PlaneGeometry(length*.95,length);const uv=plane.attributes.uv;for(let v=0;v<uv.count;v++)uv.setXY(v,.24+uv.getX(v)*.41,.20+uv.getY(v)*.40);plane.translate(0,length/2,0);plane.rotateX(-1.0+cross*.9);plane.rotateY(angle);plane.translate(Math.sin(angle)*.12,y,Math.cos(angle)*.12);cards.push(plane);}}}const result=mergeGeometries(cards);cards.forEach(c=>c.dispose());return result;}
 const nearTree=new T.InstancedMesh(canopy(10),foliageMat,treePositions.length),farTree=new T.InstancedMesh(canopy(4),foliageMat,treePositions.length);nearTree.castShadow=true;nearTree.receiveShadow=true;farTree.receiveShadow=true;scene.add(nearTree,farTree);
 const fillTrees=(mesh,list)=>{list.forEach((p,i)=>{temp.position.set(p.x,groundHeight(p.x,p.z),p.z);temp.scale.setScalar(p.s);temp.rotation.set(0,p.r,0);temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix);});mesh.count=list.length;mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();};fillTrees(nearTree,treePositions);farTree.count=0;
 lods.push({near:nearTree,far:farTree,entries:treePositions,fill:fillTrees,tree:true});
 const understory=[];for(let i=0;i<300;i++){const x=(rng()-.5)*100,z=(rng()-.5)*100;if((Math.abs(x)<9&&z<-5&&z>-19)||Math.hypot(x,z-8)<6)continue;understory.push({x,z,s:.65+rng()*.75,r:rng()*7});}instanceModel(ferns,understory,1,false);
 const rockPositions=[];for(let i=0;i<52;i++){const x=(rng()-.5)*80,z=(rng()-.5)*80;if(Math.hypot(x,z-8)<5||(Math.abs(x)<9&&z<-5&&z>-18))continue;const s=.5+rng()*.7;rockPositions.push({x,z,s,r:rng()*7});if(Math.hypot(x,z)<33)obstacles.push({kind:'circle',x,z,r:s*.8,height:s*1.5});}instanceModel(rocks,rockPositions,1,true);
 // Puddles use the sky tint and low roughness instead of an expensive reflection pass.
 const waterMat=new T.MeshStandardMaterial({color:'#8a9b91',metalness:.65,roughness:.16,transparent:true,opacity:.42,depthWrite:false});
 for(let i=0;i<25;i++){const x=(rng()-.5)*55,z=(rng()-.5)*55;const puddle=new T.Mesh(new T.CircleGeometry(1,24),waterMat);puddle.rotation.x=-Math.PI/2;puddle.scale.set(1+rng()*2,.35+rng(),1);puddle.position.set(x,groundHeight(x,z)+.035,z);scene.add(puddle);}
 // Layered, noise-eroded ground mist. The texture is authored locally.
 const mistCanvas=document.createElement('canvas');mistCanvas.width=mistCanvas.height=128;const mc=mistCanvas.getContext('2d'),im=mc.createImageData(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4,r=Math.hypot((x-64)/64,(y-64)/64),n=.65+.18*Math.sin(x*.14+y*.2)+.12*Math.sin(x*.35-y*.1);im.data[i]=im.data[i+1]=im.data[i+2]=210;im.data[i+3]=Math.max(0,(1-r)*n*110);}mc.putImageData(im,0,0);const mistTexture=new T.CanvasTexture(mistCanvas),mistMat=new T.MeshBasicMaterial({map:mistTexture,color:'#99aca4',transparent:true,opacity:.14,depthWrite:false,side:T.DoubleSide});const mist=[];
 for(let i=0;i<14;i++){const mesh=new T.Mesh(new T.PlaneGeometry(30,9),mistMat);mesh.position.set((rng()-.5)*80,2+rng()*4,(rng()-.5)*80);mesh.rotation.y=rng()*7;scene.add(mesh);mist.push(mesh);}
 const rainGeo=new T.BufferGeometry(),rainArray=new Float32Array(1400*6);for(let i=0;i<1400;i++){const o=i*6,x=(rng()-.5)*55,y=rng()*24,z=(rng()-.5)*55;rainArray.set([x,y,z,x-.08,y+.65,z+.02],o);}rainGeo.setAttribute('position',new T.BufferAttribute(rainArray,3));const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:'#a8bdba',transparent:true,opacity:.24,depthWrite:false}));rain.frustumCulled=false;scene.add(rain);
 let lastLod=-10,quality='medium';
 return {obstacles,hemi,sun,beacon,setQuality(q){quality=q;sun.castShadow=q!=='low';mistMat.opacity=q==='low'?.06:.14;rain.geometry.setDrawRange(0,q==='low'?700:2800);},update(time,dt,player){
  wind.value=time;rain.position.set(player.x,0,player.z);for(let i=0;i<1400;i++){const o=i*6;rainArray[o+1]-=dt*11;rainArray[o+4]-=dt*11;if(rainArray[o+1]<0){rainArray[o+1]+=24;rainArray[o+4]+=24;}}rainGeo.attributes.position.needsUpdate=true;
  mist.forEach((m,i)=>{m.position.x+=Math.sin(time*.08+i)*dt*.12;m.rotation.y+=dt*.003;});
  if(time-lastLod>.8){lastLod=time;const far=quality==='low'?34:quality==='high'?65:48;for(const l of lods){const cutoff=l.tree?(quality==='low'?24:36):(quality==='low'?22:38);const arr=l.entries.filter(p=>Math.hypot(p.x-player.x,p.z-player.z)<cutoff);l.fill(l.near,arr);if(l.far&&l.tree)l.fill(l.far,l.entries.filter(p=>{const d=Math.hypot(p.x-player.x,p.z-player.z);return d>=cutoff&&d<far+15;}));l.near.castShadow=quality!=='low';}sun.position.set(player.x-14,32,player.z-24);sun.target.position.set(player.x,0,player.z);}
 }};
}

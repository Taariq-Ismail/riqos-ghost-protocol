import {Float32BufferAttribute} from 'three';
// Meshopt glTF uses normalized integer attributes plus node scale/translation.
// Bake into float attributes before applying those transforms: transforming the
// integer buffers in place would wrap coordinates outside their [-1,1] range.
export function bakedGeometry(mesh){
 const geometry=mesh.geometry.clone();
 for(const name of ['position','normal']){const a=geometry.getAttribute(name);if(!a)continue;const values=new Float32Array(a.count*3);for(let i=0;i<a.count;i++)values.set([a.getX(i),a.getY(i),a.getZ(i)],i*3);geometry.setAttribute(name,new Float32BufferAttribute(values,3));}
 return geometry.applyMatrix4(mesh.matrixWorld);
}

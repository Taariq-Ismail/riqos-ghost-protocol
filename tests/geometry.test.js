import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Int16BufferAttribute,Mesh,MeshBasicMaterial} from 'three';
import {bakedGeometry} from '../src/geometry.js';
test('scanned mesh quantization is expanded before node transforms to prevent wrapping',()=>{
 const geometry=new BufferGeometry();geometry.setAttribute('position',new Int16BufferAttribute([32767,0,0,-32767,32767,0,0,0,32767],3,true));const mesh=new Mesh(geometry,new MeshBasicMaterial());mesh.scale.setScalar(2);mesh.position.x=3;mesh.updateMatrixWorld();const baked=bakedGeometry(mesh),p=baked.attributes.position;assert.equal(p.getX(0),5);assert.equal(p.getX(1),1);assert.equal(p.getY(1),2);assert.equal(p.getZ(2),2);assert.equal(geometry.attributes.position.getX(0),1);baked.dispose();geometry.dispose();mesh.material.dispose();
});

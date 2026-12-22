import * as THREE from "./vendor/three.module.min.js";
import {randomFrom} from "./visuals3d.js?v=5";
import {heapFootprints} from "./heap.js?v=2";

const box=new THREE.BoxGeometry();
const can=new THREE.CylinderGeometry(.47,.5,1,6);
const surface=new THREE.MeshStandardMaterial({roughness:.92});
const cartonColors=["#987154","#b59069","#917760","#7d6c5c","#aba59a"];
const containerColors=["#91a9aa","#abbab6","#7d9195","#a18469","#9c765d","#82917a"];
const dummy=new THREE.Object3D();
const color=new THREE.Color();

export function makeDistantPiles(parent,cell) {
  const group=new THREE.Group();
  group.position.set(cell.x,0,cell.z);
  parent.add(group);
  const random=randomFrom(11713+cell.id*897);
  const batches=[[box,cartonColors,12],[can,containerColors,12]].map(([geometry,colors,perHeap])=>{
    const capacity=heapFootprints.length*perHeap;
    const mesh=new THREE.InstancedMesh(geometry,surface,capacity);
    mesh.receiveShadow=true;
    group.add(mesh);
    let index=0;
    for (let layer=0;layer<perHeap;layer++) {
      for (const [x,z,rx,rz,peak] of heapFootprints) {
        const angle=random()*Math.PI*2;
        const radius=.83*Math.sqrt(random());
        const width=.24+random()*.30;
        const height=.22+random()*.24;
        const y=(peak*.70*(1-radius*radius)-height*.50)*random();
        dummy.position.set(x+Math.cos(angle)*radius*rx,Math.max(height*.50,y),z+Math.sin(angle)*radius*rz);
        dummy.rotation.set((random()-.5)*.75,random()*Math.PI*2,(random()-.5)*.48);
        dummy.scale.set(width,height,width*(.72+random()*.28));
        dummy.updateMatrix();
        color.set(colors[Math.floor(random()*colors.length)]);
        mesh.setMatrixAt(index,dummy.matrix);
        mesh.setColorAt(index++,color);
      }
    }
    mesh.instanceMatrix.needsUpdate=true;
    mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();
    return {mesh,capacity};
  });
  return {
    group,
    show(remaining) {
      group.visible=true;
      const fraction=remaining/cell.count;
      group.scale.y=.42+.58*Math.sqrt(fraction);
      for (const {mesh,capacity} of batches) mesh.count=Math.max(1,Math.ceil(capacity*fraction));
    },
    dispose() {
      for (const {mesh} of batches) mesh.dispose();
      group.removeFromParent();
    },
  };
}

import * as THREE from "./vendor/three.module.min.js";
import {shadowTexture,texture} from "./visuals3d.js?v=5";
import {compressible,gestureLength,pressShape,wasteById,wasteDimensions,wasteModes} from "./waste.js";
import {wasteRecipe} from "./waste3d.js?v=5";

const dummy=new THREE.Object3D();
const blobDummy=new THREE.Object3D();
const offset=new THREE.Vector3();
const tint=new THREE.Color();
const pickMesh=new THREE.Mesh();
pickMesh.matrixWorldAutoUpdate=false;
const caster=new THREE.Raycaster();
caster.far=5.5;
const intersections=[];
const minScale=.0001;
const dirtGeometry=new THREE.PlaneGeometry(1,1);
let dirtMaterial;
let shadowGeometry;
let shadowMaterial;

function dirtDecal() {
  if (dirtMaterial) return dirtMaterial;
  const map=texture(128,128,(c)=>{
    for(const [x,y,r] of [[52,68,37],[79,61,34],[43,41,19],[85,88,21],[25,62,9],[71,104,8],[109,43,10]]) {
      const dab=c.createRadialGradient(x,y,2,x,y,r);
      dab.addColorStop(0,"#694632cf");dab.addColorStop(.48,"#836043ac");dab.addColorStop(1,"#9d715000");
      c.fillStyle=dab;c.fillRect(x-r,y-r,2*r,2*r);
    }
  });
  dirtMaterial=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,opacity:.86});
  return dirtMaterial;
}

function shadowField(parent,points,offset) {
  if (!shadowGeometry) {
    shadowGeometry=new THREE.PlaneGeometry(1,1);
    shadowGeometry.rotateX(-Math.PI/2);
    shadowMaterial=new THREE.MeshBasicMaterial({
      map:shadowTexture(),transparent:true,depthWrite:false,opacity:.84,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,
    });
  }
  const shadows=new THREE.InstancedMesh(shadowGeometry,shadowMaterial,points.length);
  shadows.renderOrder=1;
  shadows.frustumCulled=false;
  parent.add(shadows);
  return (point,scale,lift)=>{
    const [w,,d]=wasteById[point.variant].size;
    const scaleAtFloor=point.y>.49 ? minScale : scale*(1-lift*.47);
    blobDummy.position.set(point.x+.10*scale,.012+(point.id-offset)*.000001,point.z-.15*scale);
    blobDummy.rotation.y=point.angle;
    blobDummy.scale.set(scaleAtFloor*(w+.33),1,scaleAtFloor*(d+.27));
    blobDummy.updateMatrix();
    shadows.setMatrixAt(point.id-offset,blobDummy.matrix);
    shadows.instanceMatrix.needsUpdate=true;
  };
}

function instances(parent,variant,points,drawShadow) {
  const info=wasteById[variant];
  const [w,h,d]=info.size;
  const modes=wasteModes[info.prep];
  const dirty=points.some(point=>point.dirty);
  const specs=[...wasteRecipe(variant)];
  if (dirty) specs.push({geometry:dirtGeometry,material:dirtDecal(),at:[0,h*.45,d*.503],tag:"dirt",rotation:[0,0,-.15]});
  const parts=specs.map(({geometry,material,tag})=>{
    const part=new THREE.InstancedMesh(geometry,material,points.length);
    part.castShadow=false;
    part.receiveShadow=tag!=="dirt";
    if (tag==="dirt") part.renderOrder=2;
    parent.add(part);
    return part;
  });

  function pose(index,point,amount,prep={},motion) {
    const scale=amount>0 ? point.scale*amount : minScale;
    const lift=motion?.kind==="pickup" ? motion.fraction : 0;
    const phase=prep.phase ?? 0;
    const work=(mode)=>{
      const index=modes.indexOf(mode);
      if (index<0 || point.loose) return 0;
      if (prep.prepared || index<phase) return 1;
      if (motion?.kind==="work" && motion.effect===mode) return motion.fraction;
      return index===phase ? Math.max(0,Math.min(1,(prep.progress ?? 0)/gestureLength[mode])) : 0;
    };
    const {height:reducedHeight,spread}=pressShape(info.type,work("press"));
    dummy.rotation.set((point.tilt ?? 0)+lift*.68,point.angle,point.tilt ? -point.tilt*.50 : 0);
    for (const [i,part] of parts.entries()) {
      const spec=specs[i];
      let dx=0,dy=0,sx=1,sy=1,sz=1,twist=0;
      if (spec.tag==="label") {
        const pull=Math.max(work("peel"),work("tape"));
        dx=w*.44*pull;
        dy=h*.23*pull;
        sx=sy=sz=1-pull;
      } else if (spec.tag==="cap") {
        const turn=Math.max(work("open"),work("twist"));
        dy=h*.57*turn;
        twist=turn*Math.PI*2;
        sx=sy=sz=turn>.96 ? 0 : 1;
      } else if (spec.tag==="dirt") {
        const wash=motion?.kind==="wash" ? motion.fraction : prep.washProgress ?? 0;
        const size=point.dirty && !prep.washed ? 1-wash : 0;
        sx=w*1.02*size;
        sy=h*.74*size;
      }
      const yaw=dummy.rotation.y;
      const pitch=dummy.rotation.x;
      const roll=dummy.rotation.z;
      offset.set((spec.at[0]+dx)*spread,(spec.at[1]+dy)*reducedHeight,spec.at[2]*spread)
        .multiplyScalar(scale).applyQuaternion(dummy.quaternion);
      dummy.position.set(point.x,point.y+lift*.43,point.z).add(offset);
      dummy.rotation.set(pitch+spec.rotation[0],yaw+spec.rotation[1]+twist,roll+spec.rotation[2]);
      dummy.scale.set(Math.max(minScale,scale*spread*sx),Math.max(minScale,scale*reducedHeight*sy),
        Math.max(minScale,scale*spread*sz));
      dummy.updateMatrix();
      part.setMatrixAt(index,dummy.matrix);
      part.instanceMatrix.needsUpdate=true;
      dummy.rotation.set(pitch,yaw,roll);
    }
    drawShadow(point,scale,lift);
  }

  for (const [index,point] of points.entries()) {
    pose(index,point,1);
    for (const part of parts) {
      tint.setScalar(.85+.15*(point.shade ?? 1));
      part.setColorAt(index,tint);
    }
  }
  for (const part of parts) {
    part.instanceColor.needsUpdate=true;
    part.computeBoundingSphere();
    // A held or twisted piece can extend slightly beyond the pile's resting bounds.
    part.boundingSphere.radius+=.75;
  }
  function hit(index,ray) {
    caster.ray.copy(ray);
    intersections.length=0;
    for (const [partIndex,part] of parts.entries()) {
      if (specs[partIndex].tag==="dirt") continue;
      pickMesh.geometry=part.geometry;
      pickMesh.material=part.material;
      part.getMatrixAt(index,pickMesh.matrixWorld);
      pickMesh.matrixWorld.premultiply(part.matrixWorld);
      pickMesh.raycast(caster,intersections);
    }
    return intersections.reduce((closest,entry)=>Math.min(closest,entry.distance),Infinity);
  }
  return {pose,hit};
}

export function makePileField(scene,layout) {
  const parent=new THREE.Group();
  scene.add(parent);
  const {offset,points}=layout;
  const levels=points.map(point=>point.y);
  let stamp;
  const drawShadow=shadowField(parent,points,offset);
  const pointsByVariant=new Map();
  for (const point of layout.points) {
    if (!pointsByVariant.has(point.variant)) pointsByVariant.set(point.variant,[]);
    pointsByVariant.get(point.variant).push(point);
  }
  const sets=Array.from(pointsByVariant,([variant,points])=>({
    type:points[0].type,points,items:instances(parent,variant,points,drawShadow),revision:-1,day:0,motion:undefined,
  }));
  const indexById=new Map();
  sets.forEach(set=>set.points.forEach((point,index)=>indexById.set(point.id,{set,index})));
  return {
    group:parent,
    dispose() {
      parent.traverse(part=>{if (part.isInstancedMesh) part.dispose();});
      parent.removeFromParent();
    },
    elevation:point=>levels[point.id-offset] ?? point.y,
    hitDistance(id,ray) {
      const located=indexById.get(id);
      return located ? located.set.items.hit(located.index,ray) : Infinity;
    },
    update(jobs,day,motion) {
      const revision=day+"/"+Object.values(jobs).map(job=>job.revision).join("/");
      const moved=new Set();
      if (stamp!==revision) {
        const heightByStack=new Map();
        for (const point of layout.points) {
          if (point.stack===undefined) continue;
          const job=jobs[point.type];
          const base=heightByStack.get(point.stack) ?? .008;
          if (levels[point.id-offset]!==base) moved.add(point.id);
          levels[point.id-offset]=base;
          if (!job.stock[point.id]) continue;
          const pressed=job.prep[point.id]?.prepared && compressible(point);
          heightByStack.set(point.stack,base+wasteDimensions(point,pressed)[1]*.86);
        }
        stamp=revision;
      }
      for (const set of sets) {
        const job=jobs[set.type];
        const changed=set.revision!==job.revision || set.day!==day;
        const active=motion?.type===set.type ? motion : undefined;
        if (!changed && !moved.size && set.motion===active) continue;
        set.points.forEach((point,index)=>{
          if (!changed && !moved.has(point.id) && point.id!==set.motion?.sampleId && point.id!==active?.sampleId) return;
          const placed=point.y===levels[point.id-offset] ? point : {...point,y:levels[point.id-offset]};
          set.items.pose(index,placed,job.stock[point.id] ? 1 : 0,job.prep[point.id],point.id===active?.sampleId ? active : undefined);
        });
        set.revision=job.revision;
        set.day=day;
        set.motion=active;
      }
    },
  };
}

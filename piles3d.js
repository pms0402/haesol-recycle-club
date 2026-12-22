import * as THREE from "./vendor/three.module.min.js";
import {shadowTexture,texture} from "./visuals3d.js?v=5";
import {compressible,pressShape,wasteById,wasteDimensions} from "./waste.js";
import {wasteProgress} from "./waste3d.js?v=7";
import {pileRecipe} from "./pile-geometry.js?v=13";
import {settleCell,wasteBlocks} from "./heap.js?v=1";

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

function updateRange(attribute,index,width) {
  attribute.addUpdateRange(index*width,width);
  attribute.needsUpdate=true;
}

function instanceBatch(parent,specs,capacity,sphere) {
  const parts=specs.map(({geometry,material,tag})=>{
    const part=new THREE.InstancedMesh(geometry,material,capacity);
    part.castShadow=false;
    part.receiveShadow=tag!=="dirt" && tag!=="shadow";
    part.renderOrder=tag==="dirt" ? 2 : tag==="shadow" ? 1 : 0;
    part.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    part.boundingSphere=sphere;
    part.count=0;
    part.visible=false;
    parent.add(part);
    return part;
  });
  const ids=[];
  const slots=new Map();
  function slot(id,visible) {
    const existing=slots.get(id);
    if (visible && existing!==undefined) return existing;
    if (visible) {
      const index=ids.length;
      ids.push(id);
      slots.set(id,index);
      for (const part of parts) {
        part.count=ids.length;
        part.visible=true;
      }
      return index;
    }
    if (existing===undefined) return -1;
    const last=ids.length-1;
    const moved=ids.pop();
    slots.delete(id);
    if (existing!==last) {
      ids[existing]=moved;
      slots.set(moved,existing);
    }
    for (const part of parts) {
      part.count=ids.length;
      part.visible=ids.length>0;
      if (existing===last) continue;
      part.instanceMatrix.array.copyWithin(existing*16,last*16,last*16+16);
      updateRange(part.instanceMatrix,existing,16);
      if (part.instanceColor) {
        part.instanceColor.array.copyWithin(existing*3,last*3,last*3+3);
        updateRange(part.instanceColor,existing,3);
      }
    }
    return -1;
  }
  return {parts,slot,slots};
}

function shadowField(parent,count,sphere) {
  if (!shadowGeometry) {
    shadowGeometry=new THREE.PlaneGeometry(1,1);
    shadowGeometry.rotateX(-Math.PI/2);
    shadowMaterial=new THREE.MeshBasicMaterial({
      map:shadowTexture(),transparent:true,depthWrite:false,opacity:.84,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,
    });
  }
  const batch=instanceBatch(parent,[{geometry:shadowGeometry,material:shadowMaterial,tag:"shadow"}],count,sphere);
  return (point,y,visible)=>{
    const index=batch.slot(point.id,visible && y<=.18);
    if (index<0) return;
    const [w,,d]=wasteById[point.variant].size;
    const scale=point.scale;
    blobDummy.position.set(point.x+.10*scale,.012+(point.id%2048)*.000001,point.z-.15*scale);
    blobDummy.rotation.y=point.angle;
    blobDummy.scale.set(scale*(w+.33),1,scale*(d+.27));
    blobDummy.updateMatrix();
    const mesh=batch.parts[0];
    mesh.setMatrixAt(index,blobDummy.matrix);
    updateRange(mesh.instanceMatrix,index,16);
  };
}

function placePart(mesh,index,point,y,spec,spread,height,dx=0,dy=0,sx=1,sy=1,sz=1,twist=0) {
  const pitch=point.tilt ?? 0;
  const yaw=point.angle;
  const roll=pitch*-.50;
  const scale=point.scale;
  dummy.rotation.set(pitch,yaw,roll);
  offset.set((spec.at[0]+dx)*spread,(spec.at[1]+dy)*height,spec.at[2]*spread)
    .multiplyScalar(scale).applyQuaternion(dummy.quaternion);
  dummy.position.set(point.x,y,point.z).add(offset);
  dummy.rotation.set(pitch+spec.rotation[0],yaw+spec.rotation[1]+twist,roll+spec.rotation[2]);
  dummy.scale.set(Math.max(minScale,scale*spread*sx),Math.max(minScale,scale*height*sy),
    Math.max(minScale,scale*spread*sz));
  dummy.updateMatrix();
  mesh.setMatrixAt(index,dummy.matrix);
  updateRange(mesh.instanceMatrix,index,16);
}

function instances(parent,variant,count,sphere) {
  const specs=pileRecipe(variant);
  const [w,h]=wasteById[variant].size;
  const {parts,slot,slots}=instanceBatch(parent,specs,count,sphere);

  function pose(point,y,visible,progress,shape) {
    const isNew=!slots.has(point.id);
    const index=slot(point.id,visible);
    if (index<0) return;
    const {pull,turn}=progress;
    const {spread,height}=shape;
    if (isNew) tint.setScalar(.72+.28*(point.shade ?? 1));
    for (const [i,part] of parts.entries()) {
      const spec=specs[i];
      if (spec.tag==="label") {
        placePart(part,index,point,y,spec,spread,height,w*.44*pull,h*.23*pull,1-pull,1-pull,1-pull);
      } else if (spec.tag==="cap") {
        const size=turn>.96 ? 0 : 1;
        placePart(part,index,point,y,spec,spread,height,0,h*.57*turn,size,size,size,turn*Math.PI*2);
      } else {
        placePart(part,index,point,y,spec,spread,height);
      }
      if (isNew) {
        part.setColorAt(index,tint);
        updateRange(part.instanceColor,index,3);
      }
    }
  }

  function hit(id,ray) {
    const index=slots.get(id);
    if (index===undefined) return Infinity;
    caster.ray.copy(ray);
    intersections.length=0;
    for (const part of parts) {
      pickMesh.geometry=part.geometry;
      pickMesh.material=part.material;
      part.getMatrixAt(index,pickMesh.matrixWorld);
      pickMesh.matrixWorld.premultiply(part.matrixWorld);
      pickMesh.raycast(caster,intersections);
    }
    let distance=Infinity;
    for (const intersection of intersections) distance=Math.min(distance,intersection.distance);
    return distance;
  }
  return {pose,hit};
}

function dirtField(parent,count,sphere) {
  const batch=count ? instanceBatch(parent,[{geometry:dirtGeometry,material:dirtDecal(),tag:"dirt"}],count,sphere) : undefined;
  return (point,y,visible,prep,action,shape)=>{
    if (!batch || !point.dirty) return;
    const wash=action?.kind==="wash" ? action.fraction : prep.washProgress ?? 0;
    const size=1-wash;
    const index=batch.slot(point.id,visible && !prep.washed && size>0);
    if (index<0) return;
    const [w,h,d]=wasteById[point.variant].size;
    const spec={at:[0,h*.45,d*.503],rotation:[0,0,-.15]};
    const mesh=batch.parts[0];
    placePart(mesh,index,point,y,spec,shape.spread,shape.height,0,0,w*1.02*size,h*.74*size);
    tint.setScalar(.85+.15*(point.shade ?? 1));
    mesh.setColorAt(index,tint);
    updateRange(mesh.instanceColor,index,3);
  };
}

export function makePileField(scene,layout,jobs) {
  const parent=new THREE.Group();
  scene.add(parent);
  const {points,minX,maxX,minZ,maxZ}=layout;
  const sphere=new THREE.Sphere(new THREE.Vector3((minX+maxX)/2,1.8,(minZ+maxZ)/2),
    Math.hypot((maxX-minX)/2,3,(maxZ-minZ)/2)+1);
  const indexById=new Map(points.map((point,index)=>[point.id,index]));
  const levels=Float64Array.from(points,point=>point.y);
  const settled=levels.slice();
  const tops=new Float64Array(points.length);
  const falling=new Map();
  const pending=new Set();
  let needsSettling=true;
  let initial=true;
  const variants=new Map();
  const pickGrid=new Map();
  const pointBounds=new THREE.Vector3();
  let pickPadding=.11;
  let dirtCount=0;
  for (const point of points) {
     const job=jobs[point.type];
    if (!job.stock[point.id]) continue;
    pending.add(point.id);
    if (!variants.has(point.variant)) variants.set(point.variant,{count:0,bounds:new THREE.Box3()});
    const variant=variants.get(point.variant);
    variant.count++;
    variant.bounds.expandByPoint(pointBounds.set(point.x,point.y,point.z));
    if (point.dirty && !job.prep[point.id]?.washed) dirtCount++;
    const key=Math.floor(point.x)+"/"+Math.floor(point.z);
    if (!pickGrid.has(key)) pickGrid.set(key,[]);
    pickGrid.get(key).push(point);
    const [width,,depth]=wasteDimensions(point,true);
    pickPadding=Math.max(pickPadding,(width+depth)/2);
  }
   const shadow=shadowField(parent,pending.size,sphere);
  const dirt=dirtField(parent,dirtCount,sphere);
  const sets=new Map(Array.from(variants,([variant,{count,bounds}])=>{
    // Keep coverage for the original stack level as well as fallen pieces.
    bounds.min.y=0;
    bounds.expandByScalar(.75);
    return [variant,instances(parent,variant,count,bounds.getBoundingSphere(new THREE.Sphere()))];
  }));
  let previousMotion;
  return {
    group:parent,
    dispose() {
      parent.traverse(part=>{if (part.isInstancedMesh) part.dispose();});
      parent.removeFromParent();
    },
    elevation:point=>levels[indexById.get(point.id)] ?? point.y,
    hitDistance(id,ray) {
      const variant=points[indexById.get(id)]?.variant;
      return sets.get(variant)?.hit(id,ray) ?? Infinity;
    },
    blocks(x,z,jobs) {
      const padding=pickPadding+.23;
      for (let i=Math.floor(x-padding);i<=Math.floor(x+padding);i++) {
        for (let j=Math.floor(z-padding);j<=Math.floor(z+padding);j++) {
          for (const point of pickGrid.get(i+"/"+j) ?? []) {
            const job=jobs[point.type];
            if (!job.stock[point.id]) continue;
            const pressed=job.prep[point.id]?.prepared && compressible(point);
            if (wasteBlocks(point,levels[indexById.get(point.id)],x,z,pressed)) return true;
          }
        }
      }
      return false;
    },
    candidates(x,z,endX,endZ) {
      const fromX=Math.floor(Math.min(x,endX)-pickPadding);
      const toX=Math.floor(Math.max(x,endX)+pickPadding);
      const fromZ=Math.floor(Math.min(z,endZ)-pickPadding);
      const toZ=Math.floor(Math.max(z,endZ)+pickPadding);
      const found=[];
      for (let i=fromX;i<=toX;i++) {
        for (let j=fromZ;j<=toZ;j++) {
          const bucket=pickGrid.get(i+"/"+j);
          if (bucket) found.push(...bucket);
        }
      }
      return found.sort((a,b)=>a.id-b.id);
    },
    invalidate(point) {
      pending.add(point.id);
      needsSettling=true;
    },
    update(jobs,motion,now,reducedMotion) {
      const sample=motion?.sampleId;
      const active=indexById.has(sample) ? motion : undefined;
      if (previousMotion!==active) {
        if (previousMotion) pending.add(previousMotion.sampleId);
        if (active) pending.add(sample);
        previousMotion=active;
      }
      if (needsSettling) {
        settleCell(points,jobs,settled,tops,(point,y)=>{
          const index=indexById.get(point.id);
          settled[index]=y;
          if (initial || reducedMotion) {
            levels[index]=y;
            pending.add(point.id);
          } else {
            falling.set(point.id,{from:levels[index],to:y,start:now});
          }
        });
        needsSettling=false;
        initial=false;
      }
      for (const [id,fall] of falling) {
        const index=indexById.get(id);
        const progress=Math.min(1,(now-fall.start)/185);
        levels[index]=THREE.MathUtils.lerp(fall.from,fall.to,progress*progress);
        pending.add(id);
        if (progress===1) falling.delete(id);
      }
      for (const id of pending) {
        const index=indexById.get(id);
        const point=points[index];
        const job=jobs[point.type];
        const action=id===active?.sampleId ? active : undefined;
        const y=levels[index];
        const visible=Boolean(job.stock[id] && !action?.isolated);
        const prep=job.prep[id] ?? {};
        const progress=visible ? wasteProgress(point,prep,action) : undefined;
        const shape=progress ? pressShape(point.type,progress.press) : undefined;
        sets.get(point.variant)?.pose(point,y,visible,progress,shape);
        shadow(point,y,visible);
        dirt(point,y,visible,prep,action,shape);
      }
      pending.clear();
    },
  };
}

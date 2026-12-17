import * as THREE from "./vendor/three.module.min.js";
import {forearmLength,solveArm,upperArmLength} from "./arm-ik.js?v=11";
import {handSurface} from "./hand-skin.js?v=9";
import {randomFrom,texture} from "./visuals3d.js?v=5";

const circularSegments=16;
const blend=THREE.MathUtils.lerp;
let armSurfaces;

function surfaces() {
  if (armSurfaces) return armSurfaces;
  const weave=texture(128,128,(c,w,h)=>{
    c.fillStyle="#a8aeb0";
    c.fillRect(0,0,w,h);
    for (let y=0;y<h;y+=4) {
      for (let x=0;x<w;x+=4) {
        const offset=y%8===0 ? 0 : 2;
        c.fillStyle="#90999e";
        c.fillRect((x+offset)%w,y,2,3);
        c.fillStyle="#c6ccce";
        c.fillRect((x+offset+1)%w,y,2,1);
      }
    }
  });
  weave.wrapS=weave.wrapT=THREE.RepeatWrapping;
  weave.repeat.set(6,5);

  const skinGrain=texture(128,128,(c,w,h)=>{
    const pixels=c.createImageData(w,h);
    const random=randomFrom(2657);
    for (let i=0;i<pixels.data.length;i+=4) {
      const grain=134+Math.floor(random()*72);
      pixels.data.set([grain,grain,grain,255],i);
    }
    c.putImageData(pixels,0,0);
  });
  skinGrain.colorSpace=THREE.NoColorSpace;
  armSurfaces={
    skin:new THREE.MeshPhysicalMaterial({color:"#c99074",roughness:.63,clearcoat:.13,
      clearcoatRoughness:.56,bumpMap:skinGrain,bumpScale:.00055,vertexColors:true}),
    sleeve:new THREE.MeshStandardMaterial({color:"#465951",map:weave,roughness:.92}),
    cuff:new THREE.MeshStandardMaterial({color:"#38473f",map:weave,roughness:.9}),
    thread:new THREE.MeshStandardMaterial({color:"#78897e",roughness:.9}),
  };
  return armSurfaces;
}

// Sleeve cross-sections run along the forearm, away from the wrist.
function loft(stations,material) {
  const vertices=[];
  const uvs=[];
  const indices=[];
  const last=stations.length-1;
  stations.forEach(([z,x,y,width,height],index)=>{
    for (let i=0;i<=circularSegments;i++) {
      const angle=(i%circularSegments)/circularSegments*Math.PI*2;
      const dorsal=Math.sin(angle);
      const across=Math.cos(angle);
      vertices.push(x+across*width,y+dorsal*height,z);
      uvs.push(i/circularSegments,index/last);
      if (index<last && i<circularSegments) {
        const a=index*(circularSegments+1)+i;
        const b=a+circularSegments+1;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
    }
  });
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normals=geometry.attributes.normal;
  const edge=new THREE.Vector3();
  const other=new THREE.Vector3();
  for (let i=0;i<=last;i++) {
    const start=i*(circularSegments+1);
    const end=start+circularSegments;
    edge.fromBufferAttribute(normals,start).add(other.fromBufferAttribute(normals,end)).normalize();
    normals.setXYZ(start,edge.x,edge.y,edge.z);
    normals.setXYZ(end,edge.x,edge.y,edge.z);
  }
  return new THREE.Mesh(geometry,material);
}

function digit(palm,side,skeleton,{x,y,z,length,width,depth,splay,restYaw=0}) {
  const anchor=new THREE.Group();
  anchor.position.set(side*x,y,z);
  anchor.rotation.y=side*restYaw;
  palm.add(anchor);
  const index=skeleton.length;
  const joints=[];
  const lengths=(restYaw ? [.52,.48] : [.44,.32,.24]).map(portion=>length*portion);
  let current=anchor;
  for (const segment of lengths) {
    const joint=new THREE.Bone();
    current.add(joint);
    skeleton.push(joint);
    joints.push(joint);
    const tip=new THREE.Group();
    tip.position.z=-segment;
    joint.add(tip);
    current=tip;
  }
  return {anchor,joints,splay:side*splay,lengths,tip:current,x,y,z,width,depth,index,restYaw};
}

export function makeWorkArm(side) {
  const mat=surfaces();
  const root=new THREE.Bone();
  const wrist=new THREE.Bone();
  const palm=new THREE.Group();
  wrist.position.set(side*.007,-.028,.071);
  palm.position.copy(wrist.position).negate();
  wrist.add(palm);
  root.add(wrist);

  const sleeve=new THREE.Group();
  sleeve.position.copy(wrist.position);
  sleeve.add(loft([
    [forearmLength+.01,0,0,.054,.050],[.22,0,0,.052,.047],[.134,0,0,.047,.042],
    [.064,0,0,.043,.037],[.024,0,0,.039,.034],[.004,0,0,.038,.032],
  ],mat.sleeve));
  sleeve.add(loft([
    [.033,0,0,.043,.035],[.026,0,0,.046,.037],[.012,0,0,.044,.037],
    [.001,0,0,.043,.036],[-.011,0,0,.039,.032],
  ],mat.cuff));
  sleeve.add(loft([
    [.026,0,0,.046,.037],[.024,0,0,.0465,.0375],[.022,0,0,.045,.037],
  ],mat.thread));

  const upper=loft([
    [upperArmLength,0,0,.073,.058],[.243,0,0,.068,.055],[.149,0,0,.064,.053],
    [.064,0,0,.059,.052],[.004,0,0,.053,.049],[-.011,0,0,.049,.046],
  ],mat.sleeve);
  const elbowCap=new THREE.Mesh(new THREE.SphereGeometry(1,16,10),mat.sleeve);
  elbowCap.scale.set(.054,.050,.053);
  root.add(sleeve,upper,elbowCap);

  const skeleton=[root,wrist];
  const fingers=[
    {x:-.030,y:.003,z:-.041,length:.065,width:.0103,depth:.0092,splay:.055},
    {x:-.010,y:.003,z:-.050,length:.075,width:.0101,depth:.0094,splay:.009},
    {x:.009,y:.001,z:-.048,length:.068,width:.0091,depth:.0086,splay:-.075},
    {x:.027,y:-.002,z:-.040,length:.054,width:.0078,depth:.0076,splay:-.18},
  ].map(finger=>digit(palm,side,skeleton,finger));
  const thumb=digit(palm,side,skeleton,{x:-.034,y:-.009,z:.003,length:.058,
    width:.011,depth:.010,splay:.83,restYaw:.69});

  const skin=handSurface(side,fingers,thumb,mat.skin);
  root.add(skin);
  root.updateMatrixWorld(true);
  skin.bind(new THREE.Skeleton(skeleton),root.matrixWorld);
  return {root,wrist,palm,fingers,thumb,sleeve,upper,elbowCap,skin,
    shoulder:new THREE.Vector3(),elbow:new THREE.Vector3(),handJoint:new THREE.Vector3()};
}

const linkAxis=new THREE.Vector3(0,0,1);
const digitToTarget=new THREE.Vector3();
const targetWrist=new THREE.Vector3();
const elbowPole=new THREE.Vector3();
const axis=new THREE.Vector3();
const localElbow=new THREE.Vector3();
const localShoulder=new THREE.Vector3();
const wristBack=new THREE.Vector3();
const reachAxis=new THREE.Vector3();
const preferredBend=new THREE.Vector3();
const handShift=new THREE.Vector3();
const digitCorrection=new THREE.Quaternion();
const wantedWrist=new THREE.Quaternion();
const inverseArm=new THREE.Quaternion();
const wristCorrection=new THREE.Quaternion();
const limit=THREE.MathUtils.clamp;

export function articulateWorkArm(arm,body,side,aspect) {
  const {root,wrist,sleeve,upper,elbowCap,shoulder,elbow,handJoint}=arm;
  shoulder.set(side*.255*Math.min(aspect,1),-.275,-.245).sub(body);
  targetWrist.copy(wrist.position).applyQuaternion(root.quaternion).add(root.position);
  reachAxis.subVectors(targetWrist,shoulder).normalize();
  elbowPole.set(side*.70,-.55,.12).normalize();
  if (arm.contact) {
    preferredBend.copy(linkAxis).applyQuaternion(wrist.quaternion).applyQuaternion(root.quaternion);
    preferredBend.addScaledVector(reachAxis,-preferredBend.dot(reachAxis)).normalize();
    elbowPole.addScaledVector(reachAxis,-elbowPole.dot(reachAxis)).normalize();
    if (elbowPole.dot(preferredBend)>-.55) elbowPole.lerp(preferredBend,.55);
  }
  solveArm(shoulder,targetWrist,elbowPole,elbow,handJoint);
  handShift.subVectors(handJoint,targetWrist);
  root.position.add(handShift);

  inverseArm.copy(root.quaternion).invert();
  localElbow.copy(elbow).sub(root.position).applyQuaternion(inverseArm);
  localShoulder.copy(shoulder).sub(root.position).applyQuaternion(inverseArm);
  axis.subVectors(localElbow,wrist.position).normalize();
  sleeve.position.copy(wrist.position);
  sleeve.quaternion.setFromUnitVectors(linkAxis,axis);
  elbowCap.position.copy(localElbow);
  upper.position.copy(localElbow);
  upper.quaternion.setFromUnitVectors(linkAxis,localShoulder.sub(localElbow).normalize());

  wristBack.copy(linkAxis).applyQuaternion(wrist.quaternion);
  const angle=wristBack.angleTo(axis);
  wantedWrist.copy(wrist.quaternion);
  if (angle>.85) {
    // Rotate around the wrist pivot to keep the hand inside its flexion limit.
    wristCorrection.setFromUnitVectors(wristBack,axis).slerp(restWrist,.85/angle);
    wrist.quaternion.premultiply(wristCorrection);
  }
  if (arm.contact?.alpha>.95 && (angle>.85 || handShift.lengthSq()>1e-7)) {
    digitCorrection.copy(wrist.quaternion).invert().multiply(wantedWrist);
    handShift.applyQuaternion(inverseArm).applyQuaternion(wantedWrist.invert());
    const {contacts,thumb,depth,indexOnly}=arm.contact;
    const retarget=point=>point.clone().sub(wrist.position).sub(handShift)
      .applyQuaternion(digitCorrection).add(wrist.position);
    arm.fingers.forEach((finger,i)=>{
      if (!indexOnly || i===0) touchDigit(finger,retarget(contacts[i]),depth,1);
    });
    touchDigit(arm.thumb,retarget(thumb),0,1,true);
  }
}

// Solve the first two joints against the fingertip target. The distal joint
// keeps a small bend so the pad meets the surface instead of pointing into it.
function touchDigit(digit,target,distal,alpha,isThumb=false) {
  const [first,middle,last=0]=digit.lengths;
  const {joints,anchor}=digit;
  digitToTarget.copy(target).sub(anchor.position);
  const aim=Math.atan2(-digitToTarget.x,-digitToTarget.z);
  const thumbSide=Math.sign(digit.splay);
  const rotation=isThumb ? thumbSide*limit(aim*thumbSide,.25,1.18) : limit(aim,-.32,.32);
  const ahead=-digitToTarget.x*Math.sin(rotation)-digitToTarget.z*Math.cos(rotation);
  const depth=-digitToTarget.y;
  const outer=Math.hypot(middle+last*Math.cos(distal),last*Math.sin(distal));
  const distance=limit(Math.hypot(ahead,depth),Math.abs(first-outer)+.0002,first+outer-.0002);
  const bend=Math.acos(limit((distance*distance-first*first-outer*outer)/(2*first*outer),-1,1));
  const angle=Math.atan2(depth,ahead)-Math.atan2(outer*Math.sin(bend),first+outer*Math.cos(bend));
  const middleAngle=bend-Math.atan2(last*Math.sin(distal),middle+last*Math.cos(distal));

  anchor.rotation.y=blend(anchor.rotation.y,rotation,alpha);
  anchor.rotation.z=blend(anchor.rotation.z,0,alpha);
  joints[0].rotation.x=blend(joints[0].rotation.x,-limit(angle,-.24,isThumb ? .92 : 1.22),alpha);
  joints[1].rotation.x=blend(joints[1].rotation.x,-limit(middleAngle,0,isThumb ? 1.15 : 1.55),alpha);
  if (last) joints[2].rotation.x=blend(joints[2].rotation.x,-distal,alpha);
}

export function gripWorkHand(arm,contacts,thumb,depth,alpha,indexOnly=false) {
  arm.contact={contacts,thumb,depth,alpha,indexOnly};
  arm.wrist.quaternion.slerp(restWrist,alpha);
  arm.fingers.forEach((finger,index)=>{
    if (indexOnly && index>0) {
      const {anchor,joints,splay}=finger;
      anchor.rotation.y=blend(anchor.rotation.y,splay*.8,alpha);
      anchor.rotation.z=blend(anchor.rotation.z,0,alpha);
      joints.forEach((joint,j)=>{joint.rotation.x=blend(joint.rotation.x,-.18-j*.095,alpha);});
    } else touchDigit(finger,contacts[index],depth,alpha);
  });
  touchDigit(arm.thumb,thumb,0,alpha,true);
}

const nozzleContacts=[
  new THREE.Vector3(-.027,-.015,-.085),new THREE.Vector3(-.017,-.023,-.086),
  new THREE.Vector3(-.007,-.030,-.087),new THREE.Vector3(.001,-.037,-.087),
];
const nozzleThumb=new THREE.Vector3(-.031,.006,-.077);

export function gripNozzle(arm,alpha) {
  arm.fingers.forEach((finger,index)=>touchDigit(finger,nozzleContacts[index],.56,alpha));
  touchDigit(arm.thumb,nozzleThumb,0,alpha,true);
}

const restWrist=new THREE.Quaternion();

export function poseWorkHand(arm,side,{curl,spread,brace,wristPitch,wristYaw,wristRoll},alpha) {
  const {wrist,fingers,thumb}=arm;
  arm.contact=undefined;
  wrist.rotation.x=blend(wrist.rotation.x,limit(wristPitch,-.28,.30),alpha);
  wrist.rotation.y=blend(wrist.rotation.y,limit(wristYaw,-.20,.20),alpha);
  wrist.rotation.z=blend(wrist.rotation.z,limit(wristRoll,-.34,.34),alpha);
  fingers.forEach(({anchor,joints,splay},index)=>{
    const grip=limit(curl+index*.054,0,1.05);
    anchor.rotation.y=blend(anchor.rotation.y,splay*(.42+spread),alpha);
    anchor.rotation.z=blend(anchor.rotation.z,side*.025*(index-1),alpha);
    joints[0].rotation.x=blend(joints[0].rotation.x,-.085-grip*.91,alpha);
    joints[1].rotation.x=blend(joints[1].rotation.x,-.11-grip*.82,alpha);
    joints[2].rotation.x=blend(joints[2].rotation.x,-.10-grip*.43,alpha);
  });
  thumb.anchor.rotation.y=blend(thumb.anchor.rotation.y,thumb.splay*(.88+spread*.32-brace*.5),alpha);
  thumb.anchor.rotation.z=blend(thumb.anchor.rotation.z,-side*(.13+brace*.56),alpha);
  thumb.joints[0].rotation.x=blend(thumb.joints[0].rotation.x,-.19-curl*.51,alpha);
  thumb.joints[1].rotation.x=blend(thumb.joints[1].rotation.x,-.15-curl*.64,alpha);
}

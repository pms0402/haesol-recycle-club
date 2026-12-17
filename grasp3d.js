import * as THREE from "./vendor/three.module.min.js";
import {gripWorkHand,reachWorkSleeve} from "./hands3d.js?v=9";
import {pressShape,wasteById} from "./waste.js";
import {poseWaste,showWaste,wasteProgress} from "./waste3d.js?v=7";

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const Y=V(0,1,0);
const Z=V(0,0,1);
const clamp=THREE.MathUtils.clamp;
const smooth=THREE.MathUtils.smoothstep;
const basis=new THREE.Matrix4();
const inverse=new THREE.Quaternion();
const turn=new THREE.Quaternion();
const roundForms=new Set(["water","family","soda","juice","flat","sauce","cup","bowl",
  "can","tin","ribbed","dented","roll"]);

export function viewPose(camera,x,y,z,rotation,scale,depthLimit=.94) {
  inverse.copy(camera.quaternion).invert();
  const position=V(x,y,z).sub(camera.position).applyQuaternion(inverse);
  // Preserve the projection of floor items near the outer edge of pickup reach.
  const depthScale=Math.min(1,depthLimit/Math.max(.05,-position.z));
  return {
    position:position.multiplyScalar(depthScale),
    rotation:inverse.clone().multiply(rotation),
    scale:scale*depthScale,
  };
}

export function floorGripPose(camera,point,y) {
  turn.setFromEuler(new THREE.Euler(point.tilt ?? 0,point.angle,(point.tilt ?? 0)*-.5));
  return viewPose(camera,point.x,y,point.z,turn,point.scale);
}

export function blendGripPose(from,to,amount) {
  return {
    position:from.position.clone().lerp(to.position,amount),
    rotation:from.rotation.clone().slerp(to.rotation,amount),
    scale:THREE.MathUtils.lerp(from.scale,to.scale,amount),
  };
}

export function carryGripPose(point,sway=0,aspect=1) {
  const info=wasteById[point.variant];
  const footprint=Math.max(info.size[0],info.size[2])*point.scale;
  const wide=footprint>.17;
  const distance=.55+Math.max(0,footprint-.16)*.78/Math.min(aspect,1);
  return {
    position:V(wide ? 0 : .128*Math.min(aspect,1),-.255+sway,-distance),
    rotation:new THREE.Quaternion().setFromEuler(new THREE.Euler(.21,-.24,-.085+sway*2)),
    scale:point.scale,
  };
}

function extent(vector,w,d) {
  return (Math.abs(vector.x)*w+Math.abs(vector.z)*d)/2;
}

function sideNormal(right,side) {
  return Math.abs(right.x)>Math.abs(right.z) ? V(Math.sign(right.x)*side) :
    V(0,0,Math.sign(right.z)*side);
}

function frameFor(normal,toward) {
  const forward=toward.clone().addScaledVector(normal,-toward.dot(normal)).normalize();
  const right=forward.clone().cross(normal).normalize();
  const orientation=new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(right,normal,forward.clone().negate()));
  return {forward,right,orientation};
}

function inHand(point,anchor,rotation) {
  return point.clone().sub(anchor).applyQuaternion(inverse.copy(rotation).invert());
}

function wrapAround(normal,forward,radius,depth,angle) {
  return normal.clone().multiplyScalar(radius*Math.cos(angle)+.007)
    .addScaledVector(forward,depth*Math.sin(angle));
}

export function createGraspDisplay(scene,hands) {
  const item=new THREE.Group();
  scene.add(item);
  let sample;

  function show(point,prep,motion,pose) {
    if (point!==sample) {
      showWaste(item,point.variant,1);
      sample=point;
    }
    const progress=wasteProgress(point,prep,motion);
    const {height,spread}=pressShape(point.type,progress.press);
    item.visible=true;
    item.position.copy(pose.position);
    item.quaternion.copy(pose.rotation);
    item.scale.set(pose.scale*spread,pose.scale*height,pose.scale*spread);
    poseWaste(item,point.variant,progress);
    const info=wasteById[point.variant];
    const [w,h,d]=info.size.map((size,index)=>size*pose.scale*(index===1 ? height : spread));
    return {point,info,w,h,d,progress,pose};
  }

  function touch(target,{style,reach=1,close=1,aspect=1}) {
    const {pose,info,w,h,d,progress}=target;
    const front=pose.position.clone().negate().applyQuaternion(inverse.copy(pose.rotation).invert());
    front.y=0;
    if (front.lengthSq()<.01) front.copy(Z);
    front.normalize();
    const cameraRight=Y.clone().cross(front);
    const away=front.clone().negate();
    const flat=style==="press";
    const part=style==="part";
    const handle=style==="handle";
    const tiny=!roundForms.has(info.form) && Math.max(w,h,d)<.096;
    const twoHands=flat || handle || w>.16 || (roundForms.has(info.form) && w>.14) || (part && h>.10);
    for (const [index,arm] of hands.arms.entries()) {
      const side=index===0 ? -1 : 1;
      if (!twoHands && side<0) continue;
      const manipulating=part && side>0;
      const pinching=manipulating || tiny;
      const normal=flat || pinching ? Y : sideNormal(cameraRight,side);
      const toward=manipulating ? away.clone().multiplyScalar(.58).addScaledVector(cameraRight,-.81) : away;
      if (manipulating && progress.effect==="twist") toward.applyAxisAngle(normal,progress.turn*.48);
      const {forward,right,orientation}=frameFor(normal,toward);
      let anchor;
      let contacts;
      let thumb;
      if (flat) {
        const palm=cameraRight.clone().multiplyScalar(side*Math.min(w*.26,.107));
        palm.y=h+.019;
        anchor=palm.clone().addScaledVector(forward,-.054);
        contacts=arm.fingers.map(({anchor:finger})=>palm.clone().addScaledVector(right,finger.position.x*.94)
          .addScaledVector(forward,Math.min(.054,d*.35)).addScaledVector(normal,-.008));
        thumb=palm.clone().addScaledVector(right,-side*.036).addScaledVector(forward,-.018);
      } else if (pinching) {
        const tape=manipulating && progress.effect==="tape";
        const label=manipulating && progress.effect==="peel";
        const lid=manipulating && progress.effect==="open";
        const targetHeight=!manipulating ? h*.76 : tape ? h*(1.02+progress.pull*.23)
          : label ? h*(.49+progress.pull*.23) : h*((lid ? .91 : .99)+progress.turn*.57);
        const tip=V(tape || label ? w*progress.pull*.44 : 0,targetHeight,0);
        if (tape || label || lid) tip.addScaledVector(front,d*(tape ? .28 : .43));
        anchor=tip.clone().addScaledVector(normal,.028).addScaledVector(forward,-.079)
          .addScaledVector(right,side*.022);
        contacts=arm.fingers.map(({anchor:finger})=>tip.clone().addScaledVector(right,finger.position.x+side*.025)
          .addScaledVector(normal,.005));
        thumb=tip.clone().addScaledVector(right,-side*.012).addScaledVector(normal,-.004);
      } else {
        const half=extent(normal,w,d);
        const depth=extent(forward,w,d);
        const cylinder=roundForms.has(info.form);
        const cornerHold=!cylinder && !handle && twoHands;
        const center=V(0,h*(handle ? .89 : cornerHold ? .76 : .51),0);
        const offset=clamp(depth*.5,.012,.04);
        const wristAt=cornerHold ? -depth-.008 : -.056+offset*.15;
        const fingersAt=cornerHold ? wristAt+.094 : Math.min(depth*.66,handle ? .025 : .042);
        anchor=center.clone().addScaledVector(normal,half+.025).addScaledVector(forward,wristAt);
        contacts=arm.fingers.map(({anchor:finger},fingerIndex)=>{
          const edge=cylinder ? wrapAround(normal,forward,half,depth,.58+fingerIndex*.075) :
            normal.clone().multiplyScalar(half+.007).addScaledVector(forward,fingersAt);
          edge.add(center);
          edge.y=clamp(edge.y+right.y*finger.position.x*.99,.008,Math.max(.008,h-.006));
          return edge;
        });
        thumb=center.clone().addScaledVector(normal,half+(cornerHold ? -.006 : .005))
          .addScaledVector(forward,cornerHold ? wristAt+.035 : -Math.min(.026,depth*.56))
          .addScaledVector(right,-side*Math.min(.035,h*.24));
        if (cornerHold) thumb.y=Math.max(thumb.y,h+.004);
      }

      const retreat=(1-close)*.022;
      anchor.addScaledVector(normal,retreat);
      const open=target=>target.clone().addScaledVector(normal,(1-close)*.038);
      const elbow=V(side*.285*Math.min(aspect,1),-.455,-.15).sub(hands.root.position);
      const position=anchor.clone().applyQuaternion(pose.rotation).add(pose.position).sub(hands.root.position);
      if (roundForms.has(info.form) && !manipulating) {
        const forearm=elbow.clone().sub(position).applyQuaternion(inverse.copy(pose.rotation).invert());
        forearm.addScaledVector(normal,-forearm.dot(normal));
        const back=forward.clone().negate();
        const angle=Math.atan2(normal.dot(back.clone().cross(forearm)),back.dot(forearm));
        orientation.premultiply(turn.setFromAxisAngle(normal,clamp(angle,-.68,.68)));
      }
      arm.root.position.lerp(position,reach);
      arm.root.quaternion.slerp(pose.rotation.clone().multiply(orientation),reach);
      gripWorkHand(arm,contacts.map(t=>inHand(open(t),anchor,orientation)),inHand(open(thumb),anchor,orientation),
        flat ? .12 : pinching ? .55 : .48,reach,pinching);
      reachWorkSleeve(arm,elbow,reach);
    }
  }

  function captureHands() {
    return hands.arms.map(({root,wrist,fingers,thumb,sleeve,cloth})=>({
      position:root.position.clone().add(hands.root.position),
      rotation:root.quaternion.clone(),
      joints:[wrist,sleeve,...fingers.flatMap(finger=>[finger.anchor,...finger.joints]),thumb.anchor,...thumb.joints]
        .map(joint=>joint.quaternion.clone()),
      sleeveLength:cloth.scale.z,
    }));
  }

  function shiftHands(from,amount) {
    hands.arms.forEach(({root,wrist,fingers,thumb,sleeve,cloth},index)=>{
      const start=from[index];
      root.position.lerp(start.position.clone().sub(hands.root.position),1-amount);
      root.quaternion.slerp(start.rotation,1-amount);
      const joints=[wrist,sleeve,...fingers.flatMap(finger=>[finger.anchor,...finger.joints]),thumb.anchor,...thumb.joints];
      joints.forEach((joint,i)=>joint.quaternion.slerp(start.joints[i],1-amount));
      cloth.scale.z=THREE.MathUtils.lerp(start.sleeveLength,cloth.scale.z,amount);
    });
  }

  function holdCarrier(root,w,d,aspect) {
    root.updateWorldMatrix(true,false);
    const pose={position:root.getWorldPosition(V()),rotation:root.getWorldQuaternion(new THREE.Quaternion())};
    touch({pose,info:{},w,h:.088,d,progress:{}},{style:"handle",aspect});
  }

  return {item,show,touch,holdCarrier,captureHands,shiftHands};
}

export function reachProgress(age,reduced) {
  return reduced ? 1 : smooth(age,18,175);
}

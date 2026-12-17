import * as THREE from "./vendor/three.module.min.js";

export const upperArmLength=.315;
export const forearmLength=.276;
const rad=THREE.MathUtils.degToRad;
const limit=THREE.MathUtils.clamp;
const hingeRange=[rad(4),rad(145)];
const reachAt=angle=>Math.sqrt(upperArmLength**2+forearmLength**2+2*upperArmLength*forearmLength*Math.cos(angle));
const reachRange=[reachAt(hingeRange[1]),reachAt(hingeRange[0])];
const ray=new THREE.Vector3();
const bend=new THREE.Vector3();
const across=new THREE.Vector3();
const reverseAxis=new THREE.Vector3(0,0,-1);
const up=new THREE.Vector3();
const upper=new THREE.Vector3();
const lower=new THREE.Vector3();
const basis=new THREE.Matrix4();
const xAxis=new THREE.Vector3(1,0,0);
const yAxis=new THREE.Vector3(0,1,0);
const zAxis=new THREE.Vector3(0,0,1);
const palmTurn=new THREE.Quaternion().setFromAxisAngle(yAxis,Math.PI);
const neutral=new THREE.Quaternion();
const wristTarget=new THREE.Quaternion();
const wristAngles=new THREE.Euler(0,0,0,"ZXY");
const twist=new THREE.Quaternion();

export function solveArm(shoulder,target,pole,elbow,wrist) {
  ray.subVectors(target,shoulder);
  const distance=ray.length();
  if (distance<1e-7) ray.set(0,0,-1);
  else ray.divideScalar(distance);

  const reach=limit(distance,reachRange[0],reachRange[1]);
  const along=(upperArmLength**2-forearmLength**2+reach**2)/(2*reach);
  const height=Math.sqrt(Math.max(0,upperArmLength**2-along**2));
  bend.copy(pole).addScaledVector(ray,-pole.dot(ray));
  if (bend.lengthSq()<1e-7) {
    bend.set(Math.abs(ray.x)<.9 ? 1 : 0,Math.abs(ray.x)<.9 ? 0 : 1,0);
    bend.addScaledVector(ray,-bend.dot(ray));
  }
  elbow.copy(shoulder).addScaledVector(ray,along).addScaledVector(bend.normalize(),height);
  wrist.copy(shoulder).addScaledVector(ray,reach);
}

export function makeArmPose() {
  return {
    shoulder:new THREE.Quaternion(),
    hand:new THREE.Quaternion(),
    elbow:0,roll:0,neutralRoll:0,wristFlexion:0,wristDeviation:0,
  };
}

export function orientArm(shoulder,elbow,wrist,wantedHand,side,pose) {
  upper.subVectors(elbow,shoulder).normalize();
  lower.subVectors(wrist,elbow).normalize();
  across.crossVectors(upper,lower).normalize();
  up.crossVectors(upper,across);
  pose.shoulder.setFromRotationMatrix(basis.makeBasis(across,up,upper));
  pose.elbow=upper.angleTo(lower);

  // The neutral forearm has its thumb side up, like a handshake.
  pose.neutralRoll=-side*Math.PI/2;
  neutral.copy(pose.shoulder).multiply(twist.setFromAxisAngle(xAxis,pose.elbow))
    .multiply(twist.setFromAxisAngle(zAxis,pose.neutralRoll)).multiply(palmTurn);
  wristTarget.copy(neutral).invert().multiply(wantedHand).normalize();
  wristAngles.setFromQuaternion(wristTarget,"ZXY");
  const previousRoll=-pose.roll;
  const roll=previousRoll+THREE.MathUtils.euclideanModulo(
    wristAngles.z-previousRoll+Math.PI,Math.PI*2)-Math.PI;
  pose.roll=-side*limit(roll*side,-rad(80),rad(85));

  // The forearm owns the axial rotation. The wrist only flexes and deviates sideways.
  pose.wristFlexion=limit(wristAngles.x,-rad(65),rad(75));
  pose.wristDeviation=side*limit(wristAngles.y*side,-rad(29),rad(17));
  pose.hand.copy(neutral).multiply(twist.setFromAxisAngle(reverseAxis,pose.roll))
    .multiply(twist.setFromAxisAngle(xAxis,pose.wristFlexion))
    .multiply(twist.setFromAxisAngle(yAxis,pose.wristDeviation));
  return pose;
}

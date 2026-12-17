import * as THREE from "./vendor/three.module.min.js";

export const upperArmLength=.315;
export const forearmLength=.276;
const shortestReach=.18;
const longestReach=upperArmLength+forearmLength-.005;
const ray=new THREE.Vector3();
const bend=new THREE.Vector3();

export function solveArm(shoulder,target,pole,elbow,wrist) {
  ray.subVectors(target,shoulder);
  const distance=ray.length();
  if (distance<1e-7) ray.set(0,0,-1);
  else ray.divideScalar(distance);

  const reach=THREE.MathUtils.clamp(distance,shortestReach,longestReach);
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

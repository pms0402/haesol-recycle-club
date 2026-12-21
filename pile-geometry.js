import * as THREE from "./vendor/three.module.min.js";
import {wasteRecipe} from "./waste3d.js?v=7";

const recipes=new Map();

function merge(parts) {
  const positions=[];
  const normals=[];
  const uvs=[];
  const indices=[];
  for (const {geometry,at,start,count} of parts) {
    const {position,normal,uv}=geometry.attributes;
    const remapped=new Map();
    for (let i=start;i<start+count;i++) {
      const source=geometry.index?.getX(i) ?? i;
      if (!remapped.has(source)) {
        remapped.set(source,positions.length/3);
        positions.push(position.getX(source)+at[0],position.getY(source)+at[1],position.getZ(source)+at[2]);
        normals.push(normal.getX(source),normal.getY(source),normal.getZ(source));
        uvs.push(uv?.getX(source) ?? 0,uv?.getY(source) ?? 0);
      }
      indices.push(remapped.get(source));
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  return geometry;
}

export function pileRecipe(variant) {
  if (recipes.has(variant)) return recipes.get(variant);
  const result=[];
  const byMaterial=new Map();
  for (const spec of wasteRecipe(variant)) {
    // Caps, labels and parts with a local axis keep their own pivot.
    if (spec.tag!=="body" || spec.rotation.some(Boolean)) {
      result.push(spec);
      continue;
    }
    const {geometry,material}=spec;
    const groups=Array.isArray(material) ? geometry.groups :
      [{start:0,count:geometry.index?.count ?? geometry.attributes.position.count}];
    for (const group of groups) {
      const surface=Array.isArray(material) ? material[group.materialIndex] : material;
      if (!byMaterial.has(surface)) byMaterial.set(surface,[]);
      byMaterial.get(surface).push({...spec,start:group.start,count:group.count});
    }
  }
  for (const [material,parts] of byMaterial) {
    const [part]=parts;
    if (parts.length===1 && !Array.isArray(part.material)) result.push(part);
    else result.push({geometry:merge(parts),material,at:[0,0,0],rotation:[0,0,0],tag:"body"});
  }
  recipes.set(variant,result);
  return result;
}

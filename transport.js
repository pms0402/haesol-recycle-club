import {equipmentValue} from "./equipment.js";
import {wasteVolume} from "./waste.js";

const materials=["paper","plastic","metal"];

export function loadout(state) {
  return Object.fromEntries(materials.map(type=>[type,state.jobs[type].ready]));
}

export function occupiedSlots(state) {
  return materials.filter(type=>state.jobs[type].ready>0);
}

export function availableSpace(state,type,batch,baseCapacity) {
  const loaded=state.jobs[type].ready;
  const slots=equipmentValue(state,"dividers");
  if (!loaded && occupiedSlots(state).length>=slots) return 0;
  const compartmentLimit=Math.max(batch,baseCapacity*equipmentValue(state,"cart"));
  return Math.max(0,Math.min(batch,compartmentLimit-loaded));
}

export function carriedVolume(state,layout) {
  return materials.reduce((total,type)=>total+state.jobs[type].carried.reduce((volume,id)=>
    volume+wasteVolume(layout.points[id],true),0),0);
}

export function selectPieces(candidates,limit,volume,allowOversize=false) {
  const pieces=[];
  for (const point of candidates) {
    if (pieces.length>=limit) break;
    const size=wasteVolume(point,true);
    if (size>volume && !(allowOversize && !pieces.length)) continue;
    pieces.push(point);
    volume-=size;
  }
  return pieces;
}

export function selectCartPieces(state,layout,candidates,batch,machine) {
  const slots=equipmentValue(state,"dividers");
  const occupied=new Set(occupiedSlots(state));
  const countLimit=Math.max(batch,machine.capacity*equipmentValue(state,"cart"));
  const counts=loadout(state);
  let volume=machine.volume*equipmentValue(state,"cart")-carriedVolume(state,layout);
  const pieces=[];
  for (const point of candidates) {
    if (pieces.length>=batch) break;
    if (counts[point.type]>=countLimit || (!occupied.has(point.type) && occupied.size>=slots)) continue;
    const size=wasteVolume(point,true);
    if (size>volume && occupied.size) continue;
    pieces.push(point);
    counts[point.type]++;
    occupied.add(point.type);
    volume-=size;
  }
  return pieces;
}

import {equipmentLevel,equipmentValue} from "./equipment.js";

export function makePlant() {
  return {waiting:[],active:null};
}

export function plantSettings(state,handCapacity) {
  return {
    capacity:Math.max(8,Math.ceil(handCapacity*1.5))*equipmentValue(state,"lineCapacity"),
    duration:equipmentValue(state,"lineSpeed"),
  };
}

export function queueMaterial(plant,type,quantity,rate) {
  if (quantity<=0) return;
  const tail=plant.waiting.at(-1);
  if (tail?.type===type && tail.rate===rate) tail.quantity+=quantity;
  else plant.waiting.push(rate===undefined ? {type,quantity} : {type,quantity,rate});
}

export function advancePlant(plant,now,settings,onSettled) {
  const finished={};
  let cursor=now;
  const settle=(lot,quantity)=>{
    finished[lot.type]=(finished[lot.type] ?? 0)+quantity;
    onSettled?.(lot,quantity);
  };

  const active=plant.active;
  if (active) {
    if (active.readyAt>now) return finished;
    settle(active,active.quantity);
    cursor=active.readyAt;
    plant.active=null;
  }

  while (plant.waiting.length) {
    const lot=plant.waiting[0];
    const elapsedCycles=Math.floor((now-cursor)/settings.duration);
    if (elapsedCycles>0) {
      const processed=Math.min(lot.quantity,elapsedCycles*settings.capacity);
      settle(lot,processed);
      lot.quantity-=processed;
      cursor+=Math.ceil(processed/settings.capacity)*settings.duration;
      if (!lot.quantity) {
        plant.waiting.shift();
        continue;
      }
    }
    const quantity=Math.min(lot.quantity,settings.capacity);
    plant.active={...lot,quantity,startedAt:cursor,readyAt:cursor+settings.duration};
    lot.quantity-=quantity;
    if (!lot.quantity) plant.waiting.shift();
    break;
  }
  return finished;
}

export function retimePlant(plant,now,duration) {
  const active=plant.active;
  if (!active || active.readyAt<=now) return;
  const progress=Math.max(0,Math.min(1,(now-active.startedAt)/(active.readyAt-active.startedAt)));
  active.startedAt=now-progress*duration;
  active.readyAt=active.startedAt+duration;
}

export function pendingPlant(plant) {
  const counts={};
  for (const lot of [...plant.waiting,plant.active].filter(Boolean)) {
    counts[lot.type]=(counts[lot.type] ?? 0)+lot.quantity;
  }
  return counts;
}

export function robotCapacity(state,handCapacity) {
  const stage=equipmentLevel(state,"robot");
  return [0,Math.max(2,Math.ceil(handCapacity*.35)),Math.max(5,Math.ceil(handCapacity*.75)),
    Math.max(12,Math.ceil(handCapacity*1.4)),Math.max(25,Math.ceil(handCapacity*2.5))][stage];
}

export const robotTripVolume=level=>[0,12000,24000,48000,95000][level];

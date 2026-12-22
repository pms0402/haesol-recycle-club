import {compressible,wasteDimensions} from "./waste.js";

const ground=.012;
const bucketSize=.45;
export const heapFootprints=[
  [-3.58,.48,1.71,1.39,1.18], [1.62,.19,1.49,1.38,1.34],
  [-3.63,-1.98,1.71,1.32,1.47], [1.61,-2.25,1.49,1.33,1.55],
  [-3.71,-4.51,1.62,1.40,1.58], [1.61,-4.77,1.49,1.42,1.67],
  [-3.53,-7.00,1.73,1.46,1.72], [1.60,-7.19,1.48,1.47,1.84],
];

export const startPlatform={x:-2.40,z:3.62,width:1.86,depth:.90,height:.24,rampLength:.80};

export function floorHeightAt(x,z) {
  const deck=startPlatform;
  if (Math.abs(x-deck.x)>deck.width*.50 || z>deck.z+deck.depth*.50) return 0;
  const front=deck.z-deck.depth*.50;
  return deck.height*Math.max(0,Math.min(1,(z-front+deck.rampLength)/deck.rampLength));
}

function footprint(point) {
  // Reserve room for the slight widening that happens when a box or can is pressed.
  const [width,,depth]=wasteDimensions(point,compressible(point));
  const sin=Math.abs(Math.sin(point.angle));
  const cos=Math.abs(Math.cos(point.angle));
  return [(width*cos+depth*sin)*.5,(depth*cos+width*sin)*.5];
}

function bucketsAt(grid,x,z,halfX,halfZ,visit) {
  const startX=Math.floor((x-halfX)/bucketSize);
  const endX=Math.floor((x+halfX)/bucketSize);
  const startZ=Math.floor((z-halfZ)/bucketSize);
  const endZ=Math.floor((z+halfZ)/bucketSize);
  for (let i=startX;i<=endX;i++) {
    for (let j=startZ;j<=endZ;j++) visit(grid,i*128+j);
  }
}

export function packCell(points,random,hasPlatform) {
  const grid=new Map();
  const seen=new Uint32Array(points.length);
  let stamp=0;
  for (const [index,point] of points.entries()) {
    point.tilt=0;
    const [halfX,halfZ]=footprint(point);
    const height=wasteDimensions(point)[1];
    // Leave a few easy-to-reach pieces near the entrance.
    const onApron=index<100;
    let placement;
    let best=Infinity;
    for (let attempt=0;attempt<18;attempt++) {
      const pile=heapFootprints[(index+(attempt>=12 ? attempt : 0))%heapFootprints.length];
      const [centerX,centerZ,radiusX,radiusZ,peak]=pile;
      const radius=random()**.82;
      const angle=random()*Math.PI*2;
      const x=onApron ? -5.2+random()*7.95 : centerX+radiusX*radius*Math.cos(angle);
      const z=onApron ? 1.65+random()*1.44 : centerZ+radiusZ*radius*Math.sin(angle);
      const deck=startPlatform;
      const apronLane=onApron && Math.abs(x+1.0)<.48+halfX;
      const deckExit=hasPlatform && x>=deck.x-deck.width*.5-.12-halfX && x<=-.66+halfX &&
        z+halfZ>=deck.z-deck.depth*.5-deck.rampLength-.37;
      if (apronLane || deckExit || x+halfX>3.25) continue;
      const supports=[];
      let y=ground;
      let contact=0;
      const mark=++stamp;
      bucketsAt(grid,x,z,halfX,halfZ,(buckets,key)=>{
        for (const below of buckets.get(key) ?? []) {
          if (seen[below]===mark) continue;
          seen[below]=mark;
          const other=points[below];
          const dx=Math.min(x+halfX,other.x+other.halfX)-Math.max(x-halfX,other.x-other.halfX);
          const dz=Math.min(z+halfZ,other.z+other.halfZ)-Math.max(z-halfZ,other.z-other.halfZ);
          if (dx<=1e-9 || dz<=1e-9) continue;
          supports.push(below);
          if (other.top>y) {
            y=other.top;
            contact=0;
          }
          if (Math.abs(other.top-y)<=.001) contact+=dx*dz;
        }
      });
      const cover=Math.min(1,contact/(4*halfX*halfZ));
      const cap=peak*(1-radius*.55);
      const excess=Math.max(0,y+height-cap);
      const score=onApron ? y : excess*4 + (y>ground ? (1-cover)*.28 : 0) + radius*.07;
      if (score>=best) continue;
      placement={x,z,y,top:y+height,halfX,halfZ,supports};
      best=score;
      if (onApron && y===ground) break;
      if (!onApron && score<.06) break;
    }
    Object.assign(point,placement);
    const cx=-1.03;
    point.standX=onApron ? point.x : cx;
    point.standZ=onApron ? Math.min(3.82,point.z+.60) : point.z;
    point.shade=.54+random()*.21+Math.min(.25,point.y*.24);
    delete point.stack;
    bucketsAt(grid,point.x,point.z,halfX,halfZ,(buckets,key)=>{
      if (!buckets.has(key)) buckets.set(key,[]);
      buckets.get(key).push(index);
    });
  }
  return points;
}

export function settleCell(points,jobs,levels,tops,onMove) {
  for (const [index,point] of points.entries()) {
    const job=jobs[point.type];
    if (!job.stock[point.id]) {
      tops[index]=0;
      continue;
    }
    let y=ground;
    for (const support of point.supports) y=Math.max(y,tops[support]);
    const pressed=job.prep[point.id]?.prepared && compressible(point);
    tops[index]=y+wasteDimensions(point,pressed)[1];
    if (levels[index]!==y) onMove(point,y);
  }
}

export function wasteBlocks(point,y,x,z,pressed) {
  const [width,height,depth]=wasteDimensions(point,pressed);
  if (y+height<=.185 || y>=1.63) return false;
  const sin=Math.sin(point.angle),cos=Math.cos(point.angle);
  const dx=x-point.x,dz=z-point.z;
  const extraX=Math.max(0,Math.abs(dx*cos-dz*sin)-width*.5);
  const extraZ=Math.max(0,Math.abs(dx*sin+dz*cos)-depth*.5);
  return extraX*extraX+extraZ*extraZ<.23*.23;
}

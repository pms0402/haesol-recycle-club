import {compressible,wasteDimensions} from "./waste.js";

const ground=.012;
const bucketSize=.45;
export const heapFootprints=[
  [-1.56,-3.22,1.12,1.15,2.12], [1.51,-3.30,1.17,1.20,2.38],
  [-1.54,-.94,1.17,1.23,1.84], [1.59,-.83,1.10,1.14,2.16],
];
export const deckSpacing=4.8;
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

export function packCell(points,random,cell) {
  const posts=new Map();
  const seen=new Uint32Array(points.length);
  let stamp=0;
  for (const [index,point] of points.entries()) {
    point.tilt=0;
    const [halfX,halfZ]=footprint(point);
    const height=wasteDimensions(point)[1];
    const onApron=index<32;
    let placement;
    let best=Infinity;

    function consider(x,z,goal,bias) {
      const worldX=x+cell.x,worldZ=z+cell.z;
      const exit=cell.column===0 && cell.row===0 &&
        worldX+halfX>=-3.6 && worldX-halfX<=-.75 && worldZ+halfZ>=1.73;
      const sales=worldX+halfX>=3.00 && worldX-halfX<=5.36 && worldZ+halfZ>=-.02 && worldZ-halfZ<=3.52;
      const shop=cell.level===0 && worldX+halfX>2.86 && worldX-halfX<5.21 &&
        worldZ+halfZ>-3.65 && worldZ-halfZ<-1.18;
      // The southern catwalk links every lift landing to the sales counter.
      const catwalk=cell.row===0 && worldZ+halfZ>3.12;
      if (exit || sales || shop || catwalk || Math.abs(x)<.37+halfX || Math.abs(x)+halfX>2.96 ||
        z-halfZ<-4.48 || z+halfZ>1.69) return;
      let y=ground,contact=0;
      const mark=++stamp;
      bucketsAt(posts,x,z,halfX,halfZ,(buckets,key)=>{
        for (const below of buckets.get(key) ?? []) {
          if (seen[below]===mark) continue;
          seen[below]=mark;
          const other=points[below];
          const dx=Math.min(x+halfX,other.x+other.halfX)-Math.max(x-halfX,other.x-other.halfX);
          const dz=Math.min(z+halfZ,other.z+other.halfZ)-Math.max(z-halfZ,other.z-other.halfZ);
          if (dx<=1e-9 || dz<=1e-9) continue;
          if (other.top>y) {
            y=other.top;
            contact=0;
          }
          if (Math.abs(other.top-y)<.001) contact+=dx*dz;
        }
      });
      const top=y+height;
      if (top>deckSpacing-.12) return;
      const cover=Math.min(1,contact/(4*halfX*halfZ));
      const score=onApron ? y : Math.max(0,top-goal)*4+(y>ground ? (1-cover)*.22 : 0)+bias;
      if (score>=best) return;
      best=score;
      placement={x,z,y,top,halfX,halfZ};
    }

    for (let attempt=0;attempt<16;attempt++) {
      const [cx,cz,rx,rz,peak]=heapFootprints[(index+(attempt>=10 ? attempt : 0))%heapFootprints.length];
      const radius=random()**.67;
      const angle=random()*Math.PI*2;
      const x=onApron ? -2.78+random()*5.56 : cx+rx*radius*Math.cos(angle)+Math.sin(cell.id*2.1)*.10;
      const z=onApron ? -.2+random()*1.32 : cz+rz*radius*Math.sin(angle)+Math.cos(cell.id*.87)*.12;
      consider(x,z,peak*(1-radius*.44),radius*.06);
      if (best<.045) break;
    }
    if (!placement) {
      for (let x=-2.75;x<2.92;x+=.31) {
        for (let z=-4.25;z<1.60;z+=.34) consider(x,z,.9,0);
      }
    }
    if (!placement) throw new Error("No space in waste stack "+cell.id);
    Object.assign(point,placement);
    point.standX=0;
    point.standZ=point.z;
    point.shade=.52+random()*.23+Math.min(.25,point.y*.23);
    delete point.stack;
    bucketsAt(posts,point.x,point.z,halfX,halfZ,(buckets,key)=>{
      if (!buckets.has(key)) buckets.set(key,[]);
      buckets.get(key).push(index);
    });
  }
  return points;
}

export function wasteBlocks(point,y,x,z,pressed,floorY=0) {
  const [width,height,depth]=wasteDimensions(point,pressed);
  if (y+height<=floorY+.185 || y>=floorY+1.63) return false;
  const sin=Math.sin(point.angle),cos=Math.cos(point.angle);
  const dx=x-point.x,dz=z-point.z;
  const extraX=Math.max(0,Math.abs(dx*cos-dz*sin)-width*.5);
  const extraZ=Math.max(0,Math.abs(dx*sin+dz*cos)-depth*.5);
  return extraX*extraX+extraZ*extraZ<.23*.23;
}

import * as THREE from "./vendor/three.module.min.js";
import {pavingRelief,pavingTexture,plasterTexture,randomFrom,shadowTexture,texture} from "./visuals3d.js?v=5";
import {makeWorkArm} from "./hands3d.js?v=12";
import {startPlatform} from "./heap.js?v=3";

const palette = new Map();
const boxes = new Map();
const cylinders = new Map();

export function surface(color, roughness = .69, metalness = 0) {
  const key = [color, roughness, metalness].join("/");
  if (!palette.has(key)) palette.set(key, new THREE.MeshStandardMaterial({color, roughness, metalness}));
  return palette.get(key);
}

function mesh(parent, geometry, material, x, y, z, shadow = true) {
  const object = new THREE.Mesh(geometry, typeof material === "string" ? surface(material) : material);
  object.position.set(x,y,z);
  object.castShadow = shadow;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

export function group(parent, x = 0, y = 0, z = 0) {
  const part = new THREE.Group();
  part.position.set(x,y,z);
  parent.add(part);
  return part;
}

export function box(parent, x,y,z,w,h,d,material, shadow = true) {
  const key = [w,h,d].join("/");
  if (!boxes.has(key)) boxes.set(key,new THREE.BoxGeometry(w,h,d));
  return mesh(parent, boxes.get(key), material, x,y,z,shadow);
}

export function tube(parent,x,y,z,r1,r2,h,material,segments = 28) {
  const key = [r1,r2,h,segments].join("/");
  if (!cylinders.has(key)) cylinders.set(key,new THREE.CylinderGeometry(r1,r2,h,segments));
  return mesh(parent,cylinders.get(key),material,x,y,z);
}

function ball(parent,x,y,z,sx,sy,sz,material) {
  const shape = mesh(parent,new THREE.SphereGeometry(1,16,12),material,x,y,z);
  shape.scale.set(sx,sy,sz);
  return shape;
}

function signTexture(title, background, ink) {
  return texture(256,80,(c,w,h) => {
    c.fillStyle = background;
    c.fillRect(0,0,w,h);
    c.strokeStyle = ink;
    c.lineWidth = 1;
    c.strokeRect(5,5,w-10,h-10);
    c.fillStyle = ink;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = '800 31px "Noto Sans CJK KR", system-ui, sans-serif';
    c.fillText(title,w/2,h/2, w-18);
  });
}

function placard(parent,x,y,z,w,h,title,bg,ink) {
  return mesh(parent,new THREE.PlaneGeometry(w,h),
    new THREE.MeshStandardMaterial({map: signTexture(title,bg,ink), roughness: .83}),x,y,z,false);
}

function plant(parent,x,y,z,scale) {
  const root = group(parent,x,y,z);
  root.scale.setScalar(scale);
  tube(root,0,.27,0,.26,.19,.5,"#bc7659");
  tube(root,0,.52,0,.28,.28,.08,"#d18a68");
  tube(root,0,.567,0,.221,.221,.012,"#5d5440");
  for (const [angle,length] of [[.1,.68],[1.4,.94],[2.6,.72],[3.9,.89],[5.1,.63]]) {
    const stem = group(root,0,.55,0);
    stem.rotation.y = angle;
    const stalk = tube(stem,0,length*.44,.1,.015,.02,length,"#638052",8);
    stalk.rotation.x = .28;
    const leaf = ball(stem,0,length*.86,.19,.156,.35,.058,
      length > .8 ? "#688953" : "#8ca867");
    leaf.rotation.x = .69;
    leaf.rotation.z = length > .8 ? .19 : -.23;
    const young = ball(stem,-.105,length*.55,.17,.12,.215,.048,"#7a9b58");
    young.rotation.set(.55,0,-.7);
  }
  return root;
}

const bevels=new Map();
function bevel(parent,x,y,z,w,h,d,mat,r=.035,shadow=true) {
  r=Math.min(r,w*.22,h*.22,d*.22);
  const key=[w,h,d,r].join("/");
  if(!bevels.has(key)) {
    const x0=-w/2+r,y0=-h/2+r,x1=w/2-r,y1=h/2-r;
    const shape=new THREE.Shape();
    shape.moveTo(x0,y0);shape.lineTo(x1,y0);shape.lineTo(x1,y1);shape.lineTo(x0,y1);shape.closePath();
    const depth=d-2*r;
    const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:2,steps:1});
    geo.translate(0,0,-depth/2);
    bevels.set(key,geo);
  }
  return mesh(parent,bevels.get(key),mat,x,y,z,shadow);
}

const yards=[
  {wall:"#c5c3be",stripe:"#787c79",frame:"#424948",mount:"#e2b969",tag:"해솔아파트",back:"#aab8b2"},
  {wall:"#dbc3a7",stripe:"#8b7b63",frame:"#615947",mount:"#e2b16e",tag:"공동 수거 마당",back:"#c1a391"},
  {wall:"#bfc7cd",stripe:"#727e87",frame:"#424e59",mount:"#ddbb75",tag:"자원 집하장",back:"#8ea7a9"},
];

function skyline(parent,zone) {
  const street=group(parent,0,0,-11.66);
  const heights=[6.4,9.8,8.1,5.7,9.0,6.8];
  const rand=randomFrom(916+zone);
  for(const [index,height] of heights.entries()) {
    const x=-12.0+index*4.72;
    const d=2.70+rand()*2;
    const w=3.12+rand()*.84;
    const color=index%3===0?"#b9b8a3":index%3===1?"#c7bb9f":"#a7b6ae";
    const building=box(street,x,height/2,-2.90,w,height,d,color,false);
    building.receiveShadow=false;
    const floorCount=Math.round(height/.91);
    const map=texture(384,768,(c,tw,th)=>{
      c.fillStyle=color;c.fillRect(0,0,tw,th);
      for(let n=0;n<4;n++) {
        c.fillStyle=n%2===0?"#d8ceab":"#b4bbb0";
        c.fillRect(26+n*93,0,17,th);
      }
      for(let level=0;level<floorCount;level++) {
        const y=15+level*(th-23)/floorCount;
        c.fillStyle="#e4d8b8";c.fillRect(0,y+51,tw,4);
        for(let column=0;column<3;column++) {
          const left=48+column*94;
          c.fillStyle="#b0aa92";c.fillRect(left-2,y-2,63,46);
          c.fillStyle=rand()>.80?"#e8c589":"#73949a";c.fillRect(left,y,59,41);
          c.fillStyle="#abc3bd";c.fillRect(left+2,y+2,54,4);
          c.fillStyle="#d1d4b7";c.fillRect(left+27,y,3,41);
          c.fillStyle="#506e70";c.fillRect(left,y+41,59,3);
        }
      }
    });
    mesh(street,new THREE.PlaneGeometry(w,height),new THREE.MeshBasicMaterial({map}),x,height/2,-2.89+d/2,false).receiveShadow=false;
    box(street,x,height+.08,-2.90,w+.15,.16,d+.16,"#7f8b83",false);
    box(street,x-.50,height+.34,-3.02,1.0,.55,1.0,"#adac94",false);
  }
  for(const [x,z,h,sc] of [[-7,.4,2.60,1.0],[-4.8,1,2.2,.75],[.5,.1,2.6,1.14],[5.0,.8,2.4,.85],[7.0,-.2,2.75,1.25]]) {
    tube(street,x,h*.44,z,.065,.11,h*.88,"#7e7760",8);
    for(const [dx,dy,dz,green] of [[-.46,.12,0,"#617f59"],[.35,.25,-.2,"#719760"],[0,.81,.03,"#88a567"],[.12,.42,.48,"#779957"]]) {
      ball(street,x+dx,h+dy,z+dz,.90*sc,.79*sc,.72*sc,green).castShadow=false;
    }
  }
}

function floorDrain(room,x,z) {
  const drain=group(room,x,.008,z);
  bevel(drain,0,.008,0,.64,.017,.43,"#606c65",.018,false);
  box(drain,0,.018,0,.57,.011,.36,"#515c56",false);
  for(let i=-4;i<=4;i++) box(drain,i*.055,.025,0,.024,.007,.29,"#9da69a",false);
}

function buildStartPlatform(room) {
  const deck=startPlatform;
  const color=surface("#434846",.87,.23);
  bevel(room,deck.x,deck.height*.5,deck.z,deck.width,deck.height,deck.depth,color,.025);
  const rampZ=deck.z-deck.depth*.5;
  const ramp=box(room,deck.x,deck.height*.5-.018,rampZ-deck.rampLength*.5,deck.width,.038,
    Math.hypot(deck.rampLength,deck.height),color);
  ramp.rotation.x=-Math.atan2(deck.height,deck.rampLength);
  for (const x of [-.47,.47]) {
    box(room,deck.x+x*deck.width,deck.height+.006,deck.z,.048,.012,deck.depth,"#c09b50",false);
  }
  for (let i=0;i<8;i++) {
    box(room,deck.x,deck.height+.007,deck.z-.36+i*.101,deck.width*.78,.009,.017,"#777e79",false);
  }
}

export function makeServiceDeck(parent,layout) {
  const deck=group(parent);
  const width=layout.maxX-layout.minX,depth=layout.maxZ-layout.minZ;
  const map=texture(128,128,(c,w,h)=>{
    c.fillStyle="#555c58";
    c.fillRect(0,0,w,h);
    c.fillStyle="#373e38";
    for (let z=5;z<h;z+=12) for (let x=5;x<w;x+=12) c.fillRect(x,z,7,6);
  });
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.set(width/1.6,depth/1.6);
  const material=new THREE.MeshStandardMaterial({map,roughness:.95,metalness:.18});
  const floor=mesh(deck,new THREE.PlaneGeometry(width,depth),material,
    (layout.minX+layout.maxX)/2,.005,(layout.minZ+layout.maxZ)/2,false);
  floor.rotation.x=-Math.PI/2;
  buildStartPlatform(deck);
  for (const z of [layout.minZ+.24,layout.maxZ-.24]) {
    box(deck,(layout.minX+layout.maxX)/2,.64,z,width,.045,.065,"#ac935c",false);
  }
  for (const x of [layout.minX+.24,layout.maxX-.24]) {
    box(deck,x,.64,(layout.minZ+layout.maxZ)/2,.065,.045,depth,"#ac935c",false);
  }
  return deck;
}

export function makeLift(parent,height) {
  const platform=group(parent,startPlatform.x,0,startPlatform.z);
  bevel(platform,0,.12,0,1.67,.24,.81,"#a58548",.034,false);
  box(platform,0,.241,0,1.54,.012,.72,"#434947",false);
  for (const x of [-.99,.99]) {
    box(platform,x,.59,0,.037,.73,.745,"#cfad62",false);
    box(parent,startPlatform.x+x,height*.5,startPlatform.z+.39,.097,height,.095,"#54615a",false);
  }
  const sign=group(platform,0,1.03,.43);
  sign.rotation.y=Math.PI;
  bevel(sign,0,0,0,1.56,.75,.07,"#313a35",.026,false);
  placard(sign,0,.21,.04,1.40,.25,"작업 리프트","#e1c589","#302c22");
  placard(sign,0,-.055,.04,1.40,.20,"PgUp / PgDn","#ede7d5","#343733");
  placard(sign,0,-.255,.04,1.40,.16,"Home · 지상","#ede7d5","#343733");
  return platform;
}

export function makeRoom(parent, zone, layout) {
  const room=group(parent);
  const yard=yards[zone];
  const plaster=new THREE.MeshStandardMaterial({map:plasterTexture(yard.wall,yard.stripe),roughness:.92});
  const {minX,maxX,minZ,maxZ}=layout;
  const centerX=(minX+maxX)/2;
  const centerZ=(minZ+maxZ)/2;
  const width=maxX-minX;
  const depth=maxZ-minZ;
  skyline(group(room,centerX,0,minZ+9.8),zone);
  const westStreet=group(room,minX+9.8,0,maxZ-9);
  westStreet.rotation.y=Math.PI/2;
  skyline(westStreet,(zone+1)%yards.length);
  box(room,centerX,-.14,centerZ,width,.27,depth,"#7f8172",false);
  const repeatForYard=source=>{
    const map=source.clone();
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.repeat.set(width/13.6,depth/14.2);
    map.needsUpdate=true;
    return map;
  };
  const floorSurface=new THREE.MeshStandardMaterial({map:repeatForYard(pavingTexture(zone)),
    bumpMap:repeatForYard(pavingRelief()),bumpScale:.013,roughness:.89});
  const floor=mesh(room,new THREE.PlaneGeometry(width,depth),floorSurface,centerX,.004,centerZ,false);
  floor.rotation.x=-Math.PI/2;
  buildStartPlatform(room);
  floorDrain(room,4.92,3.51);
  floorDrain(room,-5.36,-1.1);

  box(room,centerX,.88,minZ+.10,width,1.76,.24,plaster,false);
  box(room,centerX,1.78,minZ+.16,width,.104,.33,yard.frame,false);
  box(room,centerX,.17,maxZ-.16,width,.30,.18,yard.stripe,false);
  for (const x of [minX+.16,maxX-.16]) {
    box(room,x,1.58,centerZ,.23,3.16,depth,plaster,false);
    box(room,x,3.18,centerZ,.31,.12,depth,yard.frame,false);
    for (let z=maxZ-1.5;z>minZ;z-=2.75) {
      box(room,x,1.59,z,.35,3.07,.135,yard.frame,false);
    }
  }
  const railing=group(room,0,0,minZ+.20);
  for(const x of [-6.03,-4.05,-2.03,0,2.05,4.12,6.02]) {
    box(railing,x,2.66,.03,.093,1.74,.10,yard.frame);
    box(railing,x,3.54,.028,.133,.046,.138,yard.mount,false);
  }
  for(let i=-19;i<=19;i++) box(railing,i*.307,2.66,.028,.025,1.67,.031,"#647b70",false);
  for(const y of [1.89,2.08,3.44,3.55]) box(railing,0,y,.028,12.24,.061,.092,yard.frame);
  const badge=group(room,-.07,2.67,minZ+.28);
  bevel(badge,0,0,0,2.31,.56,.14,yard.frame,.035);
  placard(badge,0,0,.077,2.18,.44,yard.tag,"#f0d399","#364b40");
  for(const x of [-.99,.99]) ball(badge,x,0,.087,.023,.023,.012,"#ad8b50");

  const canopy=group(room,0,3.54,-6.77);
  for(const x of [-5.91,-2.10,2.0,5.90]) box(canopy,x,0,0,.105,.14,4.80,yard.frame);
  for(let i=0;i<10;i++) box(canopy,0,.095,-2.0+i*.45,12.15,.085,.152,yard.stripe);
  const fascia=box(canopy,0,-.04,2.39,12.23,.205,.15,yard.frame);
  fascia.receiveShadow=true;
  for(const x of [-4.66,0,4.66]) {
    box(canopy,x,-.13,1.99,1.00,.154,.25,"#53645e",false);
    box(canopy,x,-.215,1.99,.84,.027,.145,"#f5dca4",false);
  }

  const wing=group(room,-5.89,1.95,2.52);
  wing.rotation.y=Math.PI/2;
  bevel(wing,0,0,0,1.84,.44,.086,yard.frame,.019,false);
  placard(wing,0,0,.048,1.73,.34,"분리수거장","#e7dbb0","#3a574b");
  box(wing,0,-.97,0,.10,1.95,.12,yard.frame,false);
  plant(room,-5.17,0,2.23,.83);
  plant(room,5.25,0,-.40,.84);
  const right=group(room,5.89,2.02,1.60);
  right.rotation.y=-Math.PI/2;
  bevel(right,0,0,0,1.44,.38,.085,yard.frame,.025,false);
  placard(right,0,0,.049,1.34,.29,"수거 구역","#ead7a2","#3c5348");
  box(right,0,-1.01,0,.10,2.02,.12,yard.frame,false);

  const shop=group(room,4.14,0,-2.65);
  const cabinet="#36655d";
  bevel(shop,0,.47,0,1.60,.91,1.07,cabinet,.055);
  bevel(shop,0,.974,.015,1.75,.148,1.20,"#b88351",.032);
  box(shop,0,.971,.621,1.63,.041,.019,"#dfb17a",false);
  bevel(shop,0,1.43,-.48,1.56,.91,.127,"#4b7066",.026);
  for (let row=0;row<4;row++) for(let col=0;col<12;col++) {
    ball(shop,-.65+col*.118,1.16+row*.132,-.411,.013,.013,.004,"#273f38").castShadow=false;
  }
  bevel(shop,0,1.93,-.437,1.60,.37,.124,"#3b5347",.028);
  placard(shop,0,1.93,-.369,1.49,.30,"현장 정비소","#d5ba82","#2a2925");
  for (const x of [-.57,-.19,.19,.57]) {
    bevel(shop,x,.49,.542,.32,.272,.079,"#527f73",.012,false);
    bevel(shop,x,.52,.586,.116,.038,.056,"#d9b678",.01,false);
  }
  for (const x of [-.62,.62]) box(shop,x,.073,0,.16,.13,.88,"#304940");
  const vise=group(shop,.46,1.055,.13);
  bevel(vise,0,.066,0,.30,.12,.20,surface("#64716e",.40,.32),.026);
  bevel(vise,0,.151,-.055,.24,.089,.068,surface("#a5afb0",.31,.34),.013);
  bevel(vise,0,.151,.045,.24,.089,.068,surface("#a5afb0",.31,.34),.013);
  const tray=bevel(shop,-.42,1.062,.083,.37,.065,.29,"#e0b563",.013);
  tray.rotation.y=-.16;
  for(const [x,z,length] of [[-.51,.107,.172],[-.40,.142,.128],[-.32,.029,.148]]) {
    const tool=tube(shop,x,1.112,z,.014,.014,length,"#8e9d92",8);tool.rotation.z=1.2;
  }
  return room;
}

export const binSpots = {
  paper: [4.32,2.78],
  plastic: [4.32,1.70],
  metal: [4.32,.62],
};

export function makeCollector(parent) {
  const root=group(parent);
  const body="#d3a74d";
  const rubber="#24322f";
  const frame="#526661";
  makeContact(root,.54,.58);
  bevel(root,0,.18,0,.57,.19,.71,frame,.05,false);
  bevel(root,0,.30,-.025,.55,.16,.63,body,.035,false);
  for (const x of [-.29,.29]) for (const z of [-.24,.24]) {
    const wheel=tube(root,x,.113,z,.108,.108,.096,rubber,14);
    wheel.rotation.z=Math.PI/2;
    wheel.castShadow=false;
    const cap=tube(root,x*1.11,.113,z,.044,.044,.035,body,10);
    cap.rotation.z=Math.PI/2;
    cap.castShadow=false;
  }
  for (const x of [-.218,.218]) {
    box(root,x,.424,-.087,.040,.111,.40,frame,false);
    bevel(root,x,.29,.339,.072,.07,.25,body,.015,false);
    bevel(root,x,.325,.457,.073,.13,.044,frame,.013,false);
  }
  box(root,0,.424,-.276,.42,.111,.04,frame,false);
  bevel(root,0,.371,.296,.30,.106,.091,rubber,.02,false);
  const signal=box(root,0,.379,.348,.17,.027,.012,new THREE.MeshBasicMaterial({color:"#9ae5bf"}),false);
  const cargo=group(root,0,.49,-.025);
  return {root,signal,cargo};
}

export function makeBins(parent) {
  const counter=group(parent,4.79,0,1.70);
  counter.rotation.y=-Math.PI/2;
  for (const x of [-1.47,1.47]) {
    box(counter,x,1.05,0,.08,2.10,.08,"#4c524c");
  }
  bevel(counter,0,2.12,.07,3.12,.15,.79,"#555a50",.028);
  bevel(counter,0,1.91,.45,2.60,.39,.09,"#343d37",.028);
  placard(counter,0,1.91,.502,2.44,.33,"재활용품 판매소","#ded3ae","#2f3630");
  const colors = {
    paper:["#a57736","#d7a94f","#f5e4ae","종이","PAPER"],
    plastic:["#318078","#60a89e","#d9f0dc","페트","PET"],
    metal:["#a35243","#c47c66","#f7dbcb","캔","CANS"],
  };
  for (const [type,[x,z]] of Object.entries(binSpots)) {
    const root=group(parent,x,.012,z);
    root.rotation.y=-.18;
    const [base,trim,stock,name,kind]=colors[type];
    makeContact(root,.63,.74).scale.y=.82;
    for(const dx of [-.258,.258]) for(const dz of [-.235,.235]) {
      bevel(root,dx,.051,dz,.115,.101,.115,"#3d4d45",.016);
    }
    bevel(root,0,.367,0,.75,.600,.69,surface(base,.51),.050);
    bevel(root,0,.657,0,.82,.113,.75,surface(trim,.46),.035);
    for(const dx of [-.371,.371]) {
      bevel(root,dx,.736,.015,.078,.087,.729,trim,.016);
      bevel(root,dx,.521,-.025,.059,.097,.278,"#435a50",.010,false);
    }
    for(const dz of [-.248,.255]) bevel(root,0,.736,dz,.745,.087,.244,trim,.017);
    box(root,0,.710,0,.669,.010,.267,"#2c4440",false);
    bevel(root,0,.772,-.236,.655,.027,.119,"#e1dcad",.010,false);
    for (const dx of [-.207,0,.207]) bevel(root,dx,.222,.336,.050,.248,.046,trim,.010,false);
    bevel(root,0,.425,.348,.52,.259,.021,stock,.011,false);
    placard(root,0,.454,.362,.433,.165,"♻  "+name,stock,"#2b4e48");
    placard(root,0,.354,.362,.25,.043,kind,stock,"#3e5e51");
    for(const dx of [-.222,.222]) ball(root,dx,.474,.366,.010,.010,.006,"#76877c").castShadow=false;
  }
}

export function makeContact(parent, radius, opacity) {
  const blob=mesh(parent,new THREE.PlaneGeometry(radius*2,radius*2),
    new THREE.MeshBasicMaterial({map:shadowTexture(),transparent:true,depthWrite:false,opacity}),
    0,.018,0,false);
  blob.rotation.x=-Math.PI/2;
  blob.receiveShadow=false;
  return blob;
}

function carryHandles(parent,width,color) {
  for (const side of [-1,1]) {
    const x=side*(width/2+.013);
    for (const z of [-.043,.043]) bevel(parent,x,.073,z,.042,.023,.017,color,.005,false);
    bevel(parent,x+side*.017,.078,0,.021,.022,.100,color,.007,false);
  }
}

function dividedTray(parent,slots) {
  const tray=group(parent,0,-.072,.020);
  const width=slots===2 ? .465 : .585;
  const depth=.256;
  const spacing=width/slots;
  const frame="#587c70";
  bevel(tray,0,0,0,width,.042,depth,frame,.014,false);
  for (const z of [-.123,.123]) bevel(tray,0,.041,z,width,.084,.022,frame,.008,false);
  for (let index=0;index<=slots;index++) {
    const outer=index===0 || index===slots;
    bevel(tray,spacing*index-width/2,.041,0,.020,.084,.242,
      outer ? frame : "#a2b1a0",.007,false);
  }
  carryHandles(tray,width,"#36554d");
  const tint={paper:"#b8904b",plastic:"#438579",metal:"#a65d53"};
  const previews={};
  const cargo=Object.fromEntries(Object.keys(binSpots).map(type=>{
    const compartment=group(tray);
    bevel(compartment,0,.027,0,spacing-.038,.010,.207,tint[type],.004,false);
    bevel(compartment,0,.062,-.127,spacing*.47,.026,.009,tint[type],.003,false);
    previews[type]=group(compartment,0,.06,0);
    previews[type].rotation.set(.11,.26,-.09);
    return [type,compartment];
  }));
  tray.visible=false;
  return {
    tray,cargo,previews,width,depth,
    slotX:index=>spacing*(index+.5)-width/2,
  };
}

export function makeHandTools(palm,nozzle) {
  const grabber=group(palm,.009,.013,-.020);
  const steel=surface("#879d99",.43,.42);
  box(grabber,0,.004,-.139,.029,.031,.282,steel,false);
  bevel(grabber,0,.005,-.016,.042,.044,.102,"#45584e",.009,false);
  for (const side of [-1,1]) {
    const jaw=box(grabber,side*.034,.009,-.293,.020,.029,.108,steel,false);
    jaw.rotation.y=side*.39;
    box(grabber,side*.045,.009,-.343,.028,.027,.022,"#cfad62",false);
  }
  const rake=group(palm,.013,.010,-.028);
  box(rake,0,0,-.165,.027,.026,.332,"#a38665",false);
  box(rake,0,.006,-.335,.192,.025,.031,steel,false);
  for (let i=-3;i<=3;i++) {
    box(rake,i*.027,-.008,-.367,.013,.016,.056,steel,false).rotation.x=.31;
  }
  const sprayer=nozzle.clone(true);
  palm.add(sprayer);
  const tools={grabber,rake,sprayer};
  for (const tool of Object.values(tools)) {
    tool.visible=false;
    tool.traverse(part=>{part.castShadow=false});
  }
  return tools;
}

export function makeHands(parent) {
  const root=group(parent,0,-.255,-.56);
  const arms=[-1,1].map(side=>{
    const arm=makeWorkArm(side);
    arm.root.position.set(side*.22,-.035,.07);
    root.add(arm.root);
    return arm;
  });
  const held=group(root,0,.028,-.045);
  const nozzle=group(arms[1].palm,-.012,.039,-.089);
  const barrel=tube(nozzle,0,0,-.046,.024,.035,.17,"#5b8078");
  barrel.rotation.x=Math.PI/2;
  const tip=tube(nozzle,0,0,-.127,.031,.027,.028,"#a5c9be");
  tip.rotation.x=Math.PI/2;
  const grip=bevel(nozzle,0,-.039,.022,.032,.092,.040,"#243e3a",.008,false);
  grip.rotation.x=-.23;
  const collar=tube(nozzle,0,0,-.102,.032,.032,.024,surface("#647e79",.41,.42),16);
  collar.rotation.x=Math.PI/2;
  const outlet=tube(nozzle,0,0,-.146,.014,.016,.017,"#243d3a",16);
  outlet.rotation.x=Math.PI/2;
  const hosePath=new THREE.CatmullRomCurve3([
    new THREE.Vector3(.003,-.079,.036),new THREE.Vector3(.008,-.106,.062),
    new THREE.Vector3(.038,-.125,.126),new THREE.Vector3(.068,-.138,.259),
  ]);
  mesh(nozzle,new THREE.TubeGeometry(hosePath,12,.0056,7,false),"#323838",0,0,0,false);
  const spray=group(nozzle,0,0,-.157);
  for (const side of [-1,0,1]) {
    const path=new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(side*.007,.009,-.18),
      new THREE.Vector3(side*.018,-.006,-.34),new THREE.Vector3(side*.048,-.054,-.51)]);
    const water=new THREE.MeshBasicMaterial({color:side===0 ? "#e0f4f2" : "#a3dedc",
      transparent:true,opacity:side===0 ? .51 : .26,depthWrite:false,toneMapped:false});
    mesh(spray,new THREE.TubeGeometry(path,12,side===0 ? .0028 : .0015,5,false),water,0,0,0,false);
  }
  spray.visible=false;
  nozzle.visible=false;
  const basket=group(held,0,-.045,.021);
  const frame="#648778";
  box(basket,0,0,0,.41,.048,.25,frame,false);
  for (const x of [-.202,.202]) box(basket,x,.052,0,.027,.12,.25,frame,false);
  for (const z of [-.119,.119]) box(basket,0,.052,z,.41,.12,.027,frame,false);
  carryHandles(basket,.41,"#36554d");
  const basketContents=group(basket,0,.035,0);
  const trays={2:dividedTray(held,2),3:dividedTray(held,3)};
  root.traverse(part=>{ part.castShadow=false; });
  return {root,arms,held,basket,basketContents,trays,nozzle,spray};
}

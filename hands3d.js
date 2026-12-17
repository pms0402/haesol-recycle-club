import * as THREE from "./vendor/three.module.min.js";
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
    nail:new THREE.MeshStandardMaterial({color:"#dab09e",roughness:.45}),
    nailEdge:new THREE.MeshStandardMaterial({color:"#dcccc0",roughness:.51}),
    sleeve:new THREE.MeshStandardMaterial({color:"#465951",map:weave,roughness:.92}),
    cuff:new THREE.MeshStandardMaterial({color:"#38473f",map:weave,roughness:.9}),
    thread:new THREE.MeshStandardMaterial({color:"#78897e",roughness:.9}),
  };
  return armSurfaces;
}

// Cross-sections use hand-local coordinates, with fingertips facing down -Z.
function loft(stations,material,dorsalTendons=false) {
  const vertices=[];
  const uvs=[];
  const colors=[];
  const indices=[];
  const last=stations.length-1;
  stations.forEach(([z,x,y,width,height,warmth=0],index)=>{
    for (let i=0;i<=circularSegments;i++) {
      const angle=(i%circularSegments)/circularSegments*Math.PI*2;
      const dorsal=Math.sin(angle);
      const across=Math.cos(angle);
      const ridge=dorsalTendons ? Math.max(0,dorsal)**2*Math.sin(index/last*Math.PI)
        *(1+Math.cos((across+.08)*Math.PI*5))*.0021 : 0;
      vertices.push(x+across*width,y+dorsal*height+ridge,z);
      uvs.push(i/circularSegments,index/last);
      colors.push(.91+dorsal*.047+warmth,.83+dorsal*.104-warmth*.42,.81+dorsal*.105-warmth*.68);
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
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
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

function segment(root,length,width,depth,tip,mat) {
  const nose=tip ? .04 : .68;
  root.add(loft([
    [.003,0,0,width*.57,depth*.62],
    [0,0,0,width,depth],
    [-length*.27,0,.001,width*.91,depth*.93],
    [-length*.72,0,-.0005,width*.80,depth*.82,.025],
    [-length*.95,0,-.001,width*nose,depth*nose,.045],
    [-length-.002,0,-.001,width*.07,depth*.08,.045],
  ],mat.skin));
  if (tip) {
    const nail=loft([
      [-length*.38,0,depth*.76,width*.29,.0003],
      [-length*.52,0,depth*.76,width*.60,.00125],
      [-length*.76,0,depth*.63,width*.57,.0011],
      [-length*.84,0,depth*.51,width*.40,.0003],
    ],mat.nail);
    root.add(nail);
    root.add(loft([
      [-length*.79,0,depth*.59,width*.54,.0007],
      [-length*.85,0,depth*.50,width*.39,.0003],
    ],mat.nailEdge));
  }
}

function digit(root,{x,y,z,length,width,depth,splay,thumb=false},mat) {
  const anchor=new THREE.Group();
  anchor.position.set(x,y,z);
  root.add(anchor);
  const joints=[];
  const proportions=thumb ? [.52,.48] : [.44,.32,.24];
  let current=anchor;
  proportions.forEach((portion,index)=>{
    const joint=new THREE.Group();
    current.add(joint);
    joints.push(joint);
    const size=index===0 ? 1 : index===1 ? .87 : .77;
    segment(joint,length*portion,width*size,depth*size,index===proportions.length-1,mat);
    const tip=new THREE.Group();
    tip.position.z=-length*portion;
    joint.add(tip);
    current=tip;
  });
  return {anchor,joints,splay};
}

export function makeWorkArm(side) {
  const mat=surfaces();
  const root=new THREE.Group();
  const wrist=new THREE.Group();
  root.add(wrist);

  root.add(loft([
    [.35,side*.088,-.196,.063,.055],[.23,side*.05,-.127,.06,.05],
    [.15,side*.028,-.075,.05,.043],[.102,side*.016,-.039,.041,.035],
    [.085,side*.008,-.031,.038,.031],
  ],mat.sleeve));
  root.add(loft([
    [.105,side*.015,-.041,.04,.034],[.098,side*.013,-.038,.042,.034],
    [.079,side*.008,-.031,.038,.031],[.075,side*.008,-.031,.036,.030],
  ],mat.cuff));
  root.add(loft([
    [.103,side*.014,-.039,.042,.035],[.101,side*.014,-.038,.043,.035],
    [.099,side*.014,-.038,.042,.034],
  ],mat.thread));

  wrist.add(loft([
    [.094,side*.01,-.034,.033,.023],[.071,side*.007,-.021,.03,.020],
    [.045,side*.005,-.009,.031,.019],[.017,side*.002,.001,.039,.018],
    [-.009,0,.002,.042,.017],[-.032,-side*.002,.001,.041,.013,.025],
    [-.049,-side*.004,-.002,.037,.012,.03],[-.056,-side*.004,-.004,.027,.006,.03],
    [-.058,-side*.004,-.004,.013,.001,.03],
  ],mat.skin,true));

  const fingers=[
    {x:-.030,y:.003,z:-.041,length:.065,width:.0103,depth:.0092,splay:.055},
    {x:-.010,y:.003,z:-.050,length:.075,width:.0101,depth:.0094,splay:.009},
    {x:.009,y:.001,z:-.048,length:.068,width:.0091,depth:.0086,splay:-.075},
    {x:.027,y:-.002,z:-.040,length:.054,width:.0078,depth:.0076,splay:-.18},
  ].map(({x,splay,...finger})=>digit(wrist,{...finger,x:side*x,splay:side*splay},mat));

  const thumb=digit(wrist,{x:-side*.029,y:-.008,z:-.001,length:.058,
    width:.012,depth:.010,splay:side*.83,thumb:true},mat);

  return {root,wrist,fingers,thumb};
}

export function poseWorkHand(arm,side,{curl,spread,brace,wristPitch,wristYaw,wristRoll},alpha) {
  const {wrist,fingers,thumb}=arm;
  wrist.rotation.x=blend(wrist.rotation.x,wristPitch,alpha);
  wrist.rotation.y=blend(wrist.rotation.y,wristYaw,alpha);
  wrist.rotation.z=blend(wrist.rotation.z,wristRoll,alpha);
  fingers.forEach(({anchor,joints,splay},index)=>{
    const grip=curl+index*.062;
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

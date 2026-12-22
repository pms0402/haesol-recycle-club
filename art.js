export const materials = {
  paper: {name: "종이", item: "택배 상자", points: 2, color: "#c39147", x: 335, y: 315},
  plastic: {name: "페트", item: "페트병", points: 1, color: "#519a9b", x: 490, y: 313},
  metal: {name: "캔", item: "음료수 캔", points: 3, color: "#cc7967", x: 622, y: 314},
};

function shape(c, points, fill, stroke, width = 1.6) {
  c.beginPath();
  for (const [i, point] of points.entries()) {
    if (point.length === 6) c.bezierCurveTo(...point);
    else if (i === 0) c.moveTo(...point);
    else c.lineTo(...point);
  }
  if (fill) { c.closePath(); c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}
function rect(c, x, y, w, h, fill, stroke, radius = 0, width = 1.6) {
  c.beginPath();
  c.roundRect(x, y, w, h, radius);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}
function ellipse(c, x, y, rx, ry, fill, stroke, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.5; c.stroke(); }
}
function label(c, value, x, y, size, color, weight = 800, align = "left") {
  c.font = weight + " " + size + 'px "Noto Sans CJK KR", "Apple SD Gothic Neo", sans-serif';
  c.fillStyle = color;
  c.textAlign = align;
  c.fillText(value, x, y);
}
const stroke = "#594938";
const sceneCache = new Map();

function plant(c, x, y, scale) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  ellipse(c, 0, 1, 26, 7, "#716a4432");
  shape(c, [[-20,-31],[20,-31],[16,-6],[12,0],[-12,0],[-16,-6],[-20,-31]], "#c8805c", "#79513e");
  shape(c, [[9,-29],[18,-30],[14,-6],[10,-2],[4,-2],[9,-29]], "#ae684e");
  ellipse(c, 0,-31, 21,5, "#976048", "#79513e");
  ellipse(c, 0,-32, 15,3, "#584b35");
  shape(c, [[0,-34],[-3,-74],[-10,-103]], null, "#486849", 2.2);
  shape(c, [[-1,-42],[12,-61],[17,-88]], null, "#486849", 2);
  shape(c, [[-2,-52],[-24,-69],[-32,-88]], null, "#486849", 2);
  shape(c, [[-7,-79],[-27,-87,-31,-115,-18,-117],[-4,-115,2,-95,-7,-79]], "#6d9b59", "#527149");
  shape(c, [[11,-65],[11,-88,23,-102,37,-98],[40,-84,27,-66,11,-65]], "#86a963", "#527149");
  shape(c, [[-12,-59],[-38,-61,-45,-79,-40,-89],[-26,-93,-13,-77,-12,-59]], "#85a764", "#527149");
  shape(c, [[4,-43],[14,-61,32,-65,41,-53],[40,-43,20,-37,4,-43]], "#729a56", "#527149");
  shape(c, [[-11,-72],[-22,-77],[-31,-81]], null, "#597e4c", 1);
  shape(c, [[14,-69],[22,-80],[29,-89]], null, "#597e4c", 1);
  c.restore();
}

function background(c, zone) {
  rect(c, 0, 0, 840,440, "#e5ead4");
  const wall = c.createLinearGradient(0, 0, 750, 290);
  wall.addColorStop(0, ["#e9ecd9", "#dedfd4", "#eedac4"][zone]);
  wall.addColorStop(1, ["#f2f0da", "#e7ece1", "#fae8c9"][zone]);
  rect(c,0,0,840,300,wall);
  shape(c, [[0,0],[83,0],[83,290],[0,321]], "#d4dec5");
  rect(c,81,0,2,300,"#a9b59b");
  rect(c,83,0,757,10,"#f6f4e5");
  rect(c,83,11,757,2,"#d8decb");
  rect(c,0,290,840,150,"#d1c2a4");
  shape(c, [[0,292],[840,292],[840,440],[0,440]], "#d9cbb0");
  for (const x of [-260,-80,100,280,460,640,820,1000]) {
    shape(c, [[420 + (x - 420) * .71,288],[x,440]], null, "#b6a98d", 1.05);
  }
  for (const y of [310,340,383,438]) shape(c, [[0,y],[840,y]], null, "#b6a98d", 1.1);
  rect(c,0,278,840,13,"#c1cbb1");
  rect(c,0,278,840,3,"#a8b59c");
  shape(c, [[572,211],[761,211],[840,347],[840,409],[580,409],[455,342]], "#fff5cd4d");
  shape(c, [[682,263],[726,263],[816,397],[758,397]], "#fff7d76b");

  // Door and entry mat.
  rect(c,83,44,145,248,"#83917b","#61705f",4,2);
  rect(c,91,50,129,237,zone === 2 ? "#a77e64" : "#638677","#536d5d",3,2);
  rect(c,98,56,115,223,zone === 2 ? "#be9a7e" : "#82a392","#536d5d",2);
  rect(c,106,64,99,209,null,zone === 2 ? "#a8866d" : "#9ab6a2",2,1.1);
  rect(c,138,95,39,17,"#e8deae","#6e725c",3);
  label(c, zone === 0 ? "403" : zone === 1 ? "1F" : "뒤뜰",157.5,107,9,"#596049",800,"center");
  ellipse(c,157,146,3,3,"#485b50");
  rect(c,191,181,13,33,"#4e6358","#3d5046",4);
  rect(c,173,187,26,6,"#dfc48c","#526654",3);
  rect(c,85,284,143,7,"#7e8a76","#61705f",2,1);
  shape(c, [[107,304],[205,304],[224,332],[93,332],[107,304]], "#8b8b69","#656c55");
  shape(c, [[112,308],[200,308],[215,328],[101,328],[112,308]], "#a6a17c","#c3b993");
  for (let x = 112; x < 211; x += 7) shape(c, [[x,326],[109+(x-112)*.85,311]], null, "#938d6d", .8);
  if (zone === 1) {
    rect(c,83,44,145,248,"#7d8980","#59685e",4,2);
    rect(c,91,52,129,232,"#acb9aa","#6d7a70",3,2);
    shape(c,[[100,60],[134,60],[152,96],[152,171]],"#c7d0c0");
    shape(c,[[159,176],[207,250],[207,277],[194,277],[159,218]],"#bcc6b6");
    shape(c,[[155,53],[155,283]],null,"#617266",2);
    shape(c,[[157,53],[157,283]],null,"#cfdbcb",1);
    rect(c,132,22,48,18,"#53695e","#4f5a4e",4);
    label(c,"1F  ▴",156,35,9,"#f3db91",900,"center");
    rect(c,235,140,15,39,"#e1e7d6","#8f9f8a",4);
    ellipse(c,242.5,152,3.4,3.4,"#f1d183","#9b906f");
    ellipse(c,242.5,168,3.4,3.4,"#c4d0bc","#9b906f");
    rect(c,85,284,143,7,"#798780","#61705f",2,1);
  }
  if (zone === 2) {
    rect(c,106,68,99,103,"#85a197","#82674f",4,2);
    shape(c,[[110,71],[135,71],[197,139],[197,163],[183,163]],"#b5c4ab");
    shape(c,[[130,107],[154,83],[180,107]],null,"#725b45",1.6);
    rect(c,127,105,56,24,"#fae0a6","#8b674a",4);
    label(c,"영업 중",155,121,10,"#755343",900,"center");
    rect(c,108,211,94,54,null,"#967052",3);
  }

  // Peg rail, canvas bag, shelf and wall art.
  rect(c,251,98,95,13,"#cda87b","#9e7f5b",4);
  rect(c,255,100,88,3,"#dfbd92");
  for (const x of [267,299,329]) ellipse(c,x,106,3.3,3.3,"#95714e");
  shape(c, [[268,128],[267,107],[277,111],[287,129]], null, "#9d8b62",3);
  shape(c, [[255,127],[289,126],[298,173],[260,175],[255,127]], "#ede0b7","#a69873");
  shape(c, [[262,134],[264,169],[290,168]], null, "#c4b68e",1);
  label(c,"♻",277,154,15,"#789169",700,"center");
  if (zone === 1) {
    rect(c,367,43,143,85,"#999e81","#79846e",4,2);
    label(c,"아파트 게시판",438,61,10,"#f9f3d8",900,"center");
    rect(c,376,70,58,46,"#f9f2da","#b9b294",1,1);
    rect(c,445,71,54,46,"#dedec1","#b9b294",1,1);
    label(c,"분리배출 안내",404,82,7,"#636d51",800,"center");
    for (const x of [383,454]) {
      for (const y of [91,97,103]) shape(c,[[x,y],[x+32,y]],null,"#a4a990",1);
    }
  } else if (zone === 2) {
    rect(c,373,46,99,80,"#87694e","#76523f",4,2);
    rect(c,379,52,87,68,"#435c4c","#634a3a",2);
    label(c,"모퉁이 카페",422,70,10,"#f6e3b5",900,"center");
    label(c,"COFFEE",422,84,8,"#caddbb",800,"center");
    shape(c,[[407,94],[435,94],[433,106],[410,106],[407,94]],"#f0d3a4");
    shape(c,[[435,97],[442,95,442,104,435,103]],null,"#f0d3a4",1.4);
    shape(c,[[403,109],[440,109]],null,"#f0d3a4",1.2);
  } else {
    rect(c,382,49,81,67,"#fbf0ce","#af966c",2,2);
    rect(c,388,55,69,55,"#f7e8bb");
    ellipse(c,432,69,6,6,"#e0b56c");
    shape(c, [[392,104],[412,79],[423,91],[436,77],[454,104]], "#9aaa74");
    shape(c, [[392,104],[408,90],[424,104],[438,89],[454,104]], "#728c66");
  }
  rect(c,372,152,132,9,"#caa371","#9b7d57",2);
  shape(c, [[386,162],[386,177],[396,162]], "#a48660","#9b7d57");
  shape(c, [[486,162],[486,177],[496,162]], "#a48660","#9b7d57");
  for (const [x,y,w,h,color] of [[412,122,12,29,"#ad8467"],[426,117,10,34,"#8da589"],[438,123,10,28,"#d2ae70"]]) {
    rect(c,x,y,w,h,color,"#9b8666",1.5,1);
    shape(c,[[x+3,y+5],[x+w-3,y+5]],null,"#eee0bb",1);
  }
  plant(c,479,151,.33);

  // The sunlit window looks out at the neighbor's building.
  rect(c,575,36,216,166,"#a8aa85","#8c9477",3,2);
  rect(c,581,42,204,154,"#f9f4d7","#b4ad87",3,2);
  rect(c,590,51,186,136,"#cddfd9","#a1b6a8",2,1);
  ellipse(c,739,77,15,15,"#fff2c2");
  shape(c, [[590,148],[617,132],[653,144],[680,125],[707,139],[737,116],[776,127],[776,187],[590,187]], "#a9c2aa");
  rect(c,614,115,45,72,"#dbc49b");
  rect(c,619,109,35,8,"#c6ac83");
  rect(c,692,133,48,54,"#c0be9a");
  for (const [x,y] of [[621,125],[637,125],[621,141],[637,141],[621,157],[637,157],[703,142],[720,142],[703,159],[720,159]]) rect(c,x,y,8,10,"#a3ab8d",null,1);
  for (const [x,y,s] of [[598,173,18],[665,176,15],[754,173,18],[769,184,14]]) ellipse(c,x,y,s,20,"#8caa82");
  rect(c,680,48,6,141,"#f9f3d6","#b5b18f",0,1);
  rect(c,587,116,192,5,"#f9f3d6","#b5b18f",0,1);
  shape(c, [[595,53],[610,53],[672,115],[658,115]], "#ffffff3a");
  shape(c, [[598,59],[599,70],[644,115],[651,115]], "#ffffff29");
  rect(c,572,196,222,11,"#e3cca0","#a9926c",3);
  rect(c,575,198,215,2,"#f5e2b5");

  // Planters and bench.
  plant(c,752,303,.87);
  plant(c,56,294,.72);
  ellipse(c,476,407,273,27,"#66563a26");
  shape(c, [[228,320],[704,320],[694,407],[678,410],[676,351],[269,351],[266,413],[247,419],[228,320]], "#8c674a","#6c503c",2);
  shape(c, [[245,348],[263,349],[266,411],[246,416],[245,348]], "#b08459","#78583e");
  shape(c, [[681,346],[697,344],[693,405],[679,409],[681,346]], "#a57651");
  shape(c, [[225,337],[719,337],[709,354],[240,358],[225,337]], "#a87850","#795940",2);
  shape(c, [[192,311],[258,267],[681,267],[748,310],[724,340],[218,343],[192,311]], "#b88c62","#796043",2.6);
  shape(c, [[192,311],[258,267],[681,267],[748,310],[722,328],[218,331],[192,311]], "#dab57f","#796043",2.4);
  shape(c, [[229,292],[703,292]],null,"#bc9769",1.3);
  shape(c, [[203,312],[739,311]],null,"#bc9769",1.3);
  shape(c, [[217,331],[722,328],[745,313]],null,"#f2cc95",1.4);
  shape(c, [[265,302],[299,302],[314,300],[352,300]],null,"#e8c28b",1);
  shape(c, [[581,322],[613,322],[625,319],[667,319]],null,"#e9c591",1);
  rect(c,410,349,98,12,"#816447","#78583d",2);
  label(c,"분리수거 클럽",459,358,7,"#ead2a7",700,"center");

  let seed = 6309;
  for (let index = 0; index < 3700; index++) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    const x = seed / 4294967296 * 840;
    seed = (1664525 * seed + 1013904223) >>> 0;
    const y = seed / 4294967296 * 440;
    c.fillStyle = index % 3 ? "#473a2311" : "#ffffff50";
    c.fillRect(x,y,index % 13 === 0 ? 2 : 1,index % 17 === 0 ? 2 : 1);
  }
}

function paper(c, progress, flat, fold = 0) {
  ellipse(c,2,-1,67,11,"#69513942");
  if (flat) {
    shape(c,[[-62,-18],[-37,-35],[53,-34],[68,-15],[45,-3],[-56,-5],[-62,-18]],"#d29a5d",stroke,2.3);
    shape(c,[[-56,-16],[67,-15],[45,-5],[-54,-7]],"#a97347");
    shape(c,[[-43,-27],[43,-25]],null,"#b7824d",2);
    return;
  }
  if (fold) {
    c.translate(0,-4);
    c.scale(1,.68);
  }
  shape(c,[[-59,-87],[-16,-107],[62,-97],[64,-23],[21,-7],[-58,-22],[-59,-87]],"#dca66b",stroke,2.4);
  shape(c,[[-59,-87],[21,-75],[21,-7],[-58,-22],[-59,-87]],"#d5a06a",stroke,2);
  shape(c,[[21,-75],[62,-97],[64,-23],[21,-7],[21,-75]],"#b78053",stroke,2);
  shape(c,[[-59,-87],[-16,-107],[62,-97],[21,-75],[-59,-87]],"#eec58a",stroke,2);
  shape(c,[[-43,-85],[0,-104]],null,"#a97c51",1.3);
  shape(c,[[-59,-69],[-59,-86],[-17,-80],[-17,-67]],"#d39c63");
  if (progress < 3) {
    const x = -33 + progress * 19;
    const y = -82 - (x + 33) * .42;
    shape(c,[[x-6,y-2],[10,-103],[27,-101],[x+6,y+2],[x-6,y-2]],"#f5d889","#b99352",1.1);
    shape(c,[[x-5,y-2],[x-15,y+5],[x-22,y+2],[x-19,y-3],[x-6,y-2]],"#ffe6a1","#bf9a56",1.2);
  } else {
    shape(c,[[-35,-83],[10,-103]],null,"#745138",1.5);
    shape(c,[[-36,-85],[-27,-92],[20,-102],[10,-104]],"#f4d5a1");
  }
  c.save();
  c.transform(1,.15,0,1,-46,-59);
  rect(c,0,0,31,17,"#f8ecd6","#a27b57",1,1);
  for (const x of [4,7,9,13,17,19,24]) rect(c,x,4,1,8,"#6a5c4a");
  c.restore();
  label(c,"↟↟",29,-36,13,"#72583d");
  shape(c,[[-50,-29],[-23,-24]],null,"#e5b681",1.4);
}

function bottle(c, progress, ready) {
  const removed = ready || progress >= 3;
  ellipse(c,0,0,40,10,"#5063453b");
  c.save();
  c.rotate(.13);
  shape(c,[[-22,-11],[-28,-19,-29,-47,-27,-62],[-24,-76,-16,-89,-11,-95],[-10,-106],[11,-106],[12,-96],[20,-87,29,-79,29,-65],[30,-39,28,-26,24,-18],[19,-13,15,-8,10,-8],[2,-10],[-5,-7],[-16,-8],[-22,-11]],"#b4d5c7","#4d7c74",2.4);
  shape(c,[[-20,-20],[-23,-43,-23,-66,-16,-76],[-10,-84],[-14,-60,-14,-28,-11,-20]],"#e1eade");
  shape(c,[[18,-19],[23,-37,22,-60,19,-69],[26,-68],[27,-45,24,-25,19,-19]],"#88b7ab");
  for (const y of [-83,-68,-35,-25]) shape(c,[[-17,y],[-10,y+4,14,y+2,20,y-1]],null,"#78a99d",1.15);
  shape(c,[[-9,-99],[9,-99]],null,"#74a097",1.4);
  if (!ready) {
    rect(c,-13,-115,26,11,"#528c79","#416c62",2,1.5);
    for (const x of [-8,-4,0,4,8]) shape(c,[[x,-112],[x,-107]],null,"#96b9a2",.8);
  }
  if (!removed) {
    const edge = -23 + progress * 15;
    shape(c,[[edge,-68],[10,-65,22,-66,28,-68],[28,-47],[16,-43,0,-44,edge,-46],[edge,-68]],"#377c65","#426f5f",1.5);
    if (progress === 0) {
      label(c,"맑은물",1,-52,11,"#fff3cb",800,"center");
    } else {
      shape(c,[[edge+4,-64],[edge+1,-55,edge-13,-58,edge-12,-66],[edge-4,-61],[edge+4,-64]],"#e5e9c3","#598a72",1.1);
    }
  }
  c.restore();
}

function can(c, progress, flat) {
  ellipse(c,0,0,43,9,"#69483b3a");
  c.save();
  c.rotate(flat ? .42 : -.15);
  const height = flat ? 20 : 74 - progress * 12;
  shape(c,[[-28,-height],[-31,-height+14],[-30,-13],[-24,-5,-16,-3,0,-3],[19,-3,28,-6,30,-13],[30,-height+9],[26,-height],[-28,-height]],"#d68870","#875b51",2);
  shape(c,[[-29,-height*.66],[-14,-height*.53,15,-height*.52,29,-height*.65],[29,-height*.29],[18,-height*.15,-15,-height*.16,-29,-height*.29]],"#f1b48e");
  shape(c,[[-23,-height+4],[-21,-9]],null,"#f0aa91",3);
  ellipse(c,0,-height,28,8,"#d9dbca","#8d8174");
  ellipse(c,0,-height,23,5,"#bfc2b2","#a19d8c");
  ellipse(c,4,-height-1,6.5,2.6,"#d9d9c9","#817a6f");
  ellipse(c,5,-height-1,2.3,1.05,"#8b837a");
  if (!flat) {
    ellipse(c,0,-height*.39,10,10,"#f8de8a");
    shape(c,[[2,-height*.39-10],[7,-height*.39-14],[10,-height*.39-11]],null,"#7f9a68",1.6);
    label(c,"톡",-1,-height*.39+4,9,"#8b5748",900,"center");
  }
  c.restore();
}

const drawItem = {paper, plastic: bottle, metal: can};

export function renderScene(c, zone, jobs, selected, completion) {
  if (!sceneCache.has(zone)) {
    const layer = document.createElement("canvas");
    layer.width = 1680;
    layer.height = 880;
    const layerContext = layer.getContext("2d");
    layerContext.scale(2,2);
    layerContext.lineJoin = layerContext.lineCap = "round";
    background(layerContext, zone);
    sceneCache.set(zone, layer);
  }
  c.save();
  c.setTransform(1,0,0,1,0,0);
  c.drawImage(sceneCache.get(zone),0,0);
  c.restore();
  c.lineJoin = c.lineCap = "round";
  for (const [type, item] of Object.entries(materials)) {
    const job = jobs[type];
    if (job.left === 0 && job.ready === 0) continue;
    const completed = job.left === 0 || (selected === type && completion === type);
    c.save();
    c.translate(item.x,item.y);
    if (selected === type) {
      ellipse(c,0,0,type === "paper" ? 76 : 58,14,"#f9d67a90","#bd934f");
      const x = type === "paper" ? -68 : -47;
      shape(c,[[x,-44],[x+3,-36],[x+10,-33],[x+3,-30],[x,-22],[x-3,-30],[x-9,-33],[x-3,-36]],"#fff6cd","#c49c57",1.2);
    }
    const progress = job.phase && type !== "metal" ? 3 : job.progress;
    drawItem[type](c,progress,completed,type === "paper" && job.phase ? job.progress : 0);
    c.restore();
  }
}

export function icon(kind, variant) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 80;
  canvas.setAttribute("aria-hidden", "true");
  const c = canvas.getContext("2d");
  c.scale(2,2);
  c.lineCap = c.lineJoin = "round";
  if (kind === "bin") {
    const {color} = materials[variant];
    shape(c,[[8,13],[32,13],[30,34],[10,34],[8,13]],color,"#645746",1.25);
    shape(c,[[13,17],[14,30],[28,30]],null,"#fff7d57c",1.2);
    rect(c,6,9,28,6,color,"#645746",2,1.2);
    rect(c,14,6,12,3,color,"#645746",1,1.2);
    rect(c,15,20,10,7,"#fffae5",null,2);
    shape(c,[[18,23.5],[22,23.5]],null,"#7c7357",1.2);
  } else if (kind === "material") {
    c.translate(20,35);
    c.scale(variant === "paper" ? .21 : .25, .25);
    drawItem[variant](c,0,false);
  } else if (kind === "cutter") {
    shape(c,[[6,16],[12,12],[24,22],[20,28],[6,16]],"#d4d6c7",stroke,1.4);
    shape(c,[[15,25],[21,17],[34,28],[34,32],[30,35],[15,25]],"#e4ad55",stroke,1.5);
    shape(c,[[17,24],[31,33]],null,"#fae7a5",1.3);
  } else if (kind === "cart") {
    shape(c,[[8,8],[14,11],[22,30],[35,30]],null,"#4b6d55",2.2);
    shape(c,[[17,19],[29,12],[35,24],[22,29],[17,19]],"#d1a164",stroke,1.5);
    ellipse(c,19,33,3.5,3.5,"#668974","#4b6d55");
    ellipse(c,33,33,3.5,3.5,"#668974","#4b6d55");
  } else if (kind === "dividers") {
    shape(c,[[5,12],[35,12],[32,30],[8,30],[5,12]],"#6f9a87",stroke,1.4);
    shape(c,[[8,15],[16,15],[16,25],[10,25],[8,15]],"#e2c382");
    shape(c,[[17,15],[23,15],[23,25],[17,25],[17,15]],"#a3cbb6");
    shape(c,[[24,15],[32,15],[30,25],[24,25],[24,15]],"#d99783");
    shape(c,[[16,13],[17,28],[24,28],[24,13]],null,"#e2ead6",1.5);
  } else if (kind === "rake") {
    shape(c,[[30,5],[17,27]],null,"#bd925c",3.6);
    shape(c,[[7,20],[23,30]],null,"#788887",2.8);
    for (let i=0;i<5;i++) shape(c,[[7+i*4,20+i*2.5],[4+i*4,26+i*2.5]],null,"#495857",1.7);
  } else if (kind === "sweep") {
    shape(c,[[31,6],[19,23]],null,"#d1ad72",3.5);
    shape(c,[[17,20],[24,25],[19,34],[7,28],[17,20]],"#e0c393","#f5e8cd",1.5);
    shape(c,[[14,24],[10,29]],null,"#785f40",1.5);
    shape(c,[[18,27],[15,32]],null,"#785f40",1.5);
  } else if (kind === "scanner") {
    ellipse(c,18,17,9,9,null,"#eee8dd",2.6);
    shape(c,[[25,24],[33,32]],null,"#eee8dd",3);
    ellipse(c,18,17,2,2,"#e0b76d");
  } else if (kind === "spray") {
    shape(c,[[7,13],[19,13],[21,16],[28,16],[28,22],[19,22],[15,31],[8,31],[10,22],[7,22],[7,13]],
      "#789c8d",stroke,1.5);
    rect(c,26,16,5,6,"#c0d6c5",stroke,1.5,1);
    shape(c,[[33,15],[36,13]],null,"#669ba7",1.4);
    shape(c,[[34,19],[38,19]],null,"#669ba7",1.4);
    shape(c,[[33,23],[36,25]],null,"#669ba7",1.4);
  } else if (kind === "reach" || kind === "range") {
    shape(c,[[8,33],[24,17],[30,17],[34,9],[30,6],[25,12],[22,8],[15,9],[15,15],[9,23]],null,"#456c56",2.6);
    rect(c,7,25,10,9,"#dcb05b",stroke,2,1.2);
    if (kind === "range") {
      shape(c,[[17,28],[22,30],[29,28],[34,23]],null,"#6aa18a",1.4);
      shape(c,[[23,34],[30,33],[36,29]],null,"#6aa18a",1.4);
    }
  } else if (kind === "robot") {
    rect(c,6,16,28,15,"#e0b760",stroke,4,1.4);
    rect(c,11,11,18,8,"#7e9b82",stroke,2,1.1);
    rect(c,13,21,14,3,"#3e6251",null,1);
    ellipse(c,12,31,4,4,"#4e5d54");
    ellipse(c,28,31,4,4,"#4e5d54");
  } else if (kind === "courier" || kind === "conveyor") {
    rect(c,5,24,30,9,"#71958b",stroke,4,1.4);
    for (const x of [10,20,30]) ellipse(c,x,28.5,2.2,2.2,"#d6e7ce");
    rect(c,7,14,10,9,"#d7a867",stroke,1,1.1);
    if (kind === "courier") shape(c,[[21,14],[32,14],[28,10],[32,14],[28,18]],null,"#4b6d55",1.8);
    else rect(c,23,11,10,12,"#d7a867",stroke,1,1.1);
  } else if (kind === "coin") {
    ellipse(c,20,20,14,14,"#d5a345",stroke,1.3);
    ellipse(c,20,19,11,11,"#f9db7d","#ab793b",1);
    label(c,"P",20,19,14,"#744b24");
  } else if (kind === "timer") {
    ellipse(c,20,22,12,12,"#9dc6ae",stroke,1.5);
    rect(c,16,5,8,5,"#d9b364",stroke,1,1.1);
    shape(c,[[20,14],[20,22],[25,25]],null,"#3c5e52",2);
  } else {
    rect(c,8,8,24,27,"#9888a2",stroke,3,1.4);
    rect(c,12,13,16,15,"#eae1e9","#645365",2,1.3);
    shape(c,[[20,15],[20,22],[16,19],[20,22],[24,19]],null,"#835f83",1.6);
    rect(c,12,30,16,2,"#beacc4",null,1);
  }
  return canvas;
}

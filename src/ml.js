"use strict";

const objects = ["Lampe", "Casque", "Bouilloire", "Autre"];
const routes = ["Électrique", "Mécanique", "Réemploi"];
const palette = ["#4fe1aa", "#f8bd73", "#9fb9ff", "#fa95af"];
const examples = [
  ["Le câble est coupé, l’appareil ne démarre plus.", 0],
  ["Le bouton marche arrêt fait des étincelles.", 0],
  ["La batterie ne tient plus la charge.", 0],
  ["Le fil d’alimentation chauffe quand je le branche.", 0],
  ["Le boîtier est fendu et la vis tourne dans le vide.", 1],
  ["La charnière coince et le couvercle reste ouvert.", 1],
  ["Une pièce est cassée, la poignée bouge.", 1],
  ["Le support est tordu et le pied est desserré.", 1],
  ["L’appareil fonctionne, je souhaite le donner.", 2],
  ["Don pour une seconde vie, matériel en bon état.", 2],
  ["Objet encore utilisable à redistribuer.", 2],
  ["À réemployer, fonctionne parfaitement.", 2],
];
const local = [
  ["Plus aucun témoin lumineux après branchement.", 0],
  ["Le connecteur d’alimentation a pris du jeu, plus de courant.", 0],
  ["Boîtier fissuré après une chute, fixation à remplacer.", 1],
  ["Le pied se déboîte, une attache est rompue.", 1],
  ["À récupérer pour le réutiliser dans un autre foyer.", 2],
  ["En état de marche, proposé à la collecte solidaire.", 2],
];
const holdout = [
  ["Ne s’allume plus quand je branche la prise.", 0],
  ["Le voyant clignote et la charge ne se lance pas.", 0],
  ["Après la mise sous tension, le fusible saute.", 0],
  ["Le capot s’est décroché, clip brisé.", 1],
  ["La fixation de la poignée ne tient plus.", 1],
  ["La vis du support est sortie après le choc.", 1],
  ["À donner, la lampe est toujours utilisable.", 2],
  ["Bon état pour la collecte du quartier.", 2],
  ["Fonctionne encore, je voudrais le redistribuer.", 2],
];
const cases = [
  {name:"Appareil en panne", classes:[0,2], code:"481", text:"Le voyant reste éteint et le câble d’alimentation chauffe.", seed:4312},
  {name:"Fixation à réparer", classes:[1,0,3], code:"726", text:"La poignée est desserrée, le boîtier est fissuré.", seed:9111},
  {name:"Objet à donner", classes:[2,1], code:"053", text:"En bon état, je souhaite donner ces objets pour une seconde vie.", seed:8372},
];

function rng(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvas(width, height) {
  return Object.assign(document.createElement("canvas"), {width, height});
}

function shape(c, type) {
  c.beginPath();
  if (type === 0) {
    c.moveTo(-19,-4); c.lineTo(-12,-23); c.lineTo(12,-23); c.lineTo(19,-4);
    c.lineTo(3,-4); c.lineTo(3,18); c.lineTo(14,18); c.lineTo(14,23);
    c.lineTo(-14,23); c.lineTo(-14,18); c.lineTo(-3,18); c.lineTo(-3,-4); c.closePath();
  } else if (type === 1) {
    c.moveTo(-24,11); c.quadraticCurveTo(-25,-23,0,-23); c.quadraticCurveTo(25,-23,24,11);
    c.lineTo(22,20); c.lineTo(12,20); c.lineTo(12,3); c.lineTo(17,3);
    c.quadraticCurveTo(15,-16,0,-16); c.quadraticCurveTo(-15,-16,-17,3);
    c.lineTo(-12,3); c.lineTo(-12,20); c.lineTo(-22,20); c.closePath();
  } else if (type === 2) {
    c.moveTo(-27,-13); c.lineTo(-12,-9); c.lineTo(-9,-17); c.lineTo(-3,-17);
    c.lineTo(-3,-22); c.lineTo(8,-22); c.lineTo(8,-17); c.lineTo(14,-16);
    c.bezierCurveTo(33,-19,35,10,19,14); c.lineTo(16,22); c.lineTo(-11,22);
    c.quadraticCurveTo(-17,21,-16,9); c.lineTo(-27,-13); c.closePath();
    c.moveTo(19,-10); c.quadraticCurveTo(28,-9,25,3); c.lineTo(20,7); c.closePath();
  } else {
    c.roundRect(-21,-14,42,28,6);
  }
}

function componentList(mask, width, height, minArea) {
  const queue = new Int32Array(mask.length);
  const seen = new Uint8Array(mask.length);
  const result = [];
  for (let index = 0; index < mask.length; index++) {
    if (!mask[index] || seen[index]) continue;
    let tail = 1, head = 0, x0 = width, x1 = -1, y0 = height, y1 = -1;
    queue[0] = index;
    seen[index] = 1;
    while (head < tail) {
      const point = queue[head++];
      const x = point % width;
      const y = Math.floor(point / width);
      x0 = Math.min(x0,x); x1 = Math.max(x1,x);
      y0 = Math.min(y0,y); y1 = Math.max(y1,y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const next = point + dy * width + dx;
          if (x+dx >= 0 && x+dx < width && y+dy >= 0 && y+dy < height && mask[next] && !seen[next]) {
            queue[tail++] = next;
            seen[next] = 1;
          }
        }
      }
    }
    if (tail >= minArea) result.push({x:x0,y:y0,w:x1-x0+1,h:y1-y0+1});
  }
  return result;
}

function rasterFeatures(mask, width, box, digits = false) {
  const size = digits ? 12 : 9;
  const output = new Float64Array(size * size + 1);
  const counts = new Uint16Array(size * size);
  for (let y = 0; y < box.h; y++) {
    for (let x = 0; x < box.w; x++) {
      const cell = Math.floor(y * size / box.h) * size + Math.floor(x * size / box.w);
      output[cell] += mask[(box.y+y)*width+box.x+x];
      counts[cell]++;
    }
  }
  for (let i = 0; i < counts.length; i++) output[i] /= counts[i] || 1;
  output[counts.length] = Math.min(2, box.w / box.h) / 2;
  return output;
}

function scene(seed, types, domain = true, stress = false) {
  const random = rng(seed);
  const image = canvas(640, 320);
  const c = image.getContext("2d");
  c.fillStyle = "#263b3d";
  c.fillRect(0,0,640,320);
  c.strokeStyle = "#324749";
  for (let y = 0; y <= 320; y += 32) {
    c.beginPath(); c.moveTo(0,y); c.lineTo(640,y); c.stroke();
  }
  for (let i = 0; i < 150; i++) {
    const grey = 48 + random() * 30;
    c.fillStyle = `rgb(${grey} ${grey+5} ${grey+5})`;
    c.fillRect(random()*640,random()*320,1+random()*4,1+random()*2);
  }
  const swatches = ["#f47f58","#f3bb57","#66c9ef","#a3e065","#ce9cf0"];
  const truth = types.map((label,i) => {
    const object = canvas(164,164);
    const p = object.getContext("2d");
    p.translate(82,82);
    p.rotate((random()-.5) * (domain ? 1.04 : .15));
    const scale = 1.65 + random()*.58;
    p.scale(scale, scale * (.87+random()*.24));
    p.fillStyle = swatches[Math.floor(random()*swatches.length)];
    shape(p,label);
    p.fill("evenodd");
    p.clip("evenodd");
    p.strokeStyle = "rgba(24,28,32,.19)";
    p.lineWidth = 1.4;
    for (let j = -45; j < 50; j += 5) {
      p.beginPath(); p.moveTo(j,-30); p.lineTo(j+30,30); p.stroke();
    }
    const pixels = p.getImageData(0,0,164,164).data;
    const alpha = Uint8Array.from({length:164*164},(_,j)=>+(pixels[j*4+3]>110));
    const bounds = componentList(alpha,164,164,12).sort((a,b)=>b.w*b.h-a.w*a.h)[0];
    const x = Math.round(640*(i+.5)/types.length-82+(random()-.5)*30);
    const y = Math.round(70 + random()*27 + (i%2)*23);
    c.drawImage(object,x,y);
    return {...bounds,x:x+bounds.x,y:y+bounds.y,label};
  });
  if (stress) {
    const target=truth[Math.floor(random()*truth.length)];
    c.fillStyle="#405052";
    c.fillRect(target.x-4,target.y+target.h*.38,target.w+8,7+random()*12);
    c.fillStyle=swatches[Math.floor(random()*swatches.length)];
    c.fillRect(14+random()*520,254+random()*30,24,9+random()*8);
  }
  return {image,truth};
}

function proposals(image) {
  const {width,height} = image;
  const pixels = image.getContext("2d").getImageData(0,0,width,height).data;
  const mask = Uint8Array.from({length:width*height},(_,i)=>{
    const a = i*4;
    return +(pixels[a+3] > 100 && Math.max(pixels[a],pixels[a+1],pixels[a+2]) -
      Math.min(pixels[a],pixels[a+1],pixels[a+2]) > 44);
  });
  return componentList(mask,width,height,Math.max(30, width*height*.001))
    .map(box=>({...box, features:rasterFeatures(mask,width,box)}));
}

const glyphs = [
  [[[9,2],[5,1],[2,5],[1,12],[3,18],[7,20],[11,17],[12,10],[11,4],[9,2]]],
  [[[3,6],[8,2],[8,20]],[[4,20],[12,20]]],
  [[[2,5],[5,2],[10,2],[12,5],[11,9],[3,17],[2,20],[12,20]]],
  [[[2,3],[7,1],[11,3],[11,7],[7,10],[11,12],[12,16],[10,19],[5,20],[2,18]]],
  [[[9,1],[2,12],[1,14],[13,14]],[[9,1],[9,20]]],
  [[[12,2],[3,2],[2,10],[7,9],[11,11],[12,16],[10,19],[5,20],[2,18]]],
  [[[11,2],[7,2],[4,5],[2,12],[2,17],[5,20],[9,20],[12,16],[10,12],[6,11],[2,13]]],
  [[[1,2],[12,2],[8,8],[5,15],[4,20]],[[3,10],[10,10]]],
  [[[7,10],[3,7],[3,3],[7,1],[11,3],[11,6],[7,10],[3,13],[2,17],[5,20],[10,20],[12,17],[11,13],[7,10]]],
  [[[11,10],[7,12],[3,11],[2,7],[4,3],[8,1],[11,3],[12,7],[11,14],[7,19],[3,20]]],
];

function handwritten(seed, value, domain = true) {
  const r = rng(seed);
  const image = canvas(value.length*68+26,94);
  const c = image.getContext("2d");
  c.fillStyle = "#fffbeb";
  c.fillRect(0,0,image.width,94);
  if (domain) {
    c.strokeStyle = "#dedccd";
    for (const y of [22,46,70]) {
      c.beginPath(); c.moveTo(0,y); c.lineTo(image.width,y); c.stroke();
    }
  }
  [...value].forEach((digit,i)=>{
    c.save();
    c.translate(23+i*68+(r()-.5)*8,17+(r()-.5)*10);
    c.rotate((r()-.5)*(domain?.54:.10));
    c.transform(1,0,domain ? (r()-.5)*.45 : 0,1,0,0);
    c.scale(2.4+r()*.54,2.55+r()*.28);
    c.lineWidth = 1 + r()*(domain?1.1:.35);
    c.strokeStyle = "#263947";
    c.lineCap="round"; c.lineJoin="round";
    for (const stroke of glyphs[Number(digit)]) {
      const points = stroke.map(([x,y])=>[x+(r()-.5)*(domain?2.6:.55),y+(r()-.5)*(domain?2.6:.55)]);
      c.beginPath();
      c.moveTo(...points[0]);
      for (let j=1;j<points.length-1;j++) {
        c.quadraticCurveTo(...points[j],(points[j][0]+points[j+1][0])/2,(points[j][1]+points[j+1][1])/2);
      }
      c.lineTo(...points.at(-1));
      c.stroke();
    }
    c.restore();
  });
  return image;
}

function glyphRegions(image) {
  const {width,height} = image;
  const pixels = image.getContext("2d").getImageData(0,0,width,height).data;
  const mask = Uint8Array.from({length:width*height},(_,i)=>{
    const a = i*4;
    return +(pixels[a+3]>100 && (pixels[a]*.21+pixels[a+1]*.72+pixels[a+2]*.07)<132);
  });
  const parts = componentList(mask,width,height,Math.max(6,Math.round(width*height*.0003)));
  const groups = [];
  for (const part of parts.sort((a,b)=>a.x-b.x)) {
    const prior=groups.at(-1);
    if (prior && part.x < prior.x+prior.w) {
      const right=Math.max(prior.x+prior.w,part.x+part.w);
      const bottom=Math.max(prior.y+prior.h,part.y+part.h);
      prior.y=Math.min(prior.y,part.y);
      prior.w=right-prior.x;
      prior.h=bottom-prior.y;
    } else groups.push(part);
  }
  return groups.filter(box=>box.h>=height*.15)
    .map(box=>({...box,features:rasterFeatures(mask,width,box,true)}));
}

function softmax(weights, features) {
  const scores = weights.map(row=>{
    let score=row[features.length];
    for (let i=0;i<features.length;i++) score+=row[i]*features[i];
    return score;
  });
  const max=Math.max(...scores);
  const exp=scores.map(score=>Math.exp(score-max));
  const total=exp.reduce((a,b)=>a+b,0);
  return exp.map(value=>value/total);
}

function fit(samples, size, epochs, rate, seed, start) {
  const random=rng(seed);
  const width=samples[0][0].length+1;
  const weights=start ? start.map(row=>row.slice()) :
    Array.from({length:size},()=>new Float64Array(width));
  const order=samples.slice();
  for (let e=0;e<epochs;e++) {
    for (let i=order.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    for (const [features, label] of order) {
      const p=softmax(weights,features);
      for (let k=0;k<size;k++) {
        const step=rate*((k===label?1:0)-p[k]);
        for (let i=0;i<features.length;i++) weights[k][i]+=step*features[i];
        weights[k][features.length]+=step;
      }
    }
  }
  return weights;
}

function classify(weights, features) {
  const scores=softmax(weights,features);
  const confidence=Math.max(...scores);
  return {label:scores.indexOf(confidence),confidence};
}

function embed(text) {
  const clean=text.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"");
  const tokens=clean.match(/[a-z]+/g) || [];
  const stop=new Set("a au aux de des du en et est fait je la le les l me ne pas plus pour que qui se un une".split(" "));
  const output=new Float64Array(384);
  function add(value,weight) {
    let hash=2166136261;
    for (const letter of value) hash=Math.imul(hash^letter.charCodeAt(0),16777619)>>>0;
    output[hash%output.length]+=weight*(hash & 512 ? -1 : 1);
  }
  for (const word of tokens.filter(word=>word.length>2&&!stop.has(word))) {
    add(word,2.25);
    for (let i=0;i<=word.length-3;i++) add(word.slice(i,i+3),.55);
  }
  const norm=Math.hypot(...output) || 1;
  return output.map(value=>value/norm);
}

function iou(a,b) {
  const w=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x));
  const h=Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
  return w*h/(a.w*a.h+b.w*b.h-w*h);
}

function visionSamples(start,count,domain) {
  return Array.from({length:count},(_,i)=>{
    const types=[(i+0)%4,(i+1)%4,(i+3)%4];
    const {image,truth}=scene(start+i,types,domain);
    return proposals(image).flatMap(region=>{
      const match=truth.find(box=>iou(box,region)>.75);
      return match ? [[region.features,match.label]] : [];
    });
  }).flat();
}

function digitSamples(start,perDigit,domain) {
  return glyphs.flatMap((_,digit)=>Array.from({length:perDigit},(_,i)=>{
    const item=glyphRegions(handwritten(start+digit*119+i*11,String(digit),domain));
    return item.length===1 ? [[item[0].features,digit]] : [];
  }).flat());
}

function initialModels() {
  const vision=visionSamples(100,36,false);
  const digits=digitSamples(2000,14,false);
  return {
    vision:fit(vision,4,14,.060,4),
    digits:fit(digits,10,18,.052,5),
    text:fit(examples.map(([s,k])=>[embed(s),k]),3,75,.22,6),
    count:[vision.length,digits.length,examples.length],
  };
}

function tuneModels(base) {
  const vision=visionSamples(4000,52,true);
  const digits=digitSamples(7000,26,true);
  return {
    vision:fit(vision,4,13,.033,9,base.vision),
    digits:fit(digits,10,13,.027,10,base.digits),
    text:fit(local.map(([s,k])=>[embed(s),k]),3,38,.10,11,base.text),
    count:[vision.length,digits.length,local.length],
  };
}

function predictVision(model, regions) {
  return regions.map(({features,...box})=>({...box,...classify(model.vision,features)}))
    .filter(box=>box.label<3);
}

function predictDigits(model, regions) {
  return regions.map(({features,...box})=>({...box,...classify(model.digits,features)}));
}

function retrieve(text) {
  const vector=embed(text);
  return [...examples,...local].map(([item,label])=>{
    const other=embed(item);
    return {item,label,score:vector.reduce((sum,value,i)=>sum+value*other[i],0)};
  }).sort((a,b)=>b.score-a.score).slice(0,3);
}

function distance(a,b) {
  let row=Array.from({length:b.length+1},(_,i)=>i);
  for (let i=1;i<=a.length;i++) {
    const next=[i];
    for (let j=1;j<=b.length;j++) next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+Number(a[i-1]!==b[j-1]));
    row=next;
  }
  return row[b.length];
}

function averagePrecision(data, label) {
  const truthCount=data.reduce((sum,item)=>sum+item.truth.filter(box=>box.label===label).length,0);
  const ranked=data.flatMap((item,index)=>item.predictions
    .filter(box=>box.label===label).map(box=>({...box,index})))
    .sort((a,b)=>b.confidence-a.confidence);
  const matched=new Set();
  let tp=0, precisionSum=0;
  ranked.forEach((box,i)=>{
    let best=.5, key;
    data[box.index].truth.forEach((target,j)=>{
      const id=`${box.index}-${j}`;
      const overlap=iou(box,target);
      if (target.label===label && !matched.has(id) && overlap>=best) {
        best=overlap;
        key=id;
      }
    });
    if (key!==undefined) {
      matched.add(key);
      tp++;
      precisionSum+=tp/(i+1);
    }
  });
  return precisionSum/truthCount;
}

function benchmark(base,adapted) {
  const images=Array.from({length:42},(_,i)=>{
    const random=rng(20591+i*137);
    const types=[Math.floor(random()*3),Math.floor(random()*4)];
    if (i%3===0) types.push(Math.floor(random()*4));
    return scene(36000+i*191,types,true,i%3===0);
  });
  const notes=Array.from({length:60},(_,i)=>{
    const code=String(Math.floor(rng(65000+i*673)()*1000)).padStart(3,"0");
    return {code,image:handwritten(40000+i*181,code)};
  });
  const measure=model=>{
    const begin=performance.now();
    const detections=images.map(({image,truth})=>({truth,predictions:predictVision(model,proposals(image))}));
    const visionMs=(performance.now()-begin)/images.length;
    const ap=[0,1,2].map(label=>averagePrecision(detections,label));
    const ocrStart=performance.now();
    const readings=notes.map(({code,image})=>[code,predictDigits(model,glyphRegions(image)).map(item=>item.label).join("")]);
    const ocrMs=(performance.now()-ocrStart)/notes.length;
    const cm=Array.from({length:3},()=>[0,0,0]);
    const textStart=performance.now();
    for (const [value,label] of holdout) cm[label][classify(model.text,embed(value)).label]++;
    const textMs=(performance.now()-textStart)/holdout.length;
    const f1=cm.map((row,i)=>{
      const total=row.reduce((a,b)=>a+b,0)+cm.reduce((sum,other)=>sum+other[i],0);
      return total ? 2*row[i]/total : 0;
    });
    return {
      map:ap.reduce((a,b)=>a+b,0)/ap.length,ap,visionMs,ocrMs,textMs,cm,
      cer:readings.reduce((n,[code,pred])=>n+distance(code,pred),0)/(notes.length*3),
      exact:readings.filter(([code,pred])=>code===pred).length/notes.length,
      f1:f1.reduce((a,b)=>a+b,0)/f1.length,
      mistakes:readings.filter(([code,pred])=>code!==pred).slice(0,4),
      hit1:holdout.filter(([value,k])=>retrieve(value)[0].label===k).length/holdout.length,
    };
  };
  return {base:measure(base),adapted:measure(adapted),sizes:[images.length,notes.length,holdout.length]};
}

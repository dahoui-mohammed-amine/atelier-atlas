"use strict";

const get = id=>document.getElementById(id);
const number = new Intl.NumberFormat("fr-FR",{style:"percent",maximumFractionDigits:1});
const pct = value=>number.format(value);
const rows = [
  ["Détection · mAP@0,50", item=>pct(item.map)],
  ["OCR · taux d’erreur caractère ↓", item=>pct(item.cer)],
  ["OCR · tickets lus exactement", item=>pct(item.exact)],
  ["Classification · macro-F1", item=>pct(item.f1)],
  ["Recherche · catégorie pertinente au rang 1", item=>pct(item.hit1)],
  ["Latence moyenne par image", item=>ms(item.visionMs)],
  ["Latence moyenne par ticket", item=>ms(item.ocrMs)],
  ["Latence moyenne par classification", item=>ms(item.textMs)],
];

function ms(value) {
  return `${value.toLocaleString("fr-FR",{maximumFractionDigits:2})} ms`;
}

let base, adapted, active, currentScene, currentNote, currentCase, drawn;
let ticketLoad=0, photoLoad=0, busy=false;

function make(tag,text,className) {
  const element=document.createElement(tag);
  if (text!==undefined) element.textContent=text;
  if (className) element.className=className;
  return element;
}

cases.forEach(({name},index)=>{
  const button=make("button",name);
  button.type="button";
  button.addEventListener("click",()=>selectCase(index));
  get("cases").append(button);
});

function selectCase(index) {
  photoLoad++;
  ticketLoad++;
  currentCase=cases[index];
  currentScene=scene(currentCase.seed,currentCase.classes);
  currentNote=handwritten(currentCase.seed+25,currentCase.code);
  drawn=false;
  get("draw-help").hidden=true;
  get("photo").value="";
  get("ticket").value="";
  get("draw").textContent="Écrire un numéro";
  get("scene-source").textContent="Scène synthétique";
  get("description").value=currentCase.text;
  get("expected").textContent=currentCase.code;
  [...get("cases").children].forEach((button,i)=>button.setAttribute("aria-pressed",String(i===index)));
  if (active) analyze();
}

function annotated(source,predictions,ocr=false) {
  const result=canvas(source.width,source.height);
  const c=result.getContext("2d");
  c.drawImage(source,0,0);
  for (const box of predictions) {
    const color=ocr?"#167452":palette[box.label%palette.length];
    c.strokeStyle=color;
    c.lineWidth=ocr?1.5:2;
    c.strokeRect(box.x-2,box.y-2,box.w+4,box.h+4);
    if (ocr) continue;
    c.font="bold 15px system-ui";
    const label=`${box.name || objects[box.label]} ${Math.round(box.confidence*100)}%`;
    const size=c.measureText(label).width+12;
    const x=Math.max(0,Math.min(box.x-2,source.width-size));
    const y=Math.max(0,box.y-23);
    c.fillStyle=color;
    c.fillRect(x,y,size,21);
    c.fillStyle="#17312a";
    c.fillText(label,x+6,y+15);
  }
  return result;
}

function analyze() {
  if (!active) return;
  const begin=performance.now();
  const vision=predictVision(active,proposals(currentScene.image));
  const digits=predictDigits(active,glyphRegions(currentNote));
  get("scene").replaceChildren(annotated(currentScene.image,vision));
  get("scene").setAttribute("aria-label",vision.length ? vision.map(box=>objects[box.label]).join(", ") : "Aucun objet reconnu");
  get("detections").replaceChildren(...(vision.length ? vision.map(box=>make("span",objects[box.label],"pill")) : [make("span","Aucun objet reconnu")]));
  if (!drawn) get("note").replaceChildren(annotated(currentNote,digits,true));
  get("code").textContent=digits.map(item=>item.label).join("") || "—";
  const value=get("description").value.trim();
  const vector=embed(value);
  const result=vector.some(Boolean) ? classify(active.text,vector) : null;
  get("route").textContent=result ? `${routes[result.label]} · ${pct(result.confidence)}` : "—";
  get("neighbors").replaceChildren(...(result ? retrieve(value).map(({item,score})=>{
    const li=make("li",item+" ");
    li.append(make("strong",score.toFixed(2).replace(".",",")));
    return li;
  }) : []));
  get("status").textContent=`Analyse locale terminée en ${ms(performance.now()-begin)}.`;
}

function writeTicket() {
  ticketLoad++;
  drawn=true;
  currentNote=canvas(275,98);
  currentNote.setAttribute("aria-label","Zone d’écriture, trace des chiffres avec la souris ou le doigt");
  const c=currentNote.getContext("2d");
  c.fillStyle="#fffbeb"; c.fillRect(0,0,275,98);
  c.strokeStyle="#253949";
  c.lineWidth=4;
  c.lineCap="round";
  c.lineJoin="round";
  let pointer=null;
  function point(event) {
    const bounds=currentNote.getBoundingClientRect();
    return [(event.clientX-bounds.left)*currentNote.width/bounds.width,(event.clientY-bounds.top)*currentNote.height/bounds.height];
  }
  currentNote.addEventListener("pointerdown",event=>{
    if (pointer!==null) return;
    pointer=event.pointerId;
    currentNote.setPointerCapture(pointer);
    c.beginPath(); c.moveTo(...point(event));
  });
  currentNote.addEventListener("pointermove",event=>{
    if (event.pointerId!==pointer) return;
    const xy=point(event);
    c.lineTo(...xy); c.stroke(); c.beginPath(); c.moveTo(...xy);
  });
  for (const name of ["pointerup","pointercancel","lostpointercapture"]) {
    currentNote.addEventListener(name,event=>{if(event.pointerId===pointer) pointer=null;});
  }
  get("note").replaceChildren(currentNote);
  get("expected").textContent="—";
  get("code").textContent="—";
  get("draw").textContent="Effacer le tracé";
  get("draw-help").hidden=false;
}

async function upload(event,isNote) {
  const file=event.target.files[0];
  if (!file) return;
  const loadId=isNote ? ++ticketLoad : ++photoLoad;
  const isCurrent=()=>loadId===(isNote ? ticketLoad : photoLoad);
  try {
    const image=await readImageFile(file,640,420,isNote);
    if (!isCurrent()) return;
    if (isNote) {
      currentNote=image;
      drawn=false;
      get("draw").textContent="Écrire un numéro";
      get("draw-help").hidden=true;
      get("expected").textContent="—";
    } else {
      currentScene={image};
      get("scene-source").textContent="Image chargée";
    }
    analyze();
  } catch (error) {
    if (isCurrent()) get("status").textContent=error.message;
  }
}

async function readImageFile(file,maxWidth,maxHeight,whiteBackground) {
  if (file.size>15*1024*1024 || !file.type.startsWith("image/")) {
    throw new Error("Choisis une image de 15 Mo maximum.");
  }
  const url=URL.createObjectURL(file);
  try {
    const img=new Image();
    img.src=url;
    await img.decode();
    const scale=Math.min(1,maxWidth/img.naturalWidth,maxHeight/img.naturalHeight);
    const image=canvas(Math.max(1,Math.round(img.naturalWidth*scale)),Math.max(1,Math.round(img.naturalHeight*scale)));
    const c=image.getContext("2d");
    if (whiteBackground) {
      c.fillStyle="#fff"; c.fillRect(0,0,image.width,image.height);
    }
    c.drawImage(img,0,0,image.width,image.height);
    return image;
  } catch {
    throw new Error("Cette image ne peut pas être ouverte. Essaie un fichier JPEG ou PNG.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function renderBenchmark(result) {
  get("metrics").replaceChildren(...rows.map(([label,format])=>{
    const row=make("tr");
    const title=make("th",label);
    title.scope="row";
    row.append(title,...[result.base,result.adapted].map(item=>make("td",format(item))));
    return row;
  }));
  get("details").replaceChildren(...[["Initial",result.base],["Adapté",result.adapted]].map(([name,item])=>{
    const detail=make("details");
    detail.append(make("summary",`Détails · ${name}`));
    detail.append(make("p",item.ap.map((score,i)=>objects[i]+" "+pct(score)).join(" · ")));
    const matrix=make("table");
    matrix.append(make("caption","Matrice de confusion · lignes réelles, colonnes prédites"));
    const head=make("thead");
    const header=make("tr");
    for (const value of ["Catégorie",...routes]) {
      const th=make("th",value);
      th.scope="col";
      header.append(th);
    }
    head.append(header);
    const body=make("tbody");
    item.cm.forEach((values,i)=>{
      const row=make("tr");
      const th=make("th",routes[i]);
      th.scope="row";
      row.append(th,...values.map(value=>make("td",value)));
      body.append(row);
    });
    matrix.append(head,body);
    detail.append(matrix,make("p",item.mistakes.length ?
      "Exemples OCR, attendu → lu · "+item.mistakes.map(([a,b])=>a+" → "+(b||"∅")).join(" · ") :
      "Tous les tickets de ce jeu ont été lus exactement."));
    return detail;
  }));
}

function controls() {
  get("run").disabled=!base || busy;
  get("tune").disabled=!base || !!adapted || busy;
  get("measure").disabled=!adapted || busy;
  get("use-base").disabled=!base || active===base || busy;
  get("use-tuned").disabled=!adapted || active===adapted || busy;
}

function use(model) {
  active=model;
  get("model").textContent=model===base ? "Modèle initial" : "Modèle adapté";
  controls();
  analyze();
}

function perform(message,work) {
  if (busy) return;
  busy=true;
  controls();
  get("bench-status").textContent=message;
  setTimeout(()=>{
    try {
      work();
    } catch(error) {
      get("bench-status").textContent="Le calcul a échoué. Réessaie après avoir rechargé la page.";
      console.error(error);
    } finally {
      busy=false;
      controls();
    }
  },35);
}

get("draw").addEventListener("click",writeTicket);
get("run").addEventListener("click",analyze);
get("photo").addEventListener("change",event=>upload(event,false));
get("ticket").addEventListener("change",event=>upload(event,true));
get("use-base").addEventListener("click",()=>use(base));
get("use-tuned").addEventListener("click",()=>use(adapted));
get("tune").addEventListener("click",()=>perform("Adaptation sur les variations locales…",()=>{
  adapted=tuneModels(base);
  use(adapted);
  get("bench-status").textContent=`Adaptation terminée · ${adapted.count[0]} objets, ${adapted.count[1]} chiffres et ${adapted.count[2]} textes.`;
}));
get("measure").addEventListener("click",()=>perform("Évaluation des deux versions…",()=>{
  renderBenchmark(benchmark(base,adapted));
  get("bench-status").textContent="Mesure terminée. Les latences dépendent du navigateur et de la machine.";
}));

get("metrics").replaceChildren(...rows.map(([label])=>{
  const row=make("tr");
  const th=make("th",label);
  th.scope="row";
  row.append(th,make("td","—"),make("td","—"));
  return row;
}));

selectCase(0);
setTimeout(()=>{
  try {
    base=initialModels();
    use(base);
  } catch(error) {
    get("status").textContent="Le navigateur n’a pas pu initialiser les modèles.";
    console.error(error);
  }
},30);

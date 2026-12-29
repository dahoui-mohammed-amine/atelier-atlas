"use strict";

const transformersUrl="https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";
const runtimeModels=new Map();
let runtime;

async function loadRuntimeModel(task,id,progress) {
  if (!runtime) {
    runtime=import(transformersUrl).then(module=>{
      module.env.allowLocalModels=false;
      module.env.backends.onnx.wasm.numThreads=1;
      return module;
    }).catch(error=>{
      runtime=undefined;
      throw error;
    });
  }
  const {pipeline,RawImage}=await runtime;
  if (!runtimeModels.has(id)) {
    const model=pipeline(task,id,{
      device:"wasm",dtype:"q8",progress_callback:progress,
    }).catch(error=>{
      runtimeModels.delete(id);
      throw error;
    });
    runtimeModels.set(id,model);
  }
  return {runner:await runtimeModels.get(id),RawImage};
}

function photoWorkflow({type,button,task,model,loading,run,clear}) {
  const input=get("real-"+type);
  const preview=get("real-"+type+"-preview");
  const status=get("real-"+type+"-status");
  const submit=get(button);
  let selected;
  let revision=0;
  let running=false;

  function updateButton() {
    submit.disabled=!selected || running;
  }

  input.addEventListener("change",async ()=>{
    const file=input.files[0];
    if (!file) return;
    const version=++revision;
    selected=undefined;
    preview.replaceChildren();
    preview.hidden=true;
    clear();
    updateButton();
    status.textContent="Ouverture de l’image…";
    try {
      const image=await readImageFile(file,1280,1280,true);
      if (revision!==version) return;
      selected=image;
      preview.replaceChildren(image);
      preview.hidden=false;
      status.textContent="Image prête.";
    } catch (error) {
      if (revision===version) status.textContent=error.message;
    } finally {
      updateButton();
    }
  });

  submit.addEventListener("click",async ()=>{
    if (!selected || running) return;
    const version=revision;
    const image=selected;
    const tell=message=>{if (version===revision) status.textContent=message;};
    running=true;
    updateButton();
    clear();
    preview.replaceChildren(image);
    tell(loading);
    try {
      const {runner,RawImage}=await loadRuntimeModel(task,model,data=>{
        if (data.status==="progress" && data.file?.endsWith(".onnx") && Number.isFinite(data.progress)) {
          tell(`${loading} ${Math.round(data.progress)} % du fichier de poids.`);
        }
      });
      if (version!==revision) return;
      tell("Analyse de l’image…");
      const result=await run(runner,RawImage.fromCanvas(image));
      if (version!==revision) return;
      tell(result.message);
      result.render(preview,image);
    } catch (error) {
      tell("Analyse impossible. Vérifie la connexion, puis réessaie dans Chrome.");
      console.error(error);
    } finally {
      running=false;
      updateButton();
    }
  });
}

photoWorkflow({
  type:"photo",button:"real-detect",task:"object-detection",model:"Xenova/yolos-tiny",
  loading:"Chargement du détecteur YOLOS…",
  clear:()=>get("real-objects").replaceChildren(),
  async run(runner,image) {
    const detected=await runner(image,{threshold:.5,percentage:false});
    const candidates=detected.map(({score,label,box},index)=>({
      x:box.xmin,y:box.ymin,w:box.xmax-box.xmin,h:box.ymax-box.ymin,
      label:index,name:label,confidence:score,
    })).sort((a,b)=>b.confidence-a.confidence);
    const boxes=[];
    for (const candidate of candidates) {
      const overlap=boxes.some(box=>box.name===candidate.name && iou(box,candidate)>.5);
      if (!overlap) boxes.push(candidate);
    }
    return {
      message:boxes.length ? `${boxes.length} objet(s) détecté(s) · YOLOS-tiny.` : "Aucun objet reconnu au seuil de 50 %.",
      render(preview,source) {
        preview.replaceChildren(annotated(source,boxes));
        get("real-objects").replaceChildren(...boxes.map(box=>make("li",`${box.name} · ${pct(box.confidence)}`,"pill")));
      },
    };
  },
});

photoWorkflow({
  type:"note",button:"real-read",task:"image-to-text",model:"Xenova/trocr-small-handwritten",
  loading:"Chargement de TrOCR (plus de 40 Mo)…",
  clear() {
    get("real-transcript-wrap").hidden=true;
    get("real-transcript").value="";
    clearPhotoRoute();
  },
  async run(runner,image) {
    const result=await runner(image,{max_new_tokens:48});
    const transcript=result[0]?.generated_text?.trim() || "";
    return {
      message:transcript ? "Ligne transcrite · TrOCR." : "Aucun texte lu. Essaie un cadrage plus serré.",
      render() {
        get("real-transcript").value=transcript;
        get("real-transcript-wrap").hidden=!transcript;
      },
    };
  },
});

function clearPhotoRoute() {
  get("real-route").textContent="";
  get("real-neighbors").replaceChildren();
}

get("real-transcript").addEventListener("input",clearPhotoRoute);
get("route-transcript").addEventListener("click",()=>{
  const text=get("real-transcript").value.trim();
  const vector=embed(text);
  if (!active || !vector.some(Boolean)) {
    get("real-route").textContent="Ajoute une description de la demande pour proposer une filière.";
    return;
  }
  const suggested=classify(active.text,vector);
  get("real-route").textContent=`Orientation proposée · ${routes[suggested.label]} · ${pct(suggested.confidence)}`;
  get("real-neighbors").replaceChildren(...retrieve(text).map(({item,score})=>{
    const row=make("li",item+" ");
    row.append(make("strong",score.toFixed(2).replace(".",",")));
    return row;
  }));
});

(() => {
  "use strict";

  // ART Craft Export advanced UI and shared document metadata.
  // Local-first: no telemetry, no remote conversion, no automatic uploads.
  const DEFAULTS = Object.freeze({
    format: "both",
    mode: "hybrid",
    template: "report",
    scope: "final",
    orientation: "auto",
    includeArchive: false,
    selectedIds: []
  });

  const TEMPLATE_LABELS = Object.freeze({
    report: "Profesionální zpráva",
    contract: "Smlouva a právní dokument",
    analysis: "Analýza a tabulky",
    presentation: "Prezentace a infografika"
  });
  const MODEL_VERSION = 1;
  let latest = { ...DEFAULTS };
  let panelRoot = null;

  function normalizeOptions(raw) {
    const obj = raw && typeof raw === "object" ? raw : {};
    const choose = (key, valid) => valid.includes(obj[key]) ? obj[key] : DEFAULTS[key];
    return {
      format: choose("format", ["word", "pdf", "both"]),
      mode: choose("mode", ["hybrid", "editable", "visual"]),
      template: choose("template", Object.keys(TEMPLATE_LABELS)),
      scope: choose("scope", ["final", "selected", "loaded"]),
      orientation: choose("orientation", ["auto", "portrait", "landscape"]),
      includeArchive: Boolean(obj.includeArchive),
      selectedIds: Array.isArray(obj.selectedIds) ? obj.selectedIds.slice(0, 100).map(String) : []
    };
  }

  function storeOptions(obj) {
    latest = normalizeOptions(obj);
    try {
      const area = (typeof browser !== "undefined" ? browser : chrome).storage?.local;
      const result = area?.set?.({ craftExportOptions: {
        ...latest, selectedIds: []
      }});
      if (result?.catch) result.catch(() => {});
    } catch { /* use in-memory preferences when storage is disabled */ }
  }

  function loadOptions() {
    try {
      const area = (typeof browser !== "undefined" ? browser : chrome).storage?.local;
      if (!area?.get) return Promise.resolve({ ...latest });
      const result = area.get("craftExportOptions");
      if (result?.then) return result.then(data => normalizeOptions(data?.craftExportOptions));
      return new Promise(resolve => area.get("craftExportOptions", data => resolve(normalizeOptions(data?.craftExportOptions))));
    } catch { return Promise.resolve({ ...latest }); }
  }

  function safeText(value, maxLength = 1000) {
    return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, maxLength);
  }

  function describeSnapshot(snapshot, title, opts) {
    const root = snapshot.root;
    const tables = Array.from(root.querySelectorAll("table"));
    const headings = Array.from(root.querySelectorAll("h1,h2,h3,h4")).map(el => ({
      level: Number(el.tagName.slice(1)),
      text: safeText(el.textContent, 180)
    }));
    const rows = table => Array.from(table.querySelectorAll("tr")).filter(r => r.closest("table") === table);
    const colCount = row => Array.from(row.children).filter(el => /^(TD|TH)$/.test(el.tagName))
      .reduce((count,cell) => count + Math.max(1, Number(cell.getAttribute("colspan")||1)), 0);
    const structuredTables = tables.map((table,index) => {
      const trows = rows(table);
      return {
        index,
        columns: Math.max(0, ...trows.map(colCount)),
        rows: trows.length,
        data: trows.map(r => Array.from(r.children)
          .filter(c => /^(TD|TH)$/.test(c.tagName))
          .map(c => safeText(c.textContent, 1600)))
      };
    });
    const text = root.innerText || root.textContent || "";
    const plainText = text.replace(/\s+/g, " ").trim();
    const images = Array.from(root.querySelectorAll("img")).map(img => ({
      alt: safeText(img.alt, 140),
      embedded: img.hasAttribute("data-craft-image-id"),
      width: img.width || 0,
      height: img.height || 0
    }));
    const links = Array.from(root.querySelectorAll("a[href]"))
      .filter(el => /^(https?:|mailto:)/i.test(el.getAttribute("href")||""))
      .map(el => ({
        title: safeText(el.textContent, 180),
        url: el.getAttribute("href")
      }));
    const options = normalizeOptions(opts);
    return {
      schema: "art.craft.export.v" + MODEL_VERSION,
      title: safeText(title, 180),
      timestamp: new Date().toISOString(),
      sourceURL: typeof location !== "undefined" ? location.href : "",
      language: "cs-CZ",
      options,
      counts: {
        characters: plainText.length,
        words: plainText ? plainText.split(/\s+/).length : 0,
        headings: headings.length,
        tables: tables.length,
        tableCells: structuredTables.reduce((sum,t) => sum + t.data.reduce((n,r) => n+r.length,0), 0),
        media: snapshot.media.length,
        links: links.length
      },
      headings, tables: structuredTables, images, links,
      warnings: snapshot.warnings.slice(),
      text: plainText
    };
  }

  function chooseLayout(model, opts) {
    const options = normalizeOptions(opts);
    const widest = Math.max(0, ...model.tables.map(x => x.columns));
    const landscape = options.orientation === "landscape" ||
      (options.orientation === "auto" && (widest >= 8 || options.template === "presentation"));
    return {
      orientation: landscape ? "landscape" : "portrait",
      widestTableColumns: widest,
      pageWidthTwips: landscape ? 14003 : 9072,
      pageWidth: landscape ? 16838 : 11906,
      pageHeight: landscape ? 11906 : 16838
    };
  }

  function preflight(model, layout) {
    const issues = [];
    const note = (level, code, message) => issues.push({level, code, message});
    if (model.counts.characters < 1) note("error", "EMPTY", "Odpověď je prázdná nebo neúplná.");
    else note("ok", "CONTENT", "Obsah: " + model.counts.words + " slov.");
    if (model.warnings.length) note("warning", "MEDIA", model.warnings.length + " obrazových prvků může být neúplných.");
    else note("ok", "MEDIA", "Zachyceno " + model.counts.media + " obrazových prvků.");
    const uncaptured = model.images.filter(img => !img.embedded).length;
    if (uncaptured) note("warning", "UNCAPTURED", uncaptured + " obrázků se nepodařilo vložit jako nezávislá data.");
    if (layout.widestTableColumns > 12) note("warning", "WIDE_TABLE", "Tabulka nad 12 sloupců vyžaduje kontrolu čitelnosti.");
    else note("ok", "TABLES", model.counts.tables + " tabulek; stránka A4 " + (layout.orientation === "landscape" ? "na šířku" : "na výšku") + ".");
    note("ok", "LANGUAGE", "Jazyk dokumentu cs-CZ; typografická pravidla a ochrana nadpisů.");
    note("ok", "LINKS", model.counts.links + " externích odkazů.");
    return {pass:!issues.some(x=>x.level==="error"), issues,
      warnings:issues.filter(x=>x.level==="warning").length};
  }

  function themeCss(model, opts, layout) {
    const options = normalizeOptions(opts);
    const accent = options.template === "contract" ? "#263445" :
      options.template === "analysis" ? "#245779" :
      options.template === "presentation" ? "#276B67" : "#203854";
    const blocks = [
      "@page { size: A4 " + layout.orientation + "; margin: 25mm 25mm 22.5mm 25mm; }",
      "body { color:#26323d !important; }",
      "h1,h2,h3,h4 { color:" + accent + " !important; }",
      "table { width:100% !important; }"
    ];
    if (options.template === "contract") {
      blocks.push("h1 {text-align:center !important; text-transform:uppercase;}");
      blocks.push("h2 {border-bottom:1px solid #cbd5df; padding-bottom:4pt;}");
    }
    if (options.template === "presentation") {
      blocks.push("h1 {font-size:22pt !important; line-height:1.15 !important;}");
      blocks.push("img {max-height:160mm !important; object-fit:contain;}");
    }
    if (options.mode === "editable") {
      blocks.push("blockquote {background:transparent !important;}");
      blocks.push("p {text-align:justify !important;}");
    }
    if (options.mode === "visual") {
      blocks.push("p {text-align:left !important;}");
      blocks.push("img,svg { -webkit-print-color-adjust:exact; print-color-adjust:exact; }");
    }
    return blocks.join("\n");
  }

  function listAvailableAnswers() {
    const selector = '[data-markdown-text-style="assistant-message"]';
    const nodes = Array.from(document.querySelectorAll(selector));
    const groups = new Map();
    for (const [i,node] of nodes.entries()) {
      if (node.closest('[data-user-message-bubble="true"]')) continue;
      const turn = node.closest("[data-talvt-turn-state]") ||
        node.closest('[data-message-author-role="assistant"]') ||
        node.closest("article") || node;
      if(!groups.has(turn))groups.set(turn,[]);
      groups.get(turn).push(node);
    }
    const items = [];
    let i=0;
    for(const [turn,parts] of groups) {
      const last=parts[parts.length-1];
      if(!last || !safeText(last.textContent,300))continue;
      const messageId=last.closest("[data-message-id]")?.getAttribute("data-message-id");
      const contentId=last.closest("[data-content-search-unit-key]")?.getAttribute("data-content-search-unit-key");
      const finalParts=messageId?
        parts.filter(el=>el.closest("[data-message-id]")?.getAttribute("data-message-id")===messageId):
        contentId?
          parts.filter(el=>el.closest("[data-content-search-unit-key]")?.getAttribute("data-content-search-unit-key")===contentId):
          [last];
      const title=safeText(last.querySelector("h1,h2,h3")?.textContent ||
        last.textContent || "Odpověď",85);
      items.push({key:"turn:"+(i++),title,nodes:finalParts});
    }
    return items;
  }

  function sourcesFor(message, opts, responseNodes) {
    const options = normalizeOptions(opts);
    if(options.scope === "final") return responseNodes(message);
    const items = listAvailableAnswers();
    let selected = items;
    if(options.scope === "selected") selected = items.filter(x => options.selectedIds.includes(x.key));
    const out = selected.flatMap(x => x.nodes);
    if (!out.length) throw new Error("Nebyla vybrána žádná načtená odpověď.");
    return out;
  }

  function htmlForPreview(root, style) {
    const sanitized = root.cloneNode(true);
    sanitized.querySelectorAll("script,iframe,object,embed,form").forEach(el => el.remove());
    for(const node of sanitized.querySelectorAll("*")){
      for (const attribute of Array.from(node.attributes)) {
        if(attribute.name.toLowerCase().startsWith("on"))node.removeAttribute(attribute.name);
      }
    }
    return '<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\';"><style>' +
      String(style || "") + '</style></head><body>' + sanitized.outerHTML + '</body></html>';
  }

  async function archive(snapshot, model, opts) {
    if(!crypto?.subtle) throw new Error("Pro kontrolní součet je vyžadováno bezpečné prostředí prohlížeče.");
    const text = new TextEncoder().encode(model.text);
    const bytes = await crypto.subtle.digest("SHA-256", text);
    const fingerprint = Array.from(new Uint8Array(bytes)).map(x=>x.toString(16).padStart(2,"0")).join("");
    return {
      manifest: {
        ...model,
        sha256Text: fingerprint,
        media: snapshot.media.map(i=>({id:i.id,width:i.width,height:i.height,format:i.data.split(";")[0]}))
      },
      html: htmlForPreview(snapshot.root, "")
    };
  }

  function createPanel(params) {
    panelRoot?.remove();
    const root = document.createElement("div");
    root.className = "craft-advanced-overlay";
    root.setAttribute("role","presentation");
    const modal = document.createElement("section");
    modal.className = "craft-advanced-modal";
    modal.setAttribute("role","dialog");
    modal.setAttribute("aria-modal","true");
    modal.setAttribute("aria-label","ART Craft Export – rozšířený export");
    root.appendChild(modal);
    const top = document.createElement("div");
    top.className = "craft-advanced-header";
    const title=document.createElement("strong");
    title.textContent="ART Craft Export";
    const close=document.createElement("button");
    close.type="button";close.className="craft-advanced-close";close.textContent="×";
    close.setAttribute("aria-label","Zavřít nabídku");
    close.onclick=()=>root.remove();
    top.append(title,close);modal.appendChild(top);
    const intro=document.createElement("p");
    intro.textContent="Vyberte formát a styl dokumentu. Údaje zůstávají na tomto zařízení.";
    intro.className="craft-advanced-description";modal.appendChild(intro);

    const fields=document.createElement("div");
    fields.className="craft-advanced-fields";
    modal.appendChild(fields);
    const selections={};
    const select=(key,label,options)=>{
      const group=document.createElement("label");
      group.className="craft-advanced-field";
      const cap=document.createElement("span");cap.textContent=label;
      const input=document.createElement("select");
      input.dataset.option=key;
      for(const [value,text] of options){
        const option=document.createElement("option");option.value=value;option.textContent=text;input.appendChild(option);
      }
      group.append(cap,input);fields.appendChild(group);
      selections[key]=input;
    };
    select("format","Výstup",[["both","WordCraft + PdfCraft"],["word","DOCX – editovatelný"],["pdf","PDF – pro tisk"]]);
    select("template","Šablona",Object.entries(TEMPLATE_LABELS));
    select("mode","Režim",[["hybrid","Hybrid Smart Export"],["editable","Professional Edit"],["visual","Visual Fidelity"]]);
    select("orientation","Stránka",[["auto","Automatická A4"],["portrait","A4 na výšku"],["landscape","A4 na šířku"]]);
    select("scope","Rozsah",[["final","Závěrečná odpověď"],["selected","Vybrané načtené odpovědi"],["loaded","Všechny načtené odpovědi"]]);

    const selectionBox=document.createElement("div");
    selectionBox.className="craft-advanced-selection";fields.appendChild(selectionBox);
    const archiveRow=document.createElement("label");
    archiveRow.className="craft-advanced-archive";
    const arch=document.createElement("input");arch.type="checkbox";
    const archText=document.createElement("span");archText.textContent="Uložit také kontrolní archiv (HTML + JSON)";
    archiveRow.append(arch,archText);fields.appendChild(archiveRow);
    const notices=document.createElement("div");
    notices.className="craft-advanced-notices";notices.setAttribute("aria-live","polite");modal.appendChild(notices);
    const foot=document.createElement("div");
    foot.className="craft-advanced-actions";
    const preview=document.createElement("button");preview.type="button";preview.textContent="Náhled a kontrola";
    preview.className="craft-advanced-secondary";
    const exportButton=document.createElement("button");exportButton.type="button";exportButton.textContent="Vytvořit dokument";
    exportButton.className="craft-advanced-primary";
    foot.append(preview,exportButton);modal.appendChild(foot);
    const previews=document.createElement("div");
    previews.className="craft-advanced-preview";
    modal.appendChild(previews);
    document.body.appendChild(root);
    panelRoot=root;

    const available=listAvailableAnswers().slice(-60);
    const setSelectionVisible=()=>{
      selectionBox.replaceChildren();
      const scope=selections.scope.value;
      if(scope==="final")return;
      const summary=document.createElement("p");
      summary.textContent=scope==="loaded"?
        "Zahrnou se všechny právě načtené odpovědi, nikoli zprávy mimo otevřenou stránku.":
        "Označte odpovědi, které se mají spojit.";
      selectionBox.appendChild(summary);
      if(scope==="selected"){
        for(const [i,item] of available.entries()){
          const label=document.createElement("label");
          label.className="craft-advanced-choice";
          const check=document.createElement("input");
          check.type="checkbox";check.dataset.answer=item.key;
          const span=document.createElement("span");span.textContent=(i+1)+". "+item.title;
          label.append(check,span);selectionBox.appendChild(label);
        }
      }
    };
    selections.scope.addEventListener("change",setSelectionVisible);
    const current=()=>normalizeOptions({
      ...Object.fromEntries(Object.entries(selections).map(([k,v])=>[k,v.value])),
      includeArchive:arch.checked,
      selectedIds:Array.from(selectionBox.querySelectorAll('input[data-answer]:checked')).map(x=>x.dataset.answer)
    });
    const notice=(message,level="info")=>{
      const p=document.createElement("p");p.className="craft-advanced-msg craft-msg-"+level;
      p.textContent=message;notices.replaceChildren(p);
    };
    const prepare=async()=>{
      const options=current();
      storeOptions(options);
      notice("Kontroluji obsah, obrázky, odkazy a sazbu…");
      const value=await params.prepare(options);
      const findings=value.check?.issues||[];
      const results=document.createElement("div");
      results.className="craft-advanced-checks";
      for(const item of findings) {
        const row=document.createElement("p");
        row.textContent=(item.level==="ok"?"✓ " : item.level==="error"?"✕ ":"! ")+item.message;
        row.className="craft-msg-"+item.level;
        results.appendChild(row);
      }
      notices.replaceChildren(results);
      return value;
    };
    preview.onclick=async()=>{
      preview.disabled=true;
      try{
        const data=await prepare();
        previews.replaceChildren();
        const layout=document.createElement("div");
        layout.className="craft-advanced-comparison";
        const a=document.createElement("div"),b=document.createElement("div");
        const la=document.createElement("strong"),lb=document.createElement("strong");
        la.textContent="Zachycený obsah";lb.textContent="Tiskový náhled (A4)";
        const fa=document.createElement("iframe"),fb=document.createElement("iframe");
        for(const f of [fa,fb]) { f.setAttribute("sandbox","");f.setAttribute("title","Náhled dokumentu"); }
        fa.srcdoc=htmlForPreview(data.snapshot.root,"body{font-family:Arial;padding:18px}");
        fb.srcdoc=data.html;
        a.append(la,fa);b.append(lb,fb);layout.append(a,b);
        previews.append(layout);
      }catch(error){notice(String(error?.message||error),"error");}
      finally{preview.disabled=false;}
    };
    exportButton.onclick=async()=>{
      exportButton.disabled=true;
      try{
        const data=await prepare();
        if(!data.check.pass)throw new Error("Export nelze dokončit: obsah neprošel kontrolou.");
        await params.export(data,current());
        notice("Dokument byl odeslán k uložení. Pokud nebyl nativní můstek dostupný, byl použit záložní režim.", "ok");
      }catch(error){notice("Export: "+String(error?.message||error),"error");}
      finally{exportButton.disabled=false;}
    };
    root.addEventListener("click",event=>{if(event.target===root)root.remove();});
    const esc=(event)=>{if(event.key==="Escape"){root.remove();document.removeEventListener("keydown",esc,true);}};
    document.addEventListener("keydown",esc,true);
    void loadOptions().then(opts=>{
      for(const [k,v] of Object.entries(selections))v.value=opts[k];
      arch.checked=opts.includeArchive;
      setSelectionVisible();
    });
    close.focus();
    return root;
  }

  globalThis.CraftExportAdvanced = Object.freeze({
    DEFAULTS, normalizeOptions, storeOptions, loadOptions,
    describeSnapshot, chooseLayout, preflight, themeCss,
    listAvailableAnswers, sourcesFor, archive, createPanel
  });
})();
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
    includeTOC: false,
    includeSources: false,
    destination: "downloads",
    redaction: "none",
    customColor: "#203854",
    selectedIds: []
  });

  const TEMPLATE_LABELS = Object.freeze({
    report: "Profesionální zpráva",
    contract: "Smlouva a právní dokument",
    analysis: "Analýza a tabulky",
    presentation: "Prezentace a infografika",
    "art-kids": "ART Kids – rodinné dokumenty",
    "art-pics": "ART Pics – obrazové reporty",
    "art-books": "ART Books – publikace",
    "art-docs": "ART Docs – evidence a archiv",
    "art-taxes": "ART Taxes – účetní zprávy",
    "art-units": "ART Units – SVJ a nemovitosti",
    "art-sports": "ART Sports – sportovní výstupy"
  });
  // These are illustrative miniature layouts, not official/approved corporate-identity artwork.
  // They are generated locally with CSS shapes; no fonts, stock images or network calls.
  const TEMPLATE_VISUALS = Object.freeze({
    report: {group:"documents",kind:"report",tone:"#203854",title:"Souhrnná zpráva",
      hint:"Titul, důležité závěry a přehledné kapitoly",category:"Zpráva"},
    contract: {group:"documents",kind:"contract",tone:"#364A61",title:"Nájemní smlouva",
      hint:"Formální články, odstavce a podpisy",category:"Smlouva"},
    analysis: {group:"documents",kind:"analysis",tone:"#245779",title:"Finanční analýza",
      hint:"Grafy, tabulky, částky a porovnání",category:"Analýza"},
    presentation: {group:"documents",kind:"presentation",tone:"#276B67",title:"Prezentace",
      hint:"Obrazové bloky, velké titulky a diagramy",category:"Prezentace"},
    "art-kids": {group:"art",kind:"kids",tone:"#D46A87",title:"Rodinný plán",
      hint:"Kalendář, péče a rodinné přehledy",category:"ART Kids"},
    "art-pics": {group:"art",kind:"pics",tone:"#8669B2",title:"Obrazová galerie",
      hint:"Fotografie, popisky a sady obrázků",category:"ART Pics"},
    "art-books": {group:"art",kind:"books",tone:"#9B7154",title:"Knižní dokument",
      hint:"Kapitoly, obsah a publikace",category:"ART Books"},
    "art-docs": {group:"art",kind:"docs",tone:"#5884A0",title:"Evidence dokumentů",
      hint:"Dokumentace, protokoly a archiv",category:"ART Docs"},
    "art-taxes": {group:"art",kind:"taxes",tone:"#3B9583",title:"Účetní výkaz",
      hint:"Položky, účetní sestavy a součty",category:"ART Taxes"},
    "art-units": {group:"art",kind:"units",tone:"#4677A3",title:"Zpráva SVJ",
      hint:"Nemovitosti, provoz a správa jednotek",category:"ART Units"},
    "art-sports": {group:"art",kind:"sports",tone:"#D9953F",title:"Sportovní report",
      hint:"Výkony, statistiky a výsledky",category:"ART Sports"}
  });

  function templateVisualInfo(key) {
    return TEMPLATE_VISUALS[key] || TEMPLATE_VISUALS.report;
  }

  function createTemplateThumbnail(key, tone) {
    const meta=templateVisualInfo(key);
    const stage=document.createElement("div");
    stage.className="craft-template-stage";
    stage.setAttribute("aria-hidden","true");
    const page=document.createElement("div");
    page.className="craft-template-page craft-template-page--"+meta.kind;
    page.style.setProperty("--craft-template-accent",tone||meta.tone);
    const el=(parent,tag,cls,label)=>{
      const element=document.createElement(tag);
      if(cls)element.className=cls;
      if(label!==undefined)element.textContent=label;
      parent.appendChild(element);
      return element;
    };
    const lines=(parent,count,widths)=>{
      for(let i=0;i<count;i++){
        el(parent,"div","craft-mini-line craft-mini-line--"+(widths?.[i]||"long"));
      }
    };
    el(page,"div","craft-mini-topline");
    el(page,"div","craft-mini-eyebrow",meta.category.toUpperCase());
    const title=el(page,"div","craft-mini-heading",meta.title);
    if(meta.kind==="contract"){
      title.classList.add("craft-mini-heading--center");
      el(page,"div","craft-mini-rule");
      for(let i=1;i<=2;i++){
        el(page,"div","craft-mini-article","ČLÁNEK "+["I.","II."][i-1]);
        lines(page,3,["long","long","medium"]);
      }
      const signatures=el(page,"div","craft-mini-signatures");
      el(signatures,"div","craft-mini-signature");
      el(signatures,"div","craft-mini-signature");
    }else if(meta.kind==="analysis" || meta.kind==="taxes" || meta.kind==="units"){
      const stats=el(page,"div","craft-mini-stats");
      for(let i=0;i<3;i++)el(stats,"div","craft-mini-stat"+(i===0?" craft-mini-stat--main":""));
      lines(page,2,["long","medium"]);
      if(meta.kind==="units"){
        const building=el(page,"div","craft-mini-building");
        for(let i=0;i<9;i++)el(building,"span","craft-mini-window");
      }else if(meta.kind==="analysis"){
        const graph=el(page,"div","craft-mini-chart");
        for(let i=0;i<5;i++){
          const bar=el(graph,"span","craft-mini-bar");
          bar.style.height=[35,63,46,87,68][i]+"%";
        }
      }
      const table=el(page,"div","craft-mini-table");
      for(let i=0;i<4;i++){
        const row=el(table,"div","craft-mini-tr"+(i===0?" craft-mini-tr--header":""));
        for(let j=0;j<3;j++)el(row,"span","craft-mini-td");
      }
    }else if(meta.kind==="presentation" || meta.kind==="pics"){
      const hero=el(page,"div","craft-mini-hero");
      el(hero,"span","craft-mini-sun");
      el(hero,"span","craft-mini-hill");
      const mosaic=el(page,"div","craft-mini-mosaic");
      for(let i=0;i<3;i++){
        const tile=el(mosaic,"div","craft-mini-tile");
        el(tile,"span","craft-mini-tile-shape");
      }
      lines(page,2,["long","short"]);
    }else if(meta.kind==="kids"){
      const heart=el(page,"div","craft-mini-heart","♥");
      lines(page,2,["medium","short"]);
      const calendar=el(page,"div","craft-mini-calendar");
      for(let i=0;i<21;i++)el(calendar,"span",i%6===0?"craft-mini-calendar-dot craft-mini-calendar-dot--accent":"craft-mini-calendar-dot");
      el(page,"div","craft-mini-callout");
    }else if(meta.kind==="books"){
      lines(page,2,["medium","short"]);
      el(page,"div","craft-mini-rule");
      el(page,"div","craft-mini-article","KAPITOLA I.");
      lines(page,6,["long","long","medium","long","long","short"]);
      const bookmark=el(page,"div","craft-mini-bookmark");
    }else if(meta.kind==="docs"){
      const tabs=el(page,"div","craft-mini-folder-head");
      el(tabs,"span","craft-mini-folder-tab");
      for(let i=0;i<3;i++){
        const row=el(page,"div","craft-mini-docline");
        el(row,"span","craft-mini-doc-icon");
        el(row,"span","craft-mini-doc-text");
      }
      const card=el(page,"div","craft-mini-callout");
      lines(card,2,["long","short"]);
    }else if(meta.kind==="sports"){
      const podium=el(page,"div","craft-mini-podium");
      for(const size of [50,85,65]){
        const bar=el(podium,"span","craft-mini-podium-bar");
        bar.style.height=size+"%";
      }
      const metrics=el(page,"div","craft-mini-stats");
      for(let i=0;i<3;i++)el(metrics,"div","craft-mini-stat");
      lines(page,3,["long","medium","short"]);
    }else {
      lines(page,3,["long","long","medium"]);
      const callout=el(page,"div","craft-mini-callout");
      lines(callout,2,["medium","short"]);
      el(page,"div","craft-mini-article","DOPORUČENÍ");
      lines(page,3,["long","long","short"]);
    }
    el(page,"div","craft-mini-footer");
    stage.appendChild(page);
    return stage;
  }

  const MODEL_VERSION = 1;
  let latest = { ...DEFAULTS };
  let panelRoot = null;
  let importedConversations = [];
  let activeImportedId = null;

  function normalizeOptions(raw) {
    const obj = raw && typeof raw === "object" ? raw : {};
    const choose = (key, valid) => valid.includes(obj[key]) ? obj[key] : DEFAULTS[key];
    return {
      format: choose("format", ["word", "pdf", "both"]),
      mode: choose("mode", ["hybrid", "editable", "visual"]),
      template: choose("template", Object.keys(TEMPLATE_LABELS)),
      scope: choose("scope", ["final", "selected", "loaded", "imported"]),
      orientation: choose("orientation", ["auto", "portrait", "landscape"]),
      includeArchive: Boolean(obj.includeArchive),
      includeTOC: Boolean(obj.includeTOC),
      includeSources: Boolean(obj.includeSources),
      destination: choose("destination", ["downloads", "icloud"]),
      redaction: choose("redaction", ["none", "contacts", "finance", "both"]),
      customColor: /^#[0-9a-f]{6}$/i.test(obj.customColor || "") ? obj.customColor : DEFAULTS.customColor,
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
    // Detached HTML clones do not reliably expose innerText. Join adjacent
    // text nodes explicitly so table cells/headings do not become false words.
    const textNodes=[];
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
      const part=(walker.currentNode.nodeValue||"").trim();
      if(part)textNodes.push(part);
    }
    const plainText = textNodes.join(" ").replace(/\s+/g, " ").trim();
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
      sourceURL: typeof location !== "undefined" ? location.origin + location.pathname : "",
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
      redaction: snapshot.redaction || {count:0},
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
    const accent = options.template.startsWith("art-") ? options.customColor :
      options.template === "contract" ? "#263445" :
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

  function importConversationsObject(data) {
    const source=Array.isArray(data)?data:
      Array.isArray(data?.conversations)?data.conversations:[data];
    const extracted=[];
    for(const [index,entry] of source.entries()){
      if(!entry || typeof entry!=="object" || !entry.mapping)continue;
      const title=safeText(entry.title || "Konverzace "+(index+1),160);
      const mapping=entry.mapping;
      let raw=[];
      if(entry.current_node && mapping[entry.current_node]){
        const chain=[];
        const seen=new Set();
        let nodeId=entry.current_node;
        while(nodeId && mapping[nodeId] && !seen.has(nodeId) && chain.length<20000){
          seen.add(nodeId);chain.push(mapping[nodeId]);nodeId=mapping[nodeId].parent;
        }
        raw=chain.reverse();
      }else{
        raw=Object.values(mapping).sort((a,b)=>
          (a.message?.create_time||0)-(b.message?.create_time||0));
      }
      const node=document.createElement("section");
      node.className="craft-imported-conversation";
      const head=document.createElement("h1");head.textContent=title;node.appendChild(head);
      let count=0;
      for(const row of raw){
        const message=row?.message;
        const role=message?.author?.role;
        if(!["user","assistant"].includes(role))continue;
        const channel=message?.metadata?.channel;
        if(role==="assistant" && channel && channel!=="final")continue;
        const parts=Array.isArray(message?.content?.parts)?message.content.parts:[];
        const fragments=parts.map(part=>typeof part==="string"?part:
          typeof part?.text==="string"?part.text:"").filter(Boolean);
        if(!fragments.length)continue;
        const section=document.createElement("section");
        const label=document.createElement("h2");
        label.textContent=role==="user"?"Zadání":"Odpověď";
        section.appendChild(label);
        for(const fragment of fragments){
          const lines=fragment.split(/\r?\n/);
          for(const line of lines){
            if(!line.trim())continue;
            const paragraph=document.createElement("p");
            paragraph.textContent=line;
            section.appendChild(paragraph);
          }
        }
        node.appendChild(section);
        count++;
      }
      if(count)extracted.push({id:"import:"+index,title,count,node});
    }
    importedConversations=extracted.slice(0,200);
    activeImportedId=importedConversations[0]?.id||null;
    return importedConversations.map(({id,title,count})=>({id,title,count}));
  }

  async function importConversationFile(file) {
    if(!file || !/\.json$/i.test(file.name||""))throw new Error("Vyberte soubor conversations.json ze svého exportu ChatGPT.");
    if(file.size>150*1024*1024)throw new Error("Soubor přesahuje 150 MB. Rozdělte archiv na menší části.");
    return importConversationsObject(JSON.parse(await file.text()));
  }

  function importedTitle() {
    return importedConversations.find(x=>x.id===activeImportedId)?.title || "Importovaná konverzace";
  }

  function selectImported(id) {
    if(!importedConversations.some(x=>x.id===id))throw new Error("Neznámá importovaná konverzace");
    activeImportedId=id;
  }

  function sourcesFor(message, opts, responseNodes) {
    const options = normalizeOptions(opts);
    if(options.scope === "final") return responseNodes(message);
    if(options.scope === "imported"){
      const selected=importedConversations.find(x=>x.id===activeImportedId);
      if(!selected)throw new Error("Nejprve vyberte vlastní archiv a konverzaci.");
      return [selected.node];
    }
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

  function redactSnapshot(snapshot, opts) {
    const options=normalizeOptions(opts);
    const out=snapshot.root;
    if(options.redaction === "none") return snapshot;
    const patterns=[];
    if(["contacts","both"].includes(options.redaction)){
      patterns.push([/[\w.+%-]+@[\w.-]+\.[A-Za-z]{2,}/g,"[E-MAIL SKRYT]"]);
      patterns.push([/(?<!\d)(?:\+420[\s\u00a0-]?)?[67]\d{2}[\s\u00a0-]?\d{3}[\s\u00a0-]?\d{3}(?!\d)/g,"[TELEFON SKRYT]"]);
    }
    if(["finance","both"].includes(options.redaction)){
      patterns.push([/\bCZ(?:[\s\u00a0]?\d){22}\b/gi,"[IBAN SKRYT]"]);
      patterns.push([/\b(?:\d{1,6}-)?\d{2,10}\/\d{4}\b/g,"[ÚČET SKRYT]"]);
      patterns.push([/\b\d{6}\/\d{3,4}\b/g,"[IDENTIFIKÁTOR SKRYT]"]);
    }
    let count=0;
    const walker=document.createTreeWalker(out,NodeFilter.SHOW_TEXT);
    const nodes=[];
    while(walker.nextNode())nodes.push(walker.currentNode);
    for(const node of nodes){
      if(node.parentElement?.closest("script,style"))continue;
      let text=node.nodeValue||"";
      for(const [regex,label] of patterns){
        text=text.replace(regex,()=>{count++;return label;});
      }
      node.nodeValue=text;
    }
    for(const link of out.querySelectorAll("a[href]")){
      const href=link.getAttribute("href")||"";
      if(options.redaction!=="none" && /^(mailto:|tel:)/i.test(href))link.removeAttribute("href");
    }
    snapshot.redaction={count,mode:options.redaction};
    if(snapshot.media.length){
      snapshot.warnings.push("Anonymizace se nevztahuje na text vložený přímo v obrázcích.");
    }
    return snapshot;
  }

  function enhanceSnapshot(snapshot, opts) {
    const options=normalizeOptions(opts);
    const root=snapshot.root;
    if(options.includeTOC){
      const headings=Array.from(root.querySelectorAll("h1,h2,h3"));
      if(headings.length>2){
        const nav=document.createElement("nav");
        nav.className="craft-export-toc";
        const title=document.createElement("h2");title.textContent="Obsah";nav.appendChild(title);
        const list=document.createElement("ol");nav.appendChild(list);
        for(const [i,heading] of headings.entries()){
          const id="art-section-"+(i+1);
          heading.id=id;
          const li=document.createElement("li"),link=document.createElement("a");
          link.href="#"+id;link.textContent=safeText(heading.textContent,160);
          li.appendChild(link);list.appendChild(li);
        }
        headings[0].after(nav);
      }
    }
    if(options.includeSources){
      const links=Array.from(root.querySelectorAll("a[href]"))
        .filter(el=>/^(https?:|mailto:)/i.test(el.getAttribute("href")||""));
      const seen=new Set(), sources=[];
      for(const link of links){
        const url=link.getAttribute("href");
        if(seen.has(url))continue;
        seen.add(url);sources.push({url,label:safeText(link.textContent,140)||url});
      }
      if(sources.length){
        const section=document.createElement("section");
        section.className="craft-export-sources";
        const h=document.createElement("h2");h.textContent="Zdroje a odkazy";section.appendChild(h);
        const list=document.createElement("ol");
        for(const source of sources.slice(0,120)){
          const li=document.createElement("li"),a=document.createElement("a");
          a.href=source.url;a.textContent=source.label;
          li.appendChild(a);list.appendChild(li);
        }
        section.appendChild(list);root.appendChild(section);
      }
    }
    return snapshot;
  }

  function csvForTable(table) {
    const quote=value=>{
      const s=String(value??"").replace(/^[=+@-]/,x=>"'"+x);
      return '"'+s.replace(/"/g,'""')+'"';
    };
    return "\ufeff"+table.data.map(row=>row.map(quote).join(";")).join("\r\n")+"\r\n";
  }

  async function archive(snapshot, model, opts) {
    if(!crypto?.subtle) throw new Error("Pro kontrolní součet je vyžadováno bezpečné prostředí prohlížeče.");
    const encoder=new TextEncoder();
    const hex=bytes=>Array.from(new Uint8Array(bytes)).map(x=>x.toString(16).padStart(2,"0")).join("");
    const digest=async data=>hex(await crypto.subtle.digest("SHA-256",data));
    const text=encoder.encode(model.text);
    const fingerprint=await digest(text);
    const html=htmlForPreview(snapshot.root,"");
    const files=[
      {name:"document.html",data:html},
      {name:"sources.json",data:JSON.stringify(model.links,null,2)}
    ];
    for (const table of model.tables){
      files.push({name:"data/tabulka-"+String(table.index+1).padStart(2,"0")+".csv",data:csvForTable(table)});
    }
    for (const item of snapshot.media){
      if(!/^data:image\/(png|jpeg);base64,/i.test(item.data))continue;
      const extension=item.data.startsWith("data:image/jpeg") ? ".jpg" : ".png";
      const binary=atob(item.data.slice(item.data.indexOf(",")+1));
      files.push({
        name:"media/obrazek-"+String(item.id).padStart(3,"0")+extension,
        data:Uint8Array.from(binary,ch=>ch.charCodeAt(0))
      });
    }
    const checksums=await Promise.all(files.map(async file=>{
      const bytes=typeof file.data==="string"?encoder.encode(file.data):file.data;
      return {name:file.name,bytes:bytes.byteLength,sha256:await digest(bytes)};
    }));
    const manifest={
      ...model,
      sha256Text:fingerprint,
      fileChecksums:checksums,
      media:snapshot.media.map(i=>({id:i.id,width:i.width,height:i.height,format:i.data.split(";")[0]}))
    };
    files.unshift({name:"manifest.json",data:JSON.stringify(manifest,null,2)});
    files.push({name:"README.txt",data:
      "ART Craft Export – lokální kontrolní archiv\n"+
      "Soubor manifest.json obsahuje SHA-256 jednotlivých součástí.\n"+
      "Dokument HTML a datové soubory mohou obsahovat důvěrné informace.\n"});
    return {manifest,html,files};
  }

  function createPanel(params, initialView = "templates") {
    panelRoot?.remove();
    const root = document.createElement("div");
    root.className = "craft-advanced-overlay";
    root.setAttribute("role","presentation");
    const modal = document.createElement("section");
    modal.className = "craft-advanced-modal";
    modal.setAttribute("role","dialog");
    modal.setAttribute("aria-modal","true");
    modal.setAttribute("aria-label","ART Šablony – profesionální export");
    root.appendChild(modal);
    const top = document.createElement("div");
    top.className = "craft-advanced-header";
    const title=document.createElement("strong");
    title.textContent="ART Šablony";
    const close=document.createElement("button");
    close.type="button";close.className="craft-advanced-close";close.textContent="×";
    close.setAttribute("aria-label","Zavřít nabídku");
    close.onclick=()=>root.remove();
    top.append(title,close);modal.appendChild(top);
    const certification=document.createElement("p");
    certification.className="craft-advanced-caveat";
    certification.textContent="Standardní PDF a editovatelný DOCX. PDF/A a PDF/UA nejsou v této verzi certifikovány a nejsou označovány jako kompatibilní.";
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
    select("scope","Rozsah",[["final","Závěrečná odpověď"],["selected","Vybrané načtené odpovědi"],["loaded","Všechny načtené odpovědi"],["imported","Vlastní archiv conversations.json"]]);
    select("destination","Uložení",[["downloads","Stažené soubory"],["icloud","iCloud Drive / ART Docs / Exporty"]]);
    select("redaction","Ochrana osobních údajů",[["none","Bez anonymizace"],["contacts","E-maily a česká mobilní čísla"],["finance","IBAN, bankovní účty a identifikátory"],["both","Kontakty i finanční údaje"]]);
    const accentRow=document.createElement("label");
    accentRow.className="craft-advanced-field";
    const accentCaption=document.createElement("span");
    accentCaption.textContent="Barva šablony (volitelná)";
    const accentInput=document.createElement("input");accentInput.type="color";
    accentInput.value=DEFAULTS.customColor;
    accentInput.dataset.option="customColor";
    accentRow.append(accentCaption,accentInput);fields.appendChild(accentRow);
    selections.customColor=accentInput;

    // Visual, selectable gallery is available BOTH in the template view
    // and as a compact horizontal strip above the export settings.
    const tabs=document.createElement("div");
    tabs.className="craft-template-tabs";
    tabs.setAttribute("role","tablist");
    tabs.setAttribute("aria-label","Pohled ART Šablony");
    const galleryTab=document.createElement("button");
    galleryTab.type="button";galleryTab.textContent="Galerie šablon";
    galleryTab.dataset.craftTab="templates";
    galleryTab.setAttribute("role","tab");
    const settingsTab=document.createElement("button");
    settingsTab.type="button";settingsTab.textContent="⚙ Nastavení exportu";
    settingsTab.dataset.craftTab="settings";
    settingsTab.setAttribute("role","tab");
    tabs.append(galleryTab,settingsTab);
    modal.insertBefore(tabs,fields);

    const galleryArea=document.createElement("section");
    galleryArea.className="craft-template-selector";
    galleryArea.id="craft-visual-template-gallery";
    galleryArea.setAttribute("aria-label","Vizuální výběr šablony");
    const galleryTop=document.createElement("div");
    galleryTop.className="craft-template-selector-heading";
    const galleryHeading=document.createElement("div");
    const h=document.createElement("h2");h.textContent="Vyberte vzhled dokumentu";
    const subtitle=document.createElement("p");
    subtitle.textContent="Prohlédněte si uspořádání dokumentů ještě před exportem.";
    galleryHeading.append(h,subtitle);
    const groupPicker=document.createElement("div");
    groupPicker.className="craft-template-filters";
    groupPicker.setAttribute("role","group");
    groupPicker.setAttribute("aria-label","Filtrovat šablony");
    const filterButtons=[];
    const grid=document.createElement("div");
    grid.className="craft-template-gallery";
    grid.setAttribute("role","group");
    grid.setAttribute("aria-label","11 vizuálních šablon");
    const cards=[];
    const filter=(group)=>{
      for(const button of filterButtons){
        const selected=button.dataset.filter===group;
        button.setAttribute("aria-pressed",String(selected));
        button.classList.toggle("is-active",selected);
      }
      for(const card of cards){
        card.hidden=(group!=="all" && card.dataset.group!==group);
      }
    };
    for(const [name,label] of [["all","Všechny"],["documents","Dokumenty"],["art","ART aplikace"]]){
      const filterButton=document.createElement("button");
      filterButton.type="button";filterButton.textContent=label;
      filterButton.dataset.filter=name;
      filterButton.className="craft-template-filter";
      filterButton.onclick=()=>filter(name);
      groupPicker.appendChild(filterButton);
      filterButtons.push(filterButton);
    }
    galleryTop.append(galleryHeading,groupPicker);
    galleryArea.appendChild(galleryTop);

    const selectedSummary=document.createElement("p");
    selectedSummary.className="craft-template-chosen";
    selectedSummary.setAttribute("aria-live","polite");
    let selectionInitialized=false;
    const revealSelectedTemplate=()=>{
      if(modal.dataset.view!=="settings" || grid.clientWidth===0)return;
      const card=cards.find(item=>item.getAttribute("aria-pressed")==="true");
      if(!card)return;
      const bounds=card.getBoundingClientRect();
      const outer=grid.getBoundingClientRect();
      grid.scrollLeft+=bounds.left-outer.left-(grid.clientWidth-bounds.width)/2;
    };
    const setSelectedVisual=(templateId,updateColor=false)=>{
      if(!Object.hasOwn(TEMPLATE_LABELS,templateId))return;
      const meta=templateVisualInfo(templateId);
      selections.template.value=templateId;
      if(updateColor || !selectionInitialized)accentInput.value=meta.tone;
      selectionInitialized=true;
      for(const card of cards){
        const selected=card.dataset.template===templateId;
        card.classList.toggle("is-selected",selected);
        card.setAttribute("aria-pressed",String(selected));
        const preview=card.querySelector(".craft-template-page");
        if(preview) preview.style.setProperty("--craft-template-accent",
          selected?accentInput.value:templateVisualInfo(card.dataset.template).tone);
      }
      selectedSummary.textContent="Vybráno: "+TEMPLATE_LABELS[templateId]+" — "+meta.hint;
      requestAnimationFrame(revealSelectedTemplate);
    };
    for(const [key,label] of Object.entries(TEMPLATE_LABELS)){
      const meta=templateVisualInfo(key);
      const card=document.createElement("button");
      card.type="button";
      card.className="craft-template-card";
      card.dataset.template=key;
      card.dataset.group=meta.group;
      card.setAttribute("aria-label","Vybrat šablonu "+label+": "+meta.hint);
      card.appendChild(createTemplateThumbnail(key,meta.tone));
      const text=document.createElement("div");
      text.className="craft-template-card-text";
      const title=document.createElement("strong");
      title.textContent=label;
      const desc=document.createElement("span");
      desc.textContent=meta.hint;
      const check=document.createElement("span");
      check.className="craft-template-card-check";
      check.setAttribute("aria-hidden","true");
      check.textContent="✓";
      text.append(title,desc);
      card.append(text,check);
      card.onclick=()=>{
        setSelectedVisual(key,true);
        selections.template.dispatchEvent(new Event("change",{bubbles:true}));
      };
      grid.appendChild(card);
      cards.push(card);
    }
    galleryArea.append(grid,selectedSummary);
    const disclaimer=document.createElement("p");
    disclaimer.className="craft-template-disclaimer";
    disclaimer.textContent="Miniatury jsou orientačními ukázkami určení šablon. Barvy ART jsou pracovní návrhy, nikoli schváleným CI manuálem. Přesnou sazbu dokumentu ověřte v Náhledu a kontrole.";
    galleryArea.appendChild(disclaimer);
    modal.insertBefore(galleryArea,fields);

    const setView=(view)=>{
      const active=view==="preview"?"preview":view==="settings"?"settings":"templates";
      modal.dataset.view=active;
      fields.hidden=active!=="settings";
      galleryArea.hidden=active==="preview";
      galleryTab.setAttribute("aria-selected",String(active==="templates"));
      settingsTab.setAttribute("aria-selected",String(active==="settings"));
      galleryTab.classList.toggle("is-active",active==="templates");
      settingsTab.classList.toggle("is-active",active==="settings");
      intro.textContent=active==="preview"?
        "Kompaktní kontrola dokumentu a náhled stránek bez vnitřních posuvníků.":
        active==="settings"?
          "Nastavení exportu. Šablony můžete vizuálně vybrat v náhledech nad formulářem.":
          "Zvolte podobu dokumentu. Nastavení formátu a dalších voleb najdete pod ozubeným kolečkem.";
      if(active==="settings")requestAnimationFrame(revealSelectedTemplate);
    };
    galleryTab.onclick=()=>{
      previews.replaceChildren();
      setView("templates");
    };
    settingsTab.onclick=()=>{
      previews.replaceChildren();
      setView("settings");
    };
    selections.template.addEventListener("change",()=>{
      setSelectedVisual(selections.template.value,true);
    });
    accentInput.addEventListener("input",()=>{
      setSelectedVisual(selections.template.value,false);
    });
    setSelectedVisual(DEFAULTS.template,true);
    filter("all");
    setView(initialView);

    const selectionBox=document.createElement("div");
    selectionBox.className="craft-advanced-selection";fields.appendChild(selectionBox);
    const archiveRow=document.createElement("label");
    archiveRow.className="craft-advanced-archive";
    const arch=document.createElement("input");arch.type="checkbox";
    const archText=document.createElement("span");archText.textContent="Uložit také kontrolní archiv (HTML + JSON)";
    archiveRow.append(arch,archText);fields.appendChild(archiveRow);
    const tocRow=document.createElement("label");tocRow.className="craft-advanced-archive";
    const toc=document.createElement("input");toc.type="checkbox";
    const tocLabel=document.createElement("span");tocLabel.textContent="Automaticky sestavit obsah dokumentu";
    tocRow.append(toc,tocLabel);fields.appendChild(tocRow);
    const sourcesRow=document.createElement("label");sourcesRow.className="craft-advanced-archive";
    const sources=document.createElement("input");sources.type="checkbox";
    const sourcesLabel=document.createElement("span");sourcesLabel.textContent="Připojit přehled zdrojů a odkazů";
    sourcesRow.append(sources,sourcesLabel);fields.appendChild(sourcesRow);
    const redactionCaveat=document.createElement("p");
    redactionCaveat.className="craft-advanced-caveat";
    redactionCaveat.textContent="Anonymizace upravuje pouze text dokumentu; údaje přímo v obrázcích vyžadují ruční kontrolu. U exportu se nemění původní zpráva.";
    fields.appendChild(redactionCaveat);
    fields.appendChild(certification);
    const notices=document.createElement("div");
    notices.className="craft-advanced-notices";notices.setAttribute("aria-live","polite");modal.appendChild(notices);
    const foot=document.createElement("div");
    foot.className="craft-advanced-actions";
    const preview=document.createElement("button");preview.type="button";preview.textContent="Náhled a kontrola";
    preview.className="craft-advanced-secondary";
    const exportButton=document.createElement("button");exportButton.type="button";exportButton.textContent="Vytvořit dokument";
    exportButton.className="craft-advanced-primary";
    const historyButton=document.createElement("button");
    historyButton.type="button";historyButton.textContent="Historie a porovnání";
    historyButton.className="craft-advanced-secondary";
    foot.append(preview,exportButton,historyButton);modal.appendChild(foot);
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
      if(scope==="imported"){
        const message=document.createElement("p");
        message.textContent="Import probíhá pouze ve Vašem prohlížeči. Soubor se nikam neodesílá.";
        const file=document.createElement("input");file.type="file";file.accept=".json,application/json";
        file.setAttribute("aria-label","Soubor conversations.json");
        const picker=document.createElement("select");
        picker.setAttribute("aria-label","Importovaná konverzace");
        const refresh=()=>{
          picker.replaceChildren();
          for(const entry of importedConversations){
            const item=document.createElement("option");item.value=entry.id;
            item.textContent=entry.title+" ("+entry.count+" zpráv)";
            picker.appendChild(item);
          }
          if(activeImportedId)picker.value=activeImportedId;
        };
        file.onchange=async()=>{
          try{
            const entries=await importConversationFile(file.files?.[0]);
            message.textContent="Načteno "+entries.length+" konverzací. Vyberte, kterou chcete exportovat.";
            refresh();
          }catch(error){message.textContent="Import selhal: "+String(error?.message||error);}
        };
        picker.onchange=()=>selectImported(picker.value);
        selectionBox.append(message,file,picker);
        refresh();
        return;
      }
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
      includeTOC:toc.checked,
      includeSources:sources.checked,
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
    function compactIframePreview(html, label) {
      const iframe=document.createElement("iframe");
      iframe.className="craft-compact-preview-frame";
      iframe.setAttribute("sandbox","");
      iframe.setAttribute("scrolling","no");
      iframe.setAttribute("tabindex","-1");
      iframe.setAttribute("title",label);
      // The thumbnail is not intended for editing. A scaled first-page excerpt
      // is shown when a PDFKit render is not yet available.
      const fitStyle=[
        "html,body{margin:0!important;padding:0!important;overflow:hidden!important;",
        "scrollbar-width:none!important;overscroll-behavior:none!important;}",
        "html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important;}",
        "body{zoom:0.38!important;width:263.1579%!important;max-width:none!important;}",
        "img,svg,canvas{max-width:100%!important;height:auto!important;}"
      ].join("");
      const marker="</head>";
      iframe.srcdoc=html.includes(marker)?
        html.replace(marker,"<style>"+fitStyle+"</style>"+marker):
        "<!doctype html><html lang='cs'><head><meta charset='utf-8'><style>"+
          fitStyle+"</style></head><body>"+html+"</body></html>";
      return iframe;
    }

    preview.onclick=async()=>{
      preview.disabled=true;
      try{
        const data=await prepare();
        previews.replaceChildren();
        setView("preview");
        modal.scrollTop=0;

        const heading=document.createElement("div");
        heading.className="craft-compact-preview-heading";
        const title=document.createElement("strong");
        title.textContent="Náhled a kontrola";
        const swap=document.createElement("button");
        swap.type="button";
        swap.className="craft-compact-preview-switch";
        swap.textContent="Zobrazit zdroj";
        swap.setAttribute("aria-label","Přepnout zdrojový a výsledný náhled na malém displeji");
        const back=document.createElement("button");
        back.type="button";
        back.className="craft-compact-preview-back";
        back.textContent="← Zpět k nastavení";
        back.onclick=()=>{
          previews.replaceChildren();
          setView("settings");
        };
        heading.append(title,swap,back);
        previews.appendChild(heading);

        const layout=document.createElement("div");
        layout.className="craft-advanced-comparison";
        swap.onclick=()=>{
          const showSource=layout.classList.toggle("craft-preview-show-source");
          swap.textContent=showSource?"Zobrazit PDF":"Zobrazit zdroj";
        };
        const makePane=(titleText)=>{
          const pane=document.createElement("section");
          pane.className="craft-compact-preview-pane";
          const caption=document.createElement("strong");
          caption.textContent=titleText;
          const viewport=document.createElement("div");
          viewport.className="craft-compact-preview-viewport";
          pane.append(caption,viewport);
          layout.appendChild(pane);
          return {pane,viewport};
        };
        const source=makePane("Zdroj – zmenšený náhled");
        source.pane.classList.add("craft-compact-source");
        const pdf=makePane("Výsledné PDF – skutečná stránka");
        pdf.pane.classList.add("craft-compact-pdf");
        source.viewport.appendChild(compactIframePreview(
          htmlForPreview(data.snapshot.root,"body{font-family:Arial;padding:18px}"),
          "Zdrojový dokument – zmenšený náhled první části"
        ));
        pdf.viewport.appendChild(compactIframePreview(
          data.html,"Tisková sazba – zmenšený HTML náhled"
        ));
        previews.appendChild(layout);

        const status=document.createElement("div");
        status.className="craft-compact-preview-status";
        status.setAttribute("aria-live","polite");
        status.textContent="Ověřuji skutečné stránky PDF…";
        previews.appendChild(status);

        // Only one rendered PDF page is displayed at a time. Never use a
        // scrollable thumbnail gallery or force a 420px iframe into the modal.
        if(params.previewPdf){
          try{
            const checked=await params.previewPdf(data);
            if(!root.isConnected || modal.dataset.view!=="preview")return;
            const pages=checked.thumbnails||[];
            const recall=typeof checked.textRecall==="number"?
              ", shoda textu "+Math.round(checked.textRecall*100)+" %" : "";
            const blank=checked.blankPages?.length?
              ", možné prázdné stránky "+checked.blankPages.join(", "):"";
            status.textContent="PDF: "+checked.pageCount+" stran"+recall+blank;
            if(pages.length){
              pdf.viewport.replaceChildren();
              const image=document.createElement("img");
              image.className="craft-compact-pdf-page";
              image.alt="Skutečná vyrenderovaná stránka PDF";
              pdf.viewport.appendChild(image);
              const nav=document.createElement("div");
              nav.className="craft-compact-page-navigation";
              const prev=document.createElement("button");
              prev.type="button";prev.textContent="‹";
              prev.setAttribute("aria-label","Předchozí strana náhledu PDF");
              const pageNo=document.createElement("span");
              const next=document.createElement("button");
              next.type="button";next.textContent="›";
              next.setAttribute("aria-label","Další strana náhledu PDF");
              let selected=0;
              const renderPage=()=>{
                const entry=pages[selected];
                image.src="data:image/jpeg;base64,"+entry.jpeg;
                image.alt="Strana PDF "+entry.index+" z "+checked.pageCount;
                pageNo.textContent="Strana "+entry.index+" / "+checked.pageCount;
                prev.disabled=selected===0;
                next.disabled=selected===pages.length-1;
              };
              prev.onclick=()=>{if(selected>0){selected--;renderPage();}};
              next.onclick=()=>{if(selected<pages.length-1){selected++;renderPage();}};
              nav.append(prev,pageNo,next);
              pdf.pane.appendChild(nav);
              renderPage();
              if(checked.pageCount>pages.length){
                const note=document.createElement("span");
                note.className="craft-compact-preview-note";
                note.textContent="Ukázka prvních "+pages.length+" stran";
                pdf.pane.appendChild(note);
              }
            }else{
              status.textContent+="; zůstává zmenšený tiskový HTML náhled.";
            }
            if(checked.warnings?.length){
              const warning=document.createElement("span");
              warning.className="craft-compact-preview-warning";
              warning.textContent=checked.warnings.join(" ");
              status.appendChild(warning);
            }
          }catch(error){
            status.textContent="PDFKit náhled není dostupný; zobrazen zmenšený tiskový HTML náhled. "+
              String(error?.message||error);
          }
        }else{
          status.textContent="Nativní náhled není dostupný; zobrazen tiskový HTML náhled.";
        }
      }catch(error){
        notice(String(error?.message||error),"error");
        previews.replaceChildren();
        setView("settings");
      }finally{preview.disabled=false;}
    };
    historyButton.onclick=async()=>{
      historyButton.disabled=true;
      try{
        const entries=await params.history?.({limit:80}) || [];
        previews.replaceChildren();
        const section=document.createElement("section");section.className="craft-history-panel";
        const head=document.createElement("h3");head.textContent="Lokální verze uložených dokumentů";
        section.appendChild(head);
        if(!entries.length){
          const empty=document.createElement("p");empty.textContent="Historie zatím neobsahuje žádné exporty.";
          section.appendChild(empty);
        } else {
          const previous=document.createElement("select"),latest=document.createElement("select");
          previous.setAttribute("aria-label","Starší verze");
          latest.setAttribute("aria-label","Novější verze");
          for(const [idx,item] of entries.entries()){
            const label=item.title+" · "+item.kind+" v"+item.version+" · "+item.createdAt;
            for(const selector of [previous,latest]){
              const option=document.createElement("option");option.value=item.id;
              option.textContent=label;selector.appendChild(option);
            }
          }
          if(entries.length>1)previous.selectedIndex=1;
          const compare=document.createElement("button");
          compare.type="button";compare.textContent="Porovnat vybrané verze";
          const output=document.createElement("pre");output.className="craft-history-diff";
          compare.onclick=async()=>{
            output.textContent="Porovnávám…";
            try{
              const result=await params.compare(previous.value,latest.value);
              output.textContent="Přidáno ("+result.addedCount+"):\\n"+
                (result.added||[]).join("\\n")+"\\n\\nOdstraněno ("+result.removedCount+"):\\n"+
                (result.removed||[]).join("\\n");
            }catch(error){output.textContent="Nelze porovnat: "+String(error?.message||error);}
          };
          const labels=document.createElement("div");labels.className="craft-history-controls";
          labels.append(previous,latest,compare);section.append(labels,output);
        }
        previews.appendChild(section);
      }catch(error){notice(String(error?.message||error),"error");}
      finally{historyButton.disabled=false;}
    };
    exportButton.onclick=async()=>{
      exportButton.disabled=true;
      try{
        const data=await prepare();
        if(!data.check.pass)throw new Error("Export nelze dokončit: obsah neprošel kontrolou.");
        const completed=await params.export(data,current());
        notice((Array.isArray(completed)&&completed.length ? completed.join(" · ") : "Dokument byl zpracován.") +
          " Ověřte nativní validaci a případná upozornění.", "ok");
      }catch(error){notice("Export: "+String(error?.message||error),"error");}
      finally{exportButton.disabled=false;}
    };
    root.addEventListener("click",event=>{if(event.target===root)root.remove();});
    const esc=(event)=>{if(event.key==="Escape"){root.remove();document.removeEventListener("keydown",esc,true);}};
    document.addEventListener("keydown",esc,true);
    let touchedByUser=false;
    modal.addEventListener("change",event=>{
      touchedByUser=true;
      if(event.target?.matches?.('[data-option], .craft-advanced-archive input')){
        storeOptions(current());
      }
    },true);
    modal.addEventListener("input",()=>{touchedByUser=true;},true);
    void loadOptions().then(opts=>{
      if(!root.isConnected || touchedByUser)return;
      for(const [k,v] of Object.entries(selections))v.value=opts[k];
      setSelectedVisual(opts.template,false);
      accentInput.value=opts.customColor;
      setSelectedVisual(opts.template,false);
      arch.checked=opts.includeArchive;
      toc.checked=opts.includeTOC;
      sources.checked=opts.includeSources;
      setSelectionVisible();
    });
    close.focus();
    return root;
  }

  globalThis.CraftExportAdvanced = Object.freeze({
    DEFAULTS, normalizeOptions, storeOptions, loadOptions,
    describeSnapshot, chooseLayout, preflight, themeCss,
    listAvailableAnswers, sourcesFor, archive, createPanel,
    redactSnapshot,enhanceSnapshot,csvForTable,
    importConversationsObject,importConversationFile,importedTitle,selectImported
  });
})();
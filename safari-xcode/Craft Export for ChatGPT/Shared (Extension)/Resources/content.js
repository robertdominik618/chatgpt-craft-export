(() => {
  "use strict";

  const ASSISTANT_SELECTOR = '[data-markdown-text-style="assistant-message"]';
  const ACTION_CLASS = "craft-export-actions";
  const BUTTON_CLASS = "craft-export-button";
  const INJECTED_ATTR = "data-craft-export-injected";
  const INSTANCE_ATTR = "data-craft-export-active-instance";
  const INSTANCE_ID = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const actionHandlers = new WeakMap();
  let hoverTooltip = null;
  let domObserver = null;

  const browserApi = typeof browser !== "undefined" ? browser : chrome;
  const Advanced = globalThis.CraftExportAdvanced || null;
  document.documentElement.setAttribute(INSTANCE_ATTR, INSTANCE_ID);

  function isActiveInstance() {
    return document.documentElement.getAttribute(INSTANCE_ATTR) === INSTANCE_ID;
  }

  function extensionContextAlive() {
    try {
      return Boolean(browserApi?.runtime?.id);
    } catch {
      return false;
    }
  }

  function msg(key, fallback) {
    try {
      return browserApi?.i18n?.getMessage?.(key) || fallback;
    } catch {
      return fallback;
    }
  }

  const labels = {
    word: msg("wordButton", "Convert to WordCraft (.docx)"),
    pdf: msg("pdfButton", "Convert to PdfCraft (.pdf)"),
    wordTooltip: msg("wordTooltip", "Export this response as DOCX for WordCraft."),
    pdfTooltip: msg("pdfTooltip", "Open a clean print view for saving as PDF and opening in PdfCraft.")
  };

  function clearCraftUi() {
    document.querySelectorAll(`.${ACTION_CLASS}, .craft-export-hover-tooltip`).forEach((node) => node.remove());
    document.querySelectorAll(`[${INJECTED_ATTR}]`).forEach((node) => node.removeAttribute(INJECTED_ATTR));
    hoverTooltip = null;
  }

  function retireInvalidatedContext() {
    try {
      domObserver?.disconnect();
    } catch {
      // Best-effort cleanup only.
    }
    domObserver = null;
    clearCraftUi();
  }

  function isInvalidatedContextError(error) {
    return /extension context invalidated|context invalidated/i.test(String(error?.message || error || ""));
  }

  // A freshly reinjected content script replaces UI left by an older invalidated
  // extension context. This makes extension Reload self-healing on open ChatGPT tabs.
  clearCraftUi();

  function sanitizeFilename(input) {
    const cleaned = (input || "chatgpt-response")
      .replace(/[\\/:*?"<>|\u0000-\u001F]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80);
    return cleaned || "chatgpt-response";
  }

  function titleFromMessage(message) {
    const finalMessage = responseNodes(message)[0] || message;
    const finalHeading = finalMessage.querySelector("h1,h2,h3");
    if (finalHeading?.textContent?.trim()) return sanitizeFilename(normalizeText(finalHeading.textContent));
    const turn = message.closest("[data-talvt-turn-state]") || message.closest("article");
    const prompt = turn?.querySelector('[data-user-message-bubble="true"]')
      || turn?.querySelector('[data-content-search-unit-key$=":user"]');
    const promptText = normalizeText(prompt?.textContent || "");
    if (promptText) return sanitizeFilename(promptText);

    const heading = message.querySelector("h1,h2,h3");
    const source = heading?.textContent || message.textContent || "ChatGPT response";
    return sanitizeFilename(source);
  }

  // ChatGPT may split an answer into several assistant-message blocks.
  // Collect the entire final response, rather than a single progress fragment.
  function responseNodes(message) {
    const row = findNativeActionRow(message);
    const scope = row?.closest("[data-talvt-turn-state]") ||
      row?.closest("article") ||
      message.closest("[data-talvt-turn-state]") ||
      message.closest("article");
    if (!scope || !scope.contains(message)) return [message];
    const candidates = Array.from(scope.querySelectorAll(ASSISTANT_SELECTOR))
      .filter(el => !el.closest('[data-user-message-bubble="true"]'))
      .filter(el => !el.closest('[data-content-search-unit-key$=":user"]'));
    const top = candidates.filter(el => !candidates.some(other => other !== el && other.contains(el)));
    if (!top.length) return [message];

    // Earlier elements in the same turn can be interim status commentary.
    // The toolbar must export the LAST final assistant message only.
    const last = top[top.length - 1];
    const finalMessageId = last.closest("[data-message-id]")?.getAttribute("data-message-id");
    if (finalMessageId) {
      const group = top.filter(el =>
        el.closest("[data-message-id]")?.getAttribute("data-message-id") === finalMessageId
      );
      if (group.length) return group;
    }
    const finalSearchKey = last.closest("[data-content-search-unit-key]")?.getAttribute("data-content-search-unit-key");
    if (finalSearchKey) {
      const group = top.filter(el =>
        el.closest("[data-content-search-unit-key]")?.getAttribute("data-content-search-unit-key") === finalSearchKey
      );
      if (group.length) return group;
    }
    // When no stable per-message identifier exists, include only the last
    // response block rather than incorrectly exporting progress updates.
    return [last];
  }

  function cleanClone(message) {
    const result = document.createElement("div");
    result.className = "craft-export-document";
    for (const part of responseNodes(message)) {
      const cloned = part.cloneNode(true);
      cloned.querySelectorAll("button,[role='button'],.craft-export-actions,script").forEach(el => el.remove());
      result.appendChild(cloned);
    }
    return result;
  }

  function copySnapshotStyles(source, clone) {
    const properties = [
      "color","background-color","font-family","font-size","font-weight","font-style",
      "line-height","text-align","text-decoration","border","border-radius",
      "padding","margin","display","gap","grid-template-columns","flex-direction",
      "flex-wrap","align-items","justify-content","width","max-width",
      "height","object-fit","white-space","overflow-wrap"
    ];
    try {
      const css = getComputedStyle(source);
      clone.setAttribute("style",properties.map(key => {
        const val=css.getPropertyValue(key);
        return val ? key + ":" + val + ";" : "";
      }).join(""));
    } catch { /* detached nodes do not have computed style */ }
  }

  async function richSnapshot(message, options = null) {
    const root = document.createElement("div");
    root.className="craft-export-document";
    const media=[]; const warnings=[];
    const inputs = Advanced ? Advanced.sourcesFor(message, options, responseNodes) : responseNodes(message);
    for(const source of inputs) {
      const clone=source.cloneNode(true);
      const originals=[source,...source.querySelectorAll("*")];
      const copies=[clone,...clone.querySelectorAll("*")];
      const tasks=[];
      for(let i=0;i<originals.length;i++){
        const original=originals[i], copy=copies[i];
        if(!(original instanceof Element)||!copy)continue;
        copySnapshotStyles(original,copy);
        const tag=original.tagName.toLowerCase();
        if(!["img","svg","canvas"].includes(tag))continue;
        if(original.closest("button,[role='button'],.craft-export-actions"))continue;
        tasks.push((async()=>{
          let data=null;
          const rect=original.getBoundingClientRect();
          const w=Math.min(1600,Math.max(30,Math.round(rect.width||480)));
          const h=Math.min(1400,Math.max(30,Math.round(rect.height||260)));
          try{
            if(tag==="canvas") data=original.toDataURL("image/png");
            else if(tag==="img") {
              try{
                const c=document.createElement("canvas");
                const scale=Math.min(1,1800/(original.naturalWidth||w));
                c.width=Math.max(1,Math.round((original.naturalWidth||w)*scale));
                c.height=Math.max(1,Math.round((original.naturalHeight||h)*scale));
                c.getContext("2d").drawImage(original,0,0,c.width,c.height);
                data=c.toDataURL("image/png");
              }catch {
                const url=original.currentSrc||original.src;
                if(url){
                  const response=await fetch(url,{credentials:"include"});
                  if(response.ok){
                    const blob=await response.blob();
                    if(blob.type.startsWith("image/")){
                      const objectUrl=URL.createObjectURL(blob);
                      try {
                        const loaded=new Image();
                        await new Promise((resolve,reject)=>{loaded.onload=resolve;loaded.onerror=reject;loaded.src=objectUrl;});
                        const c=document.createElement("canvas");
                        const scale=Math.min(1,1800/loaded.naturalWidth);
                        c.width=Math.round(loaded.naturalWidth*scale);c.height=Math.round(loaded.naturalHeight*scale);
                        c.getContext("2d").drawImage(loaded,0,0,c.width,c.height);
                        data=c.toDataURL("image/png");
                      }finally{URL.revokeObjectURL(objectUrl);}
                    }
                  }
                }
              }
            }else if(tag==="svg"){
              const svg=original.cloneNode(true);
              svg.setAttribute("xmlns","http://www.w3.org/2000/svg");
              svg.setAttribute("width",String(w));svg.setAttribute("height",String(h));
              const svga=[original,...original.querySelectorAll("*")];
              const svgb=[svg,...svg.querySelectorAll("*")];
              for(let j=0;j<svga.length;j++){
                const st=getComputedStyle(svga[j]);
                const embedded=["fill","stroke","stroke-width","opacity","font-family","font-size","font-weight","color"]
                  .map(key=>key+":"+st.getPropertyValue(key)+";").join("");
                svgb[j].setAttribute("style",(svgb[j].getAttribute("style")||"")+";"+embedded);
              }
              const xml=new XMLSerializer().serializeToString(svg);
              const url=URL.createObjectURL(new Blob([xml],{type:"image/svg+xml;charset=utf-8"}));
              try{
                const im=new Image();
                await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=reject;im.src=url;});
                const c=document.createElement("canvas");
                const scale=Math.min(2,2400/w);
                c.width=Math.round(w*scale);c.height=Math.round(h*scale);
                c.getContext("2d").drawImage(im,0,0,c.width,c.height);
                data=c.toDataURL("image/png");
              }finally{URL.revokeObjectURL(url);}
            }
          }catch(error){warnings.push(tag+": "+String(error?.message||error));}
          if(data && /^data:image\/(png|jpeg|jpg);base64,/i.test(data)){
            const id=media.length+1;
            media.push({id,data,width:w,height:h});
            const image=document.createElement("img");
            image.src=data;image.setAttribute("data-craft-image-id",String(id));
            image.alt=original.getAttribute("alt")||"Obrázek, graf nebo diagram";
            image.style.cssText="display:block;max-width:100%;height:auto;width:"+w+"px;";
            copy.replaceWith(image);
          }else if(tag!=="img"){
            const p=document.createElement("p");
            p.textContent="[Graf nebo diagram nelze bezpečně převést]";
            copy.replaceWith(p);warnings.push("Unconverted "+tag);
          }else{
            copy.setAttribute("src",original.currentSrc||original.src||"");
            warnings.push("Image cannot be embedded in DOCX: "+(original.currentSrc||original.src));
          }
        })());
      }
      await Promise.all(tasks);
      clone.querySelectorAll("button,[role='button'],.craft-export-actions,script,style").forEach(el=>el.remove());
      root.appendChild(clone);
    }
    const snapshot={root,media,warnings};
    if (Advanced) {
      Advanced.redactSnapshot(snapshot,options);
      Advanced.enhanceSnapshot(snapshot,options);
    }
    return snapshot;
  }

  function escapeXml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function normalizeText(value) {
    return String(value ?? "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function formatCzechSpacing(input) {
    return String(input ?? "")
      .replace(/(^|[\s([{„])([KkSsVvZzOoUuAaIi]) (?=[\p{L}\d])/gu, "$1$2\u00a0")
      .replace(/\b(\d{1,2})\. (\d{1,2})\. (\d{4})\b/g, "$1.\u00a0$2.\u00a0$3")
      .replace(/(\d) (?=\d{3}(?:\D|$))/g, "$1\u00a0")
      .replace(/(\d) (Kč|EUR|USD|kg|km|cm|mm|m²|kWh|%|°C)(?=\s|$|[,.;:)}\]])/gu, "$1\u00a0$2");
  }

  function textRun(text, options = {}) {
    if (!text) return "";
    // OOXML CT_RPr has a fixed child-element order. Malformed ordering may
    // cause Word/Quick Look to silently drop the intended typography.
    const props = [];
    if (options.code) props.push('<w:rFonts w:ascii="Menlo" w:hAnsi="Menlo"/>');
    if (options.bold) props.push("<w:b/>");
    if (options.italic) props.push("<w:i/>");
    if (options.link) props.push('<w:color w:val="244B70"/>', '<w:u w:val="single"/>');
    if (options.code) props.push('<w:shd w:val="clear" w:color="auto" w:fill="F3F4F6"/>');
    if (options.sizeHalfPoints) props.push('<w:sz w:val="'+Math.max(12,Math.round(options.sizeHalfPoints))+'"/>');
    props.push('<w:lang w:val="cs-CZ" w:eastAsia="cs-CZ"/>');
    return `<w:r>${props.length ? `<w:rPr>${props.join("")}</w:rPr>` : ""}<w:t xml:space="preserve">${escapeXml(options.code ? text : formatCzechSpacing(text))}</w:t></w:r>`;
  }

  function inlineRuns(node, inherited = {}) {
    if (node.nodeType === Node.TEXT_NODE) {
      return textRun(node.nodeValue, inherited);
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";

    const tag = node.tagName.toLowerCase();
    const next = { ...inherited };
    if (tag === "strong" || tag === "b") next.bold = true;
    if (tag === "em" || tag === "i") next.italic = true;
    if (tag === "code") next.code = true;

    if (tag === "img") return drawingRun(node);
    if (tag === "br") {
      return "<w:r><w:br/></w:r>";
    }

    if (tag === "a") {
      const href = node.getAttribute("href") || "";
      let url = null;
      try {
        const candidate = new URL(href, document.baseURI);
        if (["https:", "http:", "mailto:"].includes(candidate.protocol)) url = candidate.href;
      } catch {
        // A malformed link must not discard its visible text or embedded image.
      }
      const linked = { ...next, link: Boolean(url) };
      const content = Array.from(node.childNodes).map(child => inlineRuns(child, linked)).join("")
        || textRun(normalizeText(node.textContent) || url || "Odkaz", linked);
      if (!url) return content;
      const relationshipId = `rIdLink${activeDocLinks.size + 1}`;
      activeDocLinks.set(relationshipId, url);
      return `<w:hyperlink r:id="${relationshipId}" w:history="1">${content}</w:hyperlink>`;
    }

    return Array.from(node.childNodes).map((child) => inlineRuns(child, next)).join("");
  }

  let activeDocMedia = new Map();
  let activeDocLinks = new Map();
  let activeCellImageWidthPx = null;

  function drawingRun(node) {
    const id = Number(node.getAttribute("data-craft-image-id") || 0);
    const media = activeDocMedia.get(id);
    if (!media) return textRun(node.getAttribute("alt") || "[obrázek]");
    const ratio = Math.min(1, Math.min(520,activeCellImageWidthPx || 520) / media.width);
    const cx = Math.round(media.width * ratio * 9525);
    const cy = Math.round(media.height * ratio * 9525);
    const alt = escapeXml(node.getAttribute("alt") || "Obrázek");
    return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">' +
      '<wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + id + '" name="Image ' + id + '" descr="' + alt + '"/>' +
      '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      '<pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="Image ' + id + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
      '<pic:blipFill><a:blip r:embed="rIdImage' + id + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>' +
      '</a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
  }

  function paragraphXml(node, style = null, prefix = "") {
    const runs = prefix ? textRun(prefix, { bold: true }) + inlineRuns(node) : inlineRuns(node);
    const pPr = [];
    if (style) {
      pPr.push(`<w:pStyle w:val="${style}"/>`);
      pPr.push("<w:keepNext/><w:keepLines/>");
    }
    return `<w:p>${pPr.length ? `<w:pPr>${pPr.join("")}</w:pPr>` : ""}${runs || textRun(" ")}</w:p>`;
  }

  function codeParagraphXml(text) {
    const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
    return lines
      .map((line) =>
        `<w:p><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F3F4F6"/><w:spacing w:before="0" w:after="0"/></w:pPr>${textRun(line || " ", { code: true })}</w:p>`
      )
      .join("");
  }

  // A4 portrait: 210 mm width with 25 mm margins gives a 160 mm/9072 twip text area.
  function tableRows(table) {
    return Array.from(table.querySelectorAll("tr")).filter(r => r.closest("table") === table);
  }

  function tableColumnCount(rows) {
    return Math.max(1, ...rows.map(row =>
      Array.from(row.children).filter(el => /^(TD|TH)$/.test(el.tagName))
        .reduce((acc, cell) => acc + Math.max(1, Number(cell.getAttribute("colspan") || 1)), 0)
    ));
  }

  function tableColumnWidths(rows, count, target=9072) {
    const weights=Array(count).fill(1);
    for (const row of rows.slice(0,5)) {
      let col=0;
      for (const cell of Array.from(row.children).filter(el=>/^(TD|TH)$/.test(el.tagName))) {
        const span=Math.max(1,Number(cell.getAttribute("colspan")||1));
        const value=(cell.textContent||"").trim();
        const numeric=/^[\d\s.,\u00a0−+%€$Kč]+$/u.test(value);
        const estimate=numeric?0.9:Math.min(2.6,Math.max(0.85,Math.sqrt(value.length+1)/4.3));
        const rawWidth=parseFloat(cell.style.width);
        const suggested=Number.isFinite(rawWidth)&&rawWidth>10
          ?Math.min(3.2,Math.max(0.75,rawWidth/(115*span)))
          :estimate;
        for(let k=col;k<Math.min(col+span,count);k++) weights[k]=Math.max(weights[k],suggested);
        col+=span;
      }
    }
    const total=weights.reduce((a,b)=>a+b,0);
    const widths=weights.map(w=>Math.max(1,Math.floor(target*w/total)));
    widths[widths.length-1]+=target-widths.reduce((a,b)=>a+b,0);
    return widths;
  }

  let activeTableWidthTwips = 9072;

  function tableXml(table) {
    const rows=tableRows(table);
    if (!rows.length) return paragraphXml(table);
    const n=tableColumnCount(rows);
    const widths=tableColumnWidths(rows,n,activeTableWidthTwips);
    const fontSize=n>=9?14:n>=7?15:n>=5?17:19;
    const margin=n>=7?55:85;
    const edges=(side,width)=>'<w:'+side+' w:w="'+width+'" w:type="dxa"/>';
    const grid=widths.map(width=>'<w:gridCol w:w="'+width+'"/>').join("");
    const border=(side,color,size=4)=>'<w:'+side+' w:val="single" w:sz="'+size+'" w:color="'+color+'"/>';
    const borderXml='<w:tblBorders>'+["top","left","bottom","right"].map(x=>border(x,"CBD5DF")).join("")+border("insideH","DFE4E9",3)+border("insideV","DFE4E9",3)+'</w:tblBorders>';
    // OOXML CT_TblPr child order: width, indent, borders, layout, cell margins.
    const tblPr='<w:tblW w:w="'+activeTableWidthTwips+'" w:type="dxa"/><w:tblInd w:w="0" w:type="dxa"/>'+borderXml+
      '<w:tblLayout w:type="fixed"/><w:tblCellMar>'+edges("top",65)+edges("bottom",65)+edges("left",margin)+edges("right",margin)+'</w:tblCellMar>';
    const body=rows.map((row,rowIndex)=>{
      const isHeaderRow=Boolean(row.closest("thead"))||(rowIndex===0 && rows.length>1);
      let col=0;
      const rendered=Array.from(row.children).filter(el=>/^(TD|TH)$/.test(el.tagName)).map(cell=>{
        const span=Math.max(1,Math.min(n-col,Number(cell.getAttribute("colspan")||1)));
        const width=widths.slice(col,col+span).reduce((a,b)=>a+b,0);
        col+=span;
        const isHeader=isHeaderRow||cell.tagName==="TH";
        const numeric=/^[\s\d.,\u00a0−+%€$Kč]+$/u.test((cell.textContent||"").trim());
        const bg=isHeader?"E8EEF4":rowIndex%2===0?"FFFFFF":"F7F9FB";
        const tcPr='<w:tcW w:w="'+width+'" w:type="dxa"/>'+
          (span>1?'<w:gridSpan w:val="'+span+'"/>':"")+
          '<w:shd w:val="clear" w:color="auto" w:fill="'+bg+'"/><w:vAlign w:val="center"/>';
        const old=activeCellImageWidthPx;
        activeCellImageWidthPx=Math.max(24,(width-2*margin)*96/1440);
        const content=inlineRuns(cell,{bold:isHeader,sizeHalfPoints:fontSize})||textRun(" ",{sizeHalfPoints:fontSize});
        activeCellImageWidthPx=old;
        const pPr='<w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>'+
          '<w:jc w:val="'+(numeric&&!isHeader?"right":"left")+'"/></w:pPr>';
        return '<w:tc><w:tcPr>'+tcPr+'</w:tcPr><w:p>'+pPr+content+'</w:p></w:tc>';
      }).join("");
      const trPr='<w:trPr><w:cantSplit/>'+(isHeaderRow?'<w:tblHeader w:val="true"/>':"")+'</w:trPr>';
      return '<w:tr>'+trPr+rendered+'</w:tr>';
    }).join("");
    return '<w:tbl><w:tblPr>'+tblPr+'</w:tblPr><w:tblGrid>'+grid+'</w:tblGrid>'+body+'</w:tbl>';
  }

  function blockXml(root) {
    const blocks = [];
    const top = Array.from(root.children);

    const emit = (node, listPrefix = "") => {
      if (!(node instanceof Element)) return;
      const tag = node.tagName.toLowerCase();

      if (/^h[1-6]$/.test(tag)) {
        const level = Math.min(Number(tag[1]), 3);
        blocks.push(paragraphXml(node, `Heading${level}`));
        return;
      }
      if (tag === "a" && node.querySelector("img")) {
        // Figure links often wrap generated images; preserve both the drawing and link.
        blocks.push(paragraphXml(node));
        return;
      }
      if (tag === "img") {
        blocks.push('<w:p>' + drawingRun(node) + '</w:p>');
        return;
      }
      if (tag === "p") {
        blocks.push(paragraphXml(node));
        return;
      }
      if (tag === "figcaption") {
        blocks.push('<w:p><w:pPr><w:spacing w:before="0" w:after="140"/></w:pPr>' + inlineRuns(node, {italic:true,sizeHalfPoints:18}) + '</w:p>');
        return;
      }
      if (tag === "pre") {
        blocks.push(codeParagraphXml(node.textContent));
        return;
      }
      if (tag === "blockquote") {
        blocks.push(`<w:p><w:pPr><w:ind w:left="720"/><w:color w:val="4B5563"/></w:pPr>${inlineRuns(node)}</w:p>`);
        return;
      }
      if (tag === "table") {
        blocks.push(tableXml(node));
        return;
      }
      if (tag === "ul" || tag === "ol") {
        Array.from(node.children).filter((el) => el.tagName === "LI").forEach((li, index) => {
          const prefix = tag === "ul" ? "• " : `${index + 1}. `;
          blocks.push(paragraphXml(li, null, prefix));
        });
        return;
      }
      if (tag === "hr") {
        blocks.push('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="D1D5DB"/></w:pBdr></w:pPr></w:p>');
        return;
      }

      const meaningfulChildren = Array.from(node.children).filter((child) =>
        ["H1","H2","H3","H4","H5","H6","P","PRE","BLOCKQUOTE","TABLE","UL","OL","HR","DIV","SECTION","ARTICLE","FIGURE","FIGCAPTION","IMG","A","SPAN","PICTURE","MAIN","HEADER","FOOTER","NAV"].includes(child.tagName)
      );
      if (meaningfulChildren.length) {
        meaningfulChildren.forEach((child) => emit(child, listPrefix));
      } else {
        const text = normalizeText(node.textContent);
        if (text) blocks.push(paragraphXml(node));
      }
    };

    top.forEach((node) => emit(node));
    if (!blocks.length && normalizeText(root.textContent)) {
      blocks.push(paragraphXml(root));
    }
    return blocks.join("");
  }

  function utf8Bytes(text) {
    return new TextEncoder().encode(text);
  }

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) {
        crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function u16(value) {
    return new Uint8Array([value & 0xff, (value >>> 8) & 0xff]);
  }

  function u32(value) {
    return new Uint8Array([
      value & 0xff,
      (value >>> 8) & 0xff,
      (value >>> 16) & 0xff,
      (value >>> 24) & 0xff
    ]);
  }

  function concatBytes(parts) {
    const total = parts.reduce((sum, part) => sum + part.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const part of parts) {
      out.set(part, offset);
      offset += part.length;
    }
    return out;
  }

  function dosDateTime(date = new Date()) {
    const year = Math.max(1980, date.getFullYear());
    const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
    const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    return { dosTime, dosDate };
  }

  function zipStore(entries) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    const { dosTime, dosDate } = dosDateTime();

    for (const entry of entries) {
      const name = utf8Bytes(entry.name);
      const data = entry.data instanceof Uint8Array ? entry.data : utf8Bytes(entry.data);
      const crc = crc32(data);

      const local = concatBytes([
        u32(0x04034b50),
        u16(20),
        u16(0x0800),
        u16(0),
        u16(dosTime),
        u16(dosDate),
        u32(crc),
        u32(data.length),
        u32(data.length),
        u16(name.length),
        u16(0),
        name,
        data
      ]);
      localParts.push(local);

      const central = concatBytes([
        u32(0x02014b50),
        u16(20),
        u16(20),
        u16(0x0800),
        u16(0),
        u16(dosTime),
        u16(dosDate),
        u32(crc),
        u32(data.length),
        u32(data.length),
        u16(name.length),
        u16(0),
        u16(0),
        u16(0),
        u16(0),
        u32(0),
        u32(offset),
        name
      ]);
      centralParts.push(central);
      offset += local.length;
    }

    const central = concatBytes(centralParts);
    const end = concatBytes([
      u32(0x06054b50),
      u16(0),
      u16(0),
      u16(entries.length),
      u16(entries.length),
      u32(central.length),
      u32(offset),
      u16(0)
    ]);

    return concatBytes([...localParts, central, end]);
  }

  async function buildDocxBlob(message, options = {}, sharedSnapshot = null) {
    const {root: clean, media, warnings} = sharedSnapshot || await richSnapshot(message,options);
    const title = options.scope === "imported" && Advanced ? Advanced.importedTitle() : titleFromMessage(message);
    const model = Advanced?.describeSnapshot({root:clean,media,warnings},title,options);
    const layout = model ? Advanced.chooseLayout(model,options) : null;
    activeTableWidthTwips = layout?.pageWidthTwips || 9072;
    activeDocMedia = new Map(media.map(item => [item.id,item]));
    activeDocLinks = new Map();
    const body = blockXml(clean);
    activeTableWidthTwips = 9072;
    const hyperlinks = Array.from(activeDocLinks.entries());
    activeDocMedia = new Map();
    activeDocLinks = new Map();
    const created = new Date().toISOString();

    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:body>
    ${body}
    <w:sectPr>
      <w:footerReference w:type="default" r:id="rIdFooter"/>
      <w:pgSz w:w="${layout?.pageWidth || 11906}" w:h="${layout?.pageHeight || 16838}"${layout?.orientation === "landscape" ? ' w:orient="landscape"' : ''}/>
      <w:pgMar w:top="1417" w:right="1417" w:bottom="1276" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

    const templateColor = (options.template||"").startsWith("art-") && /^#[0-9a-f]{6}$/i.test(options.customColor||"") ?
      options.customColor.slice(1).toUpperCase() : options.template === "analysis" ? "245779" :
      options.template === "presentation" ? "276B67" :
      options.template === "contract" ? "263445" : "203854";
    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:pPr><w:widowControl/><w:spacing w:after="135" w:line="280" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr>
    <w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:color w:val="26323D"/><w:sz w:val="21"/><w:lang w:val="cs-CZ"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/><w:basedOn w:val="Normal"/>
    <w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="280" w:after="125"/><w:jc w:val="left"/></w:pPr>
    <w:rPr><w:b/><w:color w:val="${templateColor}"/><w:sz w:val="32"/><w:lang w:val="cs-CZ"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/><w:basedOn w:val="Normal"/>
    <w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="230" w:after="110"/><w:jc w:val="left"/></w:pPr>
    <w:rPr><w:b/><w:color w:val="${templateColor}"/><w:sz w:val="27"/><w:lang w:val="cs-CZ"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading3">
    <w:name w:val="heading 3"/><w:basedOn w:val="Normal"/>
    <w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="180" w:after="95"/><w:jc w:val="left"/></w:pPr>
    <w:rPr><w:b/><w:color w:val="${templateColor}"/><w:sz w:val="23"/><w:lang w:val="cs-CZ"/></w:rPr>
  </w:style>
</w:styles>`;
    const entries = [
      {
        name: "[Content_Types].xml",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`
      },
      {
        name: "_rels/.rels",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`
      },
      {
        name: "word/document.xml",
        data: documentXml
      },
      {
        name: "word/styles.xml",
        data: stylesXml
      },
      {
        name: "word/settings.xml",
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
          '<w:themeFontLang w:val="cs-CZ"/></w:settings>'
      },
      {
        name: "word/footer1.xml",
        data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
          '<w:p><w:pPr><w:jc w:val="center"/></w:pPr>' +
          '<w:r><w:rPr><w:color w:val="708090"/><w:sz w:val="17"/></w:rPr><w:t>Strana </w:t></w:r>' +
          '<w:fldSimple w:instr="PAGE"/></w:p></w:ftr>'
      },
      {
        name: "word/_rels/document.xml.rels",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
  <Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
  ${media.map(item => '<Relationship Id="rIdImage' + item.id + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image' + item.id + '.' + (item.data.startsWith("data:image/jpeg") ? "jpeg" : "png") + '"/>').join("")}
  ${hyperlinks.map(([id, url]) => '<Relationship Id="' + escapeXml(id) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="' + escapeXml(url) + '" TargetMode="External"/>').join("")}
</Relationships>`
      },
      {
        name: "docProps/core.xml",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${escapeXml(title)}</dc:title>
  <dc:creator>Craft Export for ChatGPT</dc:creator>
  <cp:lastModifiedBy>Craft Export for ChatGPT</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${created}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${created}</dcterms:modified>
</cp:coreProperties>`
      },
      {
        name: "docProps/app.xml",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>Craft Export for ChatGPT</Application>
</Properties>`
      }
    ];

    for (const item of media) {
      const base64 = item.data.slice(item.data.indexOf(",")+1);
      const binary = atob(base64);
      const data = Uint8Array.from(binary, c=>c.charCodeAt(0));
      entries.push({
        name: "word/media/image" + item.id + (item.data.startsWith("data:image/jpeg") ? ".jpeg" : ".png"),
        data
      });
    }
    const bytes = zipStore(entries);
    return {
      blob: new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }),
      title, warnings, model, layout
    };
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function blobToBase64(blob) {
    return blob.arrayBuffer().then((buffer) => {
      const bytes = new Uint8Array(buffer);
      let binary = "";
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      return btoa(binary);
    });
  }

  function sendWordToNativeBridge(title, blob, options = {}, sourceText = "") {
    if (!extensionContextAlive()) return Promise.reject(new Error("Extension context invalidated; reload ChatGPT."));
    return blobToBase64(blob).then((base64) => {
      const payload = {type:"craft-export-word",title,base64,
        options,destination:options.destination||"downloads",sourceText};
      if (typeof browser !== "undefined" && browser.runtime?.sendMessage) {
        return browser.runtime.sendMessage(payload);
      }
      return new Promise((resolve, reject) => {
        chrome.runtime.sendMessage(payload, (response) => {
          const error = chrome.runtime.lastError;
          if (error) {
            reject(new Error(error.message));
            return;
          }
          resolve(response);
        });
      });
    });
  }

  async function openWordCraftOrDownload(message) {
    const { blob, title, warnings } = await buildDocxBlob(message);
    if(warnings.length){
      console.warn("[Craft Export] DOCX image warnings",warnings);
      alert("Upozornění: některé obrázky nebo grafy nelze převést úplně. Dokument může obsahovat náhradní popisky. Podrobnosti jsou v konzoli.");
    }
    sendWordToNativeBridge(title, blob)
      .then((response) => {
        if (response?.ok && response?.openedInWordCraft) return;
        console.warn("[Craft Export] WordCraft bridge unavailable", response);
        downloadBlob(blob, `${title}.docx`);
      })
      .catch((error) => {
        if (isInvalidatedContextError(error)) {
          retireInvalidatedContext();
          return;
        }
        console.warn("[Craft Export] WordCraft bridge failed; downloading DOCX", error);
        downloadBlob(blob, `${title}.docx`);
      });
  }
  function printFallback(title, html) {
    const iframe = document.createElement("iframe");
    iframe.className = "craft-export-print-frame";
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "1px";
    iframe.style.height = "1px";
    iframe.style.border = "0";
    iframe.style.opacity = "0";
    iframe.style.pointerEvents = "none";

    iframe.addEventListener("load", () => {
      try {
        const win = iframe.contentWindow;
        if (!win) throw new Error("Print frame unavailable");
        win.document.title = title;
        setTimeout(() => {
          win.focus();
          win.print();
          setTimeout(() => iframe.remove(), 1500);
        }, 150);
      } catch (error) {
        iframe.remove();
        console.error("[Craft Export] PDF fallback print failed", error);
        alert("PDF export failed. Please try again.");
      }
    }, { once: true });

    document.body.appendChild(iframe);
    iframe.srcdoc = html;
  }

  function sendPdfToNativeBridge(title, html, options = {}, sourceText = "") {
    if (!extensionContextAlive()) return Promise.reject(new Error("Extension context invalidated; reload ChatGPT."));
    const payload = {type:"craft-export-pdf",title,html,
      options,destination:options.destination||"downloads",sourceText};

    if (typeof browser !== "undefined" && browser.runtime?.sendMessage) {
      return browser.runtime.sendMessage(payload);
    }

    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(payload, (response) => {
        const error = chrome.runtime.lastError;
        if (error) {
          reject(new Error(error.message));
          return;
        }
        resolve(response);
      });
    });
  }

  function nativeService(type, args = {}) {
    if(!extensionContextAlive()) return Promise.reject(new Error("Rozšíření bylo znovu načteno. Obnovte kartu ChatGPT."));
    const payload={type,...args};
    if(typeof browser !== "undefined" && browser.runtime?.sendMessage){
      return browser.runtime.sendMessage(payload);
    }
    return new Promise((resolve,reject)=>{
      chrome.runtime.sendMessage(payload,result=>{
        const error=chrome.runtime.lastError;
        if(error)reject(new Error(error.message));
        else resolve(result);
      });
    });
  }

  function normalizePrintLayout(root) {
    // The source is a wide on-screen React layout. Its inline computed widths
    // are not suitable for a 160 mm A4 print column.
    const blocks="article,main,section,div,p,h1,h2,h3,h4,h5,h6,blockquote,table,thead,tbody,tfoot,tr,th,td,ul,ol,li,figure";
    for (const el of root.querySelectorAll(blocks)) {
      el.style.removeProperty("width");
      el.style.removeProperty("min-width");
      el.style.removeProperty("max-width");
      el.style.removeProperty("height");
      el.style.removeProperty("min-height");
      el.style.removeProperty("max-height");
      if (el.matches("table,thead,tbody,tfoot,tr,th,td")) {
        el.style.removeProperty("white-space");
        el.removeAttribute("width");
      }
    }
    for (const child of root.querySelectorAll("table th *, table td *")) {
      child.style.removeProperty("white-space");
      child.style.removeProperty("min-width");
      child.style.removeProperty("max-width");
    }
    for (const child of root.children) {
      child.style.setProperty("width","100%");
      child.style.setProperty("min-width","0");
      child.style.setProperty("max-width","100%");
    }
  }

  async function openPdfPrintView(message, options = {}, sharedSnapshot = null, previewOnly = false) {
    const snapshot = sharedSnapshot || await richSnapshot(message,options);
    const {warnings} = snapshot;
    const clean = snapshot.root.cloneNode(true);
    clean.querySelectorAll("script,iframe,object,embed,form").forEach(el=>el.remove());
    for(const element of clean.querySelectorAll("*")){
      for(const attr of Array.from(element.attributes)){
        if(attr.name.toLowerCase().startsWith("on"))element.removeAttribute(attr.name);
      }
    }
    clean.querySelectorAll("img").forEach(img=>{
      if(!/^data:image\/(png|jpeg);base64,/i.test(img.getAttribute("src")||"")){
        img.replaceWith(document.createTextNode("[Obrázek nebylo možné bezpečně vložit]"));
      }
    });
    clean.querySelectorAll("a[href]").forEach(link=>{
      const href=link.getAttribute("href")||"";
      if(!/^(https?:|mailto:|#)/i.test(href))link.removeAttribute("href");
    });
    normalizePrintLayout(clean);
    const title = options.scope === "imported" && Advanced ? Advanced.importedTitle() : titleFromMessage(message);
    const model = Advanced?.describeSnapshot(snapshot,title,options);
    const layout = model ? Advanced.chooseLayout(model,options) : null;
    if(warnings.length && !previewOnly){
      console.warn("[Craft Export] PDF image warnings",warnings);
      alert("Upozornění: některé obrázky nebo grafy nelze převést úplně. Podrobnosti jsou v konzoli.");
    }
    clean.querySelectorAll("img").forEach((img) => {
      img.removeAttribute("srcset");
      img.removeAttribute("loading");
    });
    for (const table of clean.querySelectorAll("table")) {
      const rows = tableRows(table);
      const n = tableColumnCount(rows);
      if (n >= 7) table.classList.add("craft-wide-table");
      if (n >= 10) table.classList.add("craft-extra-wide-table");
      // Use the same proportional columns as the document's 160 mm grid.
      const widths = tableColumnWidths(rows,n);
      table.querySelector(":scope > colgroup")?.remove();
      const columns = document.createElement("colgroup");
      for (const width of widths) {
        const col = document.createElement("col");
        col.style.setProperty("width",(width/9072*100).toFixed(4)+"%");
        columns.appendChild(col);
      }
      table.insertBefore(columns,table.firstChild);
      for (const cell of table.querySelectorAll("td")) {
        if (/^[\s\d.,\u00a0−+%€$Kč]+$/u.test((cell.textContent||"").trim())) {
          cell.classList.add("craft-number-cell");
        }
      }
    }


    const style = `
      :root { color-scheme: light; }
      @page {
        size: A4 portrait;
        margin: 25mm 25mm 22.5mm 25mm;
        @bottom-center {
          content: "Strana " counter(page);
          font: 8pt Arial, sans-serif;
          color: #64748b;
        }
      }
      html { font-family: Inter, Arial, "Helvetica Neue", sans-serif; }
      *,*::before,*::after { box-sizing: border-box; }
      body {
        margin: 0;
        background: #fff;
        color: #26323d;
        font: 10.5pt/1.42 Inter, Arial, sans-serif;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      main { width: 100%; max-width: 100%; margin: 0; padding: 0; }
      .craft-export-document { width: 100% !important; min-width: 0 !important; max-width: 100% !important; }
      .craft-export-document > * { width: 100% !important; min-width: 0 !important; max-width: 100% !important; }
      .craft-export-document :is(article,main,section,div,p,blockquote,table,figure) {
        max-width: 100% !important; min-width: 0 !important;
      }
      h1,h2,h3,h4 { color: #203854 !important; font-family: Inter, Arial, sans-serif !important;
        font-weight: 700 !important; text-align: left !important; break-after: avoid-page; page-break-after: avoid; }
      h1 { font-size: 16pt !important; line-height: 1.2 !important; margin: 0 0 9pt !important; }
      h2 { font-size: 13.5pt !important; line-height: 1.25 !important; margin: 15pt 0 6pt !important; }
      h3 { font-size: 11.5pt !important; line-height: 1.25 !important; margin: 12pt 0 4pt !important; }
      h4 { font-size: 10.5pt !important; margin: 9pt 0 4pt !important; }
      p { text-align: justify; margin: 0 0 7pt; widows: 2; orphans: 2; hyphens: auto; }
      ol,ul { margin: 3pt 0 9pt; padding-left: 6mm; }
      li { margin-bottom: 3pt; }
      b,strong { font-weight: 700; }
      blockquote { margin: 7pt 0; padding: 4pt 10pt; border-left: 2.5pt solid #9cadbd;
        background: #f7f9fb; color: #394b5a; break-inside: avoid-page; }
      pre { padding: 9pt; white-space: pre-wrap !important; overflow-wrap: anywhere !important;
        background: #f3f5f7; border-radius: 2mm; font-size: 8.5pt; }
      code { font-family: Menlo, Consolas, monospace; overflow-wrap: anywhere; }
      .craft-export-document :is(article,main,section,div,p,table,thead,tbody,tfoot,tr,th,td,figure) {
        height: auto !important; min-height: 0 !important; max-height: none !important;
      }
      table, .craft-export-document table {
        display: table !important;
        width: 100% !important;
        max-width: 100% !important;
        min-width: 0 !important;
        table-layout: fixed !important;
        border-collapse: collapse !important;
        margin: 6pt 0 11pt !important;
        font-size: 9pt !important;
        line-height: 1.25 !important;
      }
      table thead { display: table-header-group !important; }
      table tbody { display: table-row-group !important; }
      table tr { display: table-row !important; break-inside: avoid; page-break-inside: avoid; }
      table th, table td, .craft-export-document table th, .craft-export-document table td {
        display: table-cell !important;
        max-width: none !important;
        min-width: 0 !important;
        width: auto !important;
        box-sizing: border-box !important;
        border: .5pt solid #d3dae2 !important;
        padding: 4pt 5pt !important;
        vertical-align: middle !important;
        text-align: left;
        white-space: normal !important;
        overflow-wrap: anywhere !important;
        word-wrap: break-word !important;
        word-break: normal !important;
        hyphens: auto !important;
      }
      .craft-export-document table th *, .craft-export-document table td * {
        white-space: normal !important; overflow-wrap: anywhere !important;
        word-break: normal !important; min-width: 0 !important; max-width: 100% !important;
      }
      table th { background: #e8eef4 !important; font-weight: 700 !important; color: #203854 !important; }
      table td.craft-number-cell { text-align: right !important; }
      table tbody tr:nth-child(even) td { background: #f7f9fb !important; }
      table.craft-wide-table { font-size: 7.8pt !important; }
      table.craft-wide-table td, table.craft-wide-table th { padding: 3pt !important; }
      table.craft-extra-wide-table { font-size: 7pt !important; }
      table.craft-extra-wide-table td, table.craft-extra-wide-table th { padding: 2pt !important; }
      img, svg, canvas { display: block; max-width: 100% !important; height: auto !important; object-fit: contain; }
      figure, svg, img { break-inside: avoid-page; page-break-inside: avoid; }
      a { color: #244b70; text-decoration: underline; overflow-wrap: anywhere; }
      .craft-print-meta { text-align: left; font-size: 8pt; color: #708090;
        padding-bottom: 6pt; margin-bottom: 13pt; border-bottom: .5pt solid #ced8e2; }
      @media print {
        .craft-export-document, .craft-export-document > * { max-width: 100% !important; }
        .craft-export-document table { max-width: 100% !important; }
      }
`;

    const enhancedCss = style + "\n" + (Advanced?.themeCss(model,options,layout) || "");
    const html = `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; img-src data:; style-src &apos;unsafe-inline&apos;; font-src &apos;none&apos;;"><title>${escapeXml(title)}</title><style>${enhancedCss}</style></head><body><main>${clean.innerHTML}</main></body></html>`;

    if (previewOnly) return {title, html, warnings, model, layout};

    sendPdfToNativeBridge(title, html)
      .then((response) => {
        if (response?.ok && response?.openedInPdfCraft) return;
        console.warn("[Craft Export] PdfCraft bridge unavailable", response);
        printFallback(title, html);
      })
      .catch((error) => {
        if (isInvalidatedContextError(error)) {
          retireInvalidatedContext();
          return;
        }
        console.warn("[Craft Export] PdfCraft bridge failed; using browser print", error);
        printFallback(title, html);
      });
  }

  async function prepareAdvancedExport(message, options) {
    if(!Advanced) throw new Error("Pokročilý exportní modul není načten.");
    const settings = Advanced.normalizeOptions(options);
    const snapshot = await richSnapshot(message, settings);
    const title = settings.scope === "imported" && Advanced ? Advanced.importedTitle() : titleFromMessage(message);
    const model = Advanced.describeSnapshot(snapshot,title,settings);
    const layout = Advanced.chooseLayout(model,settings);
    const check = Advanced.preflight(model,layout);
    const pdf = await openPdfPrintView(message,settings,snapshot,true);
    return {snapshot,model,layout,check,html:pdf.html,title,message};
  }

  async function executeAdvancedExport(data, options) {
    const settings=Advanced.normalizeOptions(options);
    if(!data.check?.pass)throw new Error("Předtisková kontrola zamítla neúplný dokument.");
    const results=[];
    const shouldSaveNative=settings.destination==="icloud";
    const sourceText=data.model.text;
    if(settings.format==="word" || settings.format==="both"){
      const docx=await buildDocxBlob(data.message,settings,data.snapshot);
      const response=await sendWordToNativeBridge(data.title,docx.blob,settings,sourceText)
        .catch(error=>({ok:false,error:String(error)}));
      if(response?.ok && response?.openedInWordCraft){
        const validation=response.validation||{};
        results.push("DOCX: WordCraft" +
          (validation.wordcraft==="Pass" ? " (kontrola OK)" : " (kontrola: "+(validation.wordcraft||"neověřena")+")"));
        if(typeof validation.textRecall==="number" && validation.textRecall<.90){
          results.push("Upozornění: DOCX obsahuje pouze "+Math.round(validation.textRecall*100)+" % očekávaných výrazů.");
        }
      } else {
        if(shouldSaveNative)throw new Error("iCloud export DOCX selhal: "+String(response?.error||"můstek není dostupný"));
        downloadBlob(docx.blob,data.title+".docx");
        results.push("DOCX: stažen prohlížečem – bez nativní validace");
      }
    }
    if(settings.format==="pdf" || settings.format==="both"){
      const response=await sendPdfToNativeBridge(data.title,data.html,settings,sourceText)
        .catch(error=>({ok:false,error:String(error)}));
      if(response?.ok && response?.openedInPdfCraft){
        const validation=response.validation||{};
        results.push("PDF: PdfCraft"+(validation.pages?" ("+validation.pages+" stran)":""));
        if(typeof validation.textRecall==="number" && validation.textRecall<.90){
          results.push("Upozornění: PDF obsahuje pouze "+Math.round(validation.textRecall*100)+" % očekávaných výrazů.");
        }
      } else {
        if(shouldSaveNative)throw new Error("iCloud export PDF selhal: "+String(response?.error||"můstek není dostupný"));
        printFallback(data.title,data.html);
        results.push("PDF: tiskový dialog, bez nativní validace");
      }
    }
    if(settings.includeArchive){
      const archived=await Advanced.archive(data.snapshot,data.model,settings);
      const archiveBlob=new Blob([zipStore(archived.files)],{type:"application/zip"});
      const b64=await blobToBase64(archiveBlob);
      const response=await nativeService("craft-save-archive",{
        title:data.title,base64:b64,sourceText,options:settings,destination:settings.destination
      }).catch(error=>({ok:false,error:String(error)}));
      if(response?.ok && response.path){
        results.push("Kontrolní archiv uložen v "+(settings.destination==="icloud"?"iCloud Drive":"Stažených"));
      } else {
        if(shouldSaveNative)throw new Error("iCloud archiv selhal: "+String(response?.error||"můstek není dostupný"));
        downloadBlob(archiveBlob,data.title+"-ART-archiv.zip");
        results.push("Kontrolní archiv ZIP stažen prohlížečem");
      }
    }
    return results;
  }

  async function runQuickExport(message, kind) {
    const defaults = Advanced?.normalizeOptions(await Advanced.loadOptions()) || {};
    return runAdvancedExport(message, {
      ...defaults, format: kind, scope: "final",
      selectedIds: [], includeArchive: false
    });
  }

  async function runAdvancedExport(message, options = {}) {
    const settings=Advanced?.normalizeOptions(options) || options;
    const data=await prepareAdvancedExport(message,settings);
    if(!data.check.pass) {
      const issues=data.check.issues.filter(item=>item.level==="error");
      throw new Error(issues.map(item=>item.message).join("; "));
    }
    if(data.check.warnings) {
      console.warn("[Craft Export] Preflight warnings",data.check.issues.filter(item=>item.level==="warning"));
      alert("Upozornění: některé grafy nebo obrázky nemusí být převedeny úplně. Podrobnosti jsou v konzoli.");
    }
    return await executeAdvancedExport(data,settings);
  }

  function showAdvancedPanel(message, initialView = "templates") {
    if(!Advanced) throw new Error("Pokročilý export není dostupný.");
    return Advanced.createPanel({
      prepare: options=>prepareAdvancedExport(message,options),
      export: executeAdvancedExport,
      previewPdf: async data => {
        const response=await nativeService("craft-preview-pdf",{
          title:data.title,html:data.html,sourceText:data.model.text,options:data.model.options
        });
        if(!response?.ok)throw new Error(response?.error||"PDFKit náhled není dostupný");
        return response;
      },
      capabilities: async () => {
        const response=await nativeService("craft-capabilities");
        if(!response?.ok)throw new Error(response?.error||"Nativní můstek není dostupný");
        return response;
      },
      history: async query => {
        const response=await nativeService("craft-history-list",query||{limit:50});
        if(!response?.ok)throw new Error(response?.error||"Není dostupná historie exportů");
        return response.entries||[];
      },
      compare: async (older,newer) => {
        const response=await nativeService("craft-history-compare",{older,newer});
        if(!response?.ok)throw new Error(response?.error||"Nelze porovnat verze");
        return response;
      }
    }, initialView);
  }

  function icon(kind) {
    const src = kind === "word"
      ? browserApi.runtime.getURL("assets/apps/wordcraft-32.png")
      : browserApi.runtime.getURL("assets/apps/pdfcraft-32.png");
    const alt = kind === "word" ? "WordCraft" : "PdfCraft";
    return `<img class="craft-export-app-icon" src="${src}" alt="${alt}" width="20" height="20">`;
  }

  // Compact derivative of ART-Seed-of-Life.svg, preserving the original
  // seven-circle coordinates and ART-Manual-barev.pdf palette 300/700.
  // Local inline SVG avoids additional web-accessible extension permissions.
  const ART_SEED_OF_LIFE_ICON = "<svg class=\"craft-export-toolbar-svg craft-export-toolbar-svg--seed\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\"><circle data-art=\"Docs\" cx=\"12.0000\" cy=\"6.1600\" r=\"5.8400\" fill=\"#F2A5B5\" fill-opacity=\"0.22\"/><circle data-art=\"Taxes\" cx=\"17.0576\" cy=\"9.0800\" r=\"5.8400\" fill=\"#F3CBAB\" fill-opacity=\"0.22\"/><circle data-art=\"Units\" cx=\"17.0576\" cy=\"14.9200\" r=\"5.8400\" fill=\"#F6EEA2\" fill-opacity=\"0.22\"/><circle data-art=\"Sports\" cx=\"12.0000\" cy=\"17.8400\" r=\"5.8400\" fill=\"#B3EFAE\" fill-opacity=\"0.22\"/><circle data-art=\"Books\" cx=\"6.9424\" cy=\"14.9200\" r=\"5.8400\" fill=\"#A7D5F4\" fill-opacity=\"0.22\"/><circle data-art=\"Pics\" cx=\"6.9424\" cy=\"9.0800\" r=\"5.8400\" fill=\"#BCB6F0\" fill-opacity=\"0.22\"/><circle data-art=\"Kids\" cx=\"12.0000\" cy=\"12.0000\" r=\"5.8400\" fill=\"#D5B0EB\" fill-opacity=\"0.22\"/><circle cx=\"12.0000\" cy=\"6.1600\" r=\"5.8400\" fill=\"none\" stroke=\"#523438\" stroke-opacity=\"0.50\" stroke-width=\"1.85\"/><circle cx=\"12.0000\" cy=\"6.1600\" r=\"5.8400\" fill=\"none\" stroke=\"#F2A5B5\" stroke-width=\"1.18\"/><circle cx=\"17.0576\" cy=\"9.0800\" r=\"5.8400\" fill=\"none\" stroke=\"#59463A\" stroke-opacity=\"0.50\" stroke-width=\"1.85\"/><circle cx=\"17.0576\" cy=\"9.0800\" r=\"5.8400\" fill=\"none\" stroke=\"#F3CBAB\" stroke-width=\"1.18\"/><circle cx=\"17.0576\" cy=\"14.9200\" r=\"5.8400\" fill=\"none\" stroke=\"#5E593F\" stroke-opacity=\"0.50\" stroke-width=\"1.85\"/><circle cx=\"17.0576\" cy=\"14.9200\" r=\"5.8400\" fill=\"none\" stroke=\"#F6EEA2\" stroke-width=\"1.18\"/><circle cx=\"12.0000\" cy=\"17.8400\" r=\"5.8400\" fill=\"none\" stroke=\"#3C5944\" stroke-opacity=\"0.50\" stroke-width=\"1.85\"/><circle cx=\"12.0000\" cy=\"17.8400\" r=\"5.8400\" fill=\"none\" stroke=\"#B3EFAE\" stroke-width=\"1.18\"/><circle cx=\"6.9424\" cy=\"14.9200\" r=\"5.8400\" fill=\"none\" stroke=\"#3C5062\" stroke-opacity=\"0.50\" stroke-width=\"1.85\"/><circle cx=\"6.9424\" cy=\"14.9200\" r=\"5.8400\" fill=\"none\" stroke=\"#A7D5F4\" stroke-width=\"1.18\"/><circle cx=\"6.9424\" cy=\"9.0800\" r=\"5.8400\" fill=\"none\" stroke=\"#3F4057\" stroke-opacity=\"0.50\" stroke-width=\"1.85\"/><circle cx=\"6.9424\" cy=\"9.0800\" r=\"5.8400\" fill=\"none\" stroke=\"#BCB6F0\" stroke-width=\"1.18\"/><circle cx=\"12.0000\" cy=\"12.0000\" r=\"5.8400\" fill=\"none\" stroke=\"#7A6F9C\" stroke-opacity=\"0.50\" stroke-width=\"1.85\"/><circle cx=\"12.0000\" cy=\"12.0000\" r=\"5.8400\" fill=\"none\" stroke=\"#D5B0EB\" stroke-width=\"1.18\"/></svg>";
  const ART_SETTINGS_OUTLINE_ICON = "<svg class=\"craft-export-toolbar-svg craft-export-toolbar-svg--outline\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.65\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path d=\"M 8.805 4.286 L 10.122 3.864 L 9.739 2.208 L 14.261 2.208 L 13.878 3.864 L 15.195 4.286 L 16.425 4.919 L 17.326 3.477 L 20.523 6.674 L 19.081 7.575 L 19.714 8.805 L 20.136 10.122 L 21.792 9.739 L 21.792 14.261 L 20.136 13.878 L 19.714 15.195 L 19.081 16.425 L 20.523 17.326 L 17.326 20.523 L 16.425 19.081 L 15.195 19.714 L 13.878 20.136 L 14.261 21.792 L 9.739 21.792 L 10.122 20.136 L 8.805 19.714 L 7.575 19.081 L 6.674 20.523 L 3.477 17.326 L 4.919 16.425 L 4.286 15.195 L 3.864 13.878 L 2.208 14.261 L 2.208 9.739 L 3.864 10.122 L 4.286 8.805 L 4.919 7.575 L 3.477 6.674 L 6.674 3.477 L 7.575 4.919 Z\"/><circle cx=\"12\" cy=\"12\" r=\"3.1\"/></svg>";

  function makeButton(kind, label, tooltip, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = BUTTON_CLASS;
    button.setAttribute("aria-label", label);
    button.setAttribute("data-craft-kind", kind);
    button.removeAttribute("title");
    button.setAttribute("data-craft-tooltip", tooltip);
    if (kind === "templates") {
      button.classList.add("craft-export-button--templates");
      button.innerHTML = ART_SEED_OF_LIFE_ICON + '<span class="craft-export-label">ART Šablony</span>';
    } else if (kind === "settings") {
      button.classList.add("craft-export-button--settings");
      button.innerHTML = ART_SETTINGS_OUTLINE_ICON;
    } else {
      button.innerHTML = icon(kind) + '<span class="craft-export-label">' + escapeXml(label) + '</span>';
    }
    actionHandlers.set(button, onClick);
    return button;
  }

  function runCraftAction(button, event) {
    const handler = actionHandlers.get(button);
    if (!handler) return;

    const now = Date.now();
    const lastRun = Number(button.dataset.craftLastRun || 0);
    if (now - lastRun < 1200) return;
    button.dataset.craftLastRun = String(now);

    event?.preventDefault();
    event?.stopImmediatePropagation();
    button.classList.add("craft-export-button--active");
    setTimeout(() => button.classList.remove("craft-export-button--active"), 350);

    try {
      handler();
    } catch (error) {
      console.error("[Craft Export] action failed", error);
    }
  }

  function craftButtonFromEvent(event) {
    const node = event.target instanceof Element ? event.target.closest(`.${BUTTON_CLASS}`) : null;
    return node instanceof HTMLButtonElement ? node : null;
  }

  // Run on pointerdown, before ChatGPT/React can replace the toolbar node between
  // pointerdown and click. A click fallback keeps keyboard activation accessible.
  window.addEventListener("pointerdown", (event) => {
    if (!isActiveInstance()) return;
    const button = craftButtonFromEvent(event);
    if (!button) return;
    runCraftAction(button, event);
  }, true);

  window.addEventListener("click", (event) => {
    if (!isActiveInstance()) return;
    const button = craftButtonFromEvent(event);
    if (!button) return;
    runCraftAction(button, event);
  }, true);

  window.addEventListener("keydown", (event) => {
    if (!isActiveInstance()) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    const button = craftButtonFromEvent(event);
    if (!button) return;
    runCraftAction(button, event);
  }, true);

  function ensureHoverTooltip() {
    if (hoverTooltip?.isConnected) return hoverTooltip;
    hoverTooltip = document.createElement("div");
    hoverTooltip.className = "craft-export-hover-tooltip";
    hoverTooltip.setAttribute("role", "tooltip");
    document.body.appendChild(hoverTooltip);
    return hoverTooltip;
  }

  function showCraftHover(button) {
    const tooltip = ensureHoverTooltip();
    const text = button.getAttribute("data-craft-tooltip") || button.getAttribute("aria-label") || "";
    tooltip.textContent = text;
    button.classList.add("craft-export-button--hover");

    const rect = button.getBoundingClientRect();
    tooltip.style.left = `${rect.left + rect.width / 2}px`;
    tooltip.style.top = `${rect.bottom + 10}px`;
    tooltip.style.width = "max-content";
    tooltip.style.minWidth = "150px";
    tooltip.style.maxWidth = "250px";
    tooltip.classList.add("craft-export-hover-tooltip--visible");

    requestAnimationFrame(() => {
      const tr = tooltip.getBoundingClientRect();
      const pad = 10;
      let x = rect.left + rect.width / 2;
      if (tr.left < pad) x += pad - tr.left;
      if (tr.right > window.innerWidth - pad) x -= tr.right - (window.innerWidth - pad);
      tooltip.style.left = `${x}px`;
    });
  }

  function hideCraftHover(button) {
    button?.classList.remove("craft-export-button--hover");
    hoverTooltip?.classList.remove("craft-export-hover-tooltip--visible");
  }

  let hoveredCraftButton = null;

  window.addEventListener("pointermove", (event) => {
    if (!isActiveInstance()) return;
    const button = craftButtonFromEvent(event);
    if (button === hoveredCraftButton) return;

    if (hoveredCraftButton) hideCraftHover(hoveredCraftButton);
    hoveredCraftButton = button;

    if (button) {
      showCraftHover(button);
    } else {
      hoverTooltip?.classList.remove("craft-export-hover-tooltip--visible");
    }
  }, true);

  window.addEventListener("pointerleave", () => {
    if (!isActiveInstance()) return;
    if (hoveredCraftButton) hideCraftHover(hoveredCraftButton);
    hoveredCraftButton = null;
    hoverTooltip?.classList.remove("craft-export-hover-tooltip--visible");
  }, true);

  window.addEventListener("focusin", (event) => {
    if (!isActiveInstance()) return;
    const button = craftButtonFromEvent(event);
    if (button) showCraftHover(button);
  }, true);

  window.addEventListener("focusout", (event) => {
    if (!isActiveInstance()) return;
    const button = craftButtonFromEvent(event);
    if (button) hideCraftHover(button);
  }, true);

  function scoreActionBarCandidate(element) {
    const buttons = element.querySelectorAll(":scope > button, :scope > div > button");
    const text = (element.getAttribute("class") || "").toLowerCase();
    let score = Math.min(buttons.length, 8);
    if (text.includes("flex")) score += 1;
    if (text.includes("gap")) score += 1;
    return score;
  }

  function findAdobePdfAction(message) {
    const article = message.closest("[data-talvt-turn-state]") || message.closest("article") || message.parentElement?.parentElement || message.parentElement;
    if (!article) return null;

    const adobeLabels = [
      "Převést do PDF",
      "Převést chat na PDF",
      "Convert to PDF",
      "Convert chat to PDF"
    ];

    const explicitAdobe = article.querySelector(".acrobat-chatgpt-response-convert-btn");
    if (explicitAdobe) return explicitAdobe;

    const candidates = Array.from(article.querySelectorAll("button,[role='button'],a"))
      .filter((el) => !el.closest(".craft-export-actions"));

    return candidates.find((el) => {
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      const aria = (el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
      const title = (el.getAttribute("title") || "").replace(/\s+/g, " ").trim();
      return adobeLabels.some((label) => text === label || aria === label || title === label);
    }) || null;
  }

  function findNativeActionRow(message) {
    if (!(message instanceof Element)) return null;

    // Walk outward from the assistant message and stop at the first container
    // that owns a response action row. This selects the assistant toolbar, not
    // the user-message toolbar that may exist higher in the same turn.
    let node = message.parentElement;
    for (let depth = 0; node && depth < 10; depth += 1, node = node.parentElement) {
      const rows = Array.from(node.querySelectorAll(":scope > .turn-action-controls, :scope > * > .turn-action-controls"));
      if (rows.length === 1) return rows[0];
    }

    return null;
  }

  function safeInsertAfter(anchor, node) {
    if (!(anchor instanceof Element) || !(node instanceof Element)) return false;
    const parent = anchor.parentNode;
    if (!(parent instanceof Node)) return false;
    if (node === anchor || node === parent || node.contains(parent) || anchor.contains(node)) return false;

    try {
      if (node.parentNode !== parent || node.previousSibling !== anchor) {
        parent.insertBefore(node, anchor.nextSibling);
      }
      return true;
    } catch (error) {
      console.warn("[Craft Export] toolbar placement skipped", error);
      return false;
    }
  }
  function injectForMessage(message) {
    if (!(message instanceof Element)) return;

    const article = message.closest("[data-talvt-turn-state]") || message.closest("article") || message.parentElement?.parentElement || message.parentElement;
    if (!article) return;

    const nativeRow = findNativeActionRow(message);
    const existing = article.querySelector(`.${ACTION_CLASS}[data-craft-export-for="assistant"]`);

    // If there is no genuine ChatGPT response toolbar, this is an intermediate
    // status/progress/tool surface rather than a final exportable response.
    if (!nativeRow) {
      existing?.remove();
      message.removeAttribute(INJECTED_ATTR);
      return;
    }

    if (existing && !nativeRow.contains(existing)) {
      existing.remove();
    } else if (existing) {
      const adobe = findAdobePdfAction(message);
      const adobeGroup = adobe?.parentElement;
      if (adobeGroup && nativeRow.contains(adobeGroup)) {
        safeInsertAfter(adobeGroup, existing);
      }
      message.setAttribute(INJECTED_ATTR, "true");
      return;
    }

    const actions = document.createElement("span");
    actions.className = ACTION_CLASS;
    actions.setAttribute("data-craft-export-for", "assistant");
    actions.setAttribute("role", "group");
    actions.setAttribute("aria-label", "Craft export actions");

    const wordDivider = document.createElement("span");
    wordDivider.className = "craft-export-divider";
    wordDivider.setAttribute("aria-hidden", "true");

    const pdfDivider = document.createElement("span");
    pdfDivider.className = "craft-export-divider";
    pdfDivider.setAttribute("aria-hidden", "true");

    const wordButton = makeButton("word", labels.word, labels.wordTooltip, () => {
      try {
        void runQuickExport(message,"word").catch(error => {
          console.error("[Craft Export] DOCX export failed",error);
          alert("DOCX export failed: " + String(error?.message||error));
        });
      } catch (error) {
        console.error("[Craft Export] DOCX export failed", error);
        alert("DOCX export failed. Please refresh ChatGPT and try again.");
      }
    });

    const pdfButton = makeButton("pdf", labels.pdf, labels.pdfTooltip, () => {
      try {
        void runQuickExport(message,"pdf").catch(error => {
          console.error("[Craft Export] PDF export failed",error);
          alert("PDF export failed: " + String(error?.message||error));
        });
      } catch (error) {
        console.error("[Craft Export] PDF export failed", error);
        alert("PDF export failed. Please refresh ChatGPT and try again.");
      }
    });

    const templatesButton=makeButton("templates","ART Šablony",
      "Otevřít vizuální galerii dokumentových šablon ART.",()=> {
        try{ showAdvancedPanel(message,"templates"); }
        catch(error){ alert("ART Šablony: "+String(error?.message||error)); }
      });
    const settingsButton=makeButton("settings","Nastavení ART Šablony",
      "Nastavení exportu, výběr šablon s miniaturami a předvolby.",()=> {
        try{ showAdvancedPanel(message,"settings"); }
        catch(error){ alert("Nastavení ART Šablony: "+String(error?.message||error)); }
      });
    actions.append(wordDivider, wordButton, pdfDivider, pdfButton, templatesButton, settingsButton);

    const adobe = findAdobePdfAction(message);
    if (adobe?.parentElement && nativeRow.contains(adobe.parentElement) && safeInsertAfter(adobe.parentElement, actions)) {
      message.setAttribute(INJECTED_ATTR, "true");
      return;
    }

    nativeRow.appendChild(actions);
    message.setAttribute(INJECTED_ATTR, "true");
  }

  function scan() {
    if (!isActiveInstance()) return;
    document.querySelectorAll(`.${ACTION_CLASS}`).forEach((node) => {
      if (!node.closest(".turn-action-controls")) node.remove();
    });
    document.querySelectorAll(ASSISTANT_SELECTOR).forEach(injectForMessage);
  }

  let scheduled = false;
  function scheduleScan() {
    if (!isActiveInstance()) {
      domObserver?.disconnect();
      domObserver = null;
      return;
    }
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      scan();
    });
  }

  domObserver = new MutationObserver(scheduleScan);
  domObserver.observe(document.documentElement, { childList: true, subtree: true });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scan, { once: true });
  } else {
    scan();
  }
})();

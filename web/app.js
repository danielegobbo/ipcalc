(() => {
  "use strict";

  const form = document.querySelector("#calc-form");
  const addressInput = document.querySelector("#address");
  const prefixInput = document.querySelector("#prefix");
  const targetInput = document.querySelector("#target-prefix");
  const hint = document.querySelector("#input-hint");
  const error = document.querySelector("#error");
  const results = document.querySelector("#results");
  const cards = document.querySelector("#cards");
  const binaryOutput = document.querySelector("#binary-output");
  const subnetSection = document.querySelector("#subnet-section");
  const subnetRows = document.querySelector("#subnet-rows");
  const familyButtons = [...document.querySelectorAll(".family-button")];
  let family = 4;
  let latestResults = [];

  const pow2 = n => 1n << BigInt(n);
  const bytes4 = n => [24n, 16n, 8n, 0n].map(s => Number((n >> s) & 255n)).join(".");
  const bin4 = n => [24n, 16n, 8n, 0n].map(s => ((n >> s) & 255n).toString(2).padStart(8, "0")).join(".");
  const ipv6Groups = n => Array.from({length: 8}, (_, i) => Number((n >> BigInt((7-i)*16)) & 65535n));
  function ipv6Text(n) {
    const groups = ipv6Groups(n);
    let bestStart = -1, bestLen = 1;
    for (let i=0; i<8;) {
      if (groups[i] !== 0) { i++; continue; }
      let j=i; while (j<8 && groups[j]===0) j++;
      if (j-i > bestLen) { bestStart=i; bestLen=j-i; }
      i=j;
    }
    const hex = groups.map(x => x.toString(16));
    if (bestStart < 0) return hex.join(":");
    const left = hex.slice(0,bestStart).join(":");
    const right = hex.slice(bestStart+bestLen).join(":");
    return left + "::" + right;
  }
  function parse4(text) {
    const parts = text.trim().split(".");
    if (parts.length !== 4 || parts.some(p => !/^\d{1,3}$/.test(p) || Number(p)>255)) throw new Error("Inserisci un indirizzo IPv4 valido, ad esempio 192.168.10.25.");
    return parts.reduce((n,p) => (n << 8n) | BigInt(Number(p)), 0n);
  }
  function parse6(text) {
    let value = text.trim().toLowerCase();
    if (value.includes("%")) value = value.split("%")[0];
    if (!value || (value.match(/::/g) || []).length > 1) throw new Error("Inserisci un indirizzo IPv6 valido.");
    const hasGap = value.includes("::");
    const halves = hasGap ? value.split("::") : [value];
    const left = halves[0] ? halves[0].split(":") : [];
    const right = hasGap && halves[1] ? halves[1].split(":") : [];
    const groups = [...left, ...right];
    if (groups.some(g => !/^[0-9a-f]{1,4}$/.test(g))) throw new Error("Indirizzo IPv6 non valido: usa gruppi esadecimali da 1 a 4 caratteri.");
    if ((!hasGap && groups.length !== 8) || (hasGap && groups.length >= 8)) throw new Error("Indirizzo IPv6 non valido: controlla l’uso di ::.");
    const full = hasGap ? [...left, ...Array(8-groups.length).fill("0"), ...right] : groups;
    return full.reduce((n,g) => (n << 16n) | BigInt(parseInt(g,16)), 0n);
  }
  function prefix4(text) {
    const value = text.trim();
    if (!value) return 24;
    if (/^\/?\d{1,2}$/.test(value)) {
      const p=Number(value.replace("/",""));
      if (p>32) throw new Error("Il prefisso IPv4 deve essere compreso tra 0 e 32.");
      return p;
    }
    const mask=parse4(value);
    const inv=(~mask) & (pow2(32)-1n);
    if ((inv & (inv+1n)) !== 0n) {
      const reverse=mask;
      if ((reverse & (reverse+1n)) !== 0n) throw new Error("Netmask non contigua. Usa, ad esempio, 255.255.255.0 o 0.0.0.255.");
      return 32 - reverse.toString(2).replace(/0/g,"").length;
    }
    return mask.toString(2).replace(/0/g,"").length;
  }
  function prefix6(text) {
    const value=text.trim().replace(/^\//,"");
    if (!value) return 64;
    if (!/^\d{1,3}$/.test(value) || Number(value)>128) throw new Error("Il prefisso IPv6 deve essere compreso tra 0 e 128.");
    return Number(value);
  }
  function card(label, value, sub="", primary=false) {
    const article=document.createElement("article");
    article.className="result-card"+(primary?" primary":"");
    const labelRow=document.createElement("div"); labelRow.className="result-label";
    const title=document.createElement("span"); title.textContent=label;
    const copy=document.createElement("button"); copy.type="button"; copy.className="copy-button"; copy.textContent="Copia";
    copy.setAttribute("aria-label", "Copia "+label.toLowerCase());
    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(value); copy.textContent="Copiato"; setTimeout(()=>copy.textContent="Copia",1200); }
      catch { copy.textContent="Seleziona"; }
    });
    labelRow.append(title,copy);
    const val=document.createElement("div"); val.className="result-value"; val.textContent=value;
    article.append(labelRow,val);
    if (sub) { const extra=document.createElement("div"); extra.className="result-sub"; extra.textContent=sub; article.append(extra); }
    cards.append(article);
    latestResults.push(label+": "+value);
  }
  function binaryRow(label,value) {
    const row=document.createElement("div"); row.className="binary-row";
    const name=document.createElement("strong"); name.textContent=label;
    const code=document.createElement("code"); code.textContent=value;
    row.append(name,code); binaryOutput.append(row);
  }
  function makeMask(bits,prefix) { return prefix===0 ? 0n : ((pow2(prefix)-1n) << BigInt(bits-prefix)); }

  function calculate4(address,prefix,target) {
    const bits=32, full=pow2(bits), mask=makeMask(bits,prefix), network=address&mask, broadcast=network|((full-1n)^mask);
    const usable=prefix>=31 ? (prefix===31 ? 2n : 1n) : broadcast-network-1n;
    const first=prefix>=31 ? network : network+1n, last=prefix>=31 ? broadcast : broadcast-1n;
    return {bits,mask,network,broadcast,prefix,usable,first,last,target};
  }
  function calculate6(address,prefix,target) {
    const bits=128, full=pow2(bits), mask=makeMask(bits,prefix), network=address&mask, last=network|((full-1n)^mask);
    return {bits,mask,network,last,prefix,usable:pow2(bits-prefix),first:network,target};
  }
  function show4(r) {
    cards.replaceChildren(); binaryOutput.replaceChildren(); latestResults=[];
    document.querySelector("#result-title").textContent=bytes4(r.network)+"/"+r.prefix;
    card("Rete",bytes4(r.network)+"/"+r.prefix,"Indirizzo di rete",true);
    card("Intervallo host",bytes4(r.first)+" – "+bytes4(r.last),r.prefix===31?"Link point-to-point":r.prefix===32?"Host singolo":"Host utilizzabili");
    card("Broadcast",bytes4(r.broadcast));
    card("Netmask",bytes4(r.mask));
    card("Wildcard",bytes4((pow2(32)-1n)^r.mask));
    card("Host utilizzabili",r.usable.toLocaleString("it-IT"));
    binaryRow("Indirizzo",bin4(parse4(addressInput.value.split("/")[0])));
    binaryRow("Netmask",bin4(r.mask));
    binaryRow("Rete",bin4(r.network));
    binaryRow("Broadcast",bin4(r.broadcast));
    showSubnets(r,4);
  }
  function show6(r) {
    cards.replaceChildren(); binaryOutput.replaceChildren(); latestResults=[];
    document.querySelector("#result-title").textContent=ipv6Text(r.network)+"/"+r.prefix;
    card("Prefisso rete",ipv6Text(r.network)+"/"+r.prefix,"Network prefix",true);
    card("Indirizzo inserito",ipv6Text(parse6(addressInput.value.split("/")[0])));
    card("Intervallo indirizzi",ipv6Text(r.first)+" – "+ipv6Text(r.last),"Da network a ultimo indirizzo");
    card("Netmask",ipv6Text(r.mask));
    card("Indirizzi nel prefisso",r.usable.toLocaleString("it-IT"));
    binaryRow("Indirizzo",ipv6Groups(parse6(addressInput.value.split("/")[0])).map(x=>x.toString(2).padStart(16,"0")).join(":"));
    binaryRow("Netmask",ipv6Groups(r.mask).map(x=>x.toString(2).padStart(16,"0")).join(":"));
    binaryRow("Rete",ipv6Groups(r.network).map(x=>x.toString(2).padStart(16,"0")).join(":"));
    showSubnets(r,6);
  }
  function showSubnets(r,version) {
    subnetRows.replaceChildren(); subnetSection.hidden=true;
    if (r.target===null || r.target===r.prefix) return;
    if (r.target<r.prefix) {
      const superMask=makeMask(r.bits,r.target), superNetwork=r.network&superMask;
      subnetSection.hidden=false; document.querySelector("#subnet-title").textContent="Supernet";
      document.querySelector("#subnet-count").textContent="1 rete";
      document.querySelector("#subnet-note").textContent="La rete aggregata contiene "+(version===4?bytes4(superNetwork)+"/"+r.target:ipv6Text(superNetwork)+"/"+r.target)+".";
      const tr=document.createElement("tr"); [1,version===4?bytes4(superNetwork)+"/"+r.target:ipv6Text(superNetwork)+"/"+r.target,version===4?bytes4(superNetwork)+" – "+bytes4(superNetwork|((pow2(32)-1n)^superMask)):ipv6Text(superNetwork)+" – "+ipv6Text(superNetwork|((pow2(128)-1n)^superMask)),"—"].forEach(x=>{const td=document.createElement("td");td.textContent=x;tr.append(td);}); subnetRows.append(tr); return;
    }
    const count=pow2(r.target-r.prefix), limit=20, mask=makeMask(r.bits,r.target), block=pow2(r.bits-r.target);
    subnetSection.hidden=false; document.querySelector("#subnet-title").textContent="Suddivisione in subnet /"+r.target;
    document.querySelector("#subnet-count").textContent=count.toLocaleString("it-IT")+" subnet";
    document.querySelector("#subnet-note").textContent=count>BigInt(limit)?"Mostrate le prime "+limit+" subnet. Ogni riga rappresenta un blocco consecutivo.":"Subnet generate dalla rete di partenza.";
    const visible=count>BigInt(limit)?limit:Number(count);
    for(let i=0;i<visible;i++) {
      const net=r.network+BigInt(i)*block, end=net+block-1n, tr=document.createElement("tr");
      const first=version===4?(r.target>=31?net:net+1n):net;
      const last=version===4?(r.target>=31?end:end-1n):end;
      const hostCount=version===4?(r.target>=31?(r.target===31?"2":"1"):(block-2n).toLocaleString("it-IT")):block.toLocaleString("it-IT");
      [String(i+1),version===4?bytes4(net)+"/"+r.target:ipv6Text(net)+"/"+r.target,version===4?bytes4(first)+" – "+bytes4(last):ipv6Text(first)+" – "+ipv6Text(last),hostCount].forEach(x=>{const td=document.createElement("td");td.textContent=x;tr.append(td);});
      subnetRows.append(tr);
    }
  }
  function run() {
    error.hidden=true;
    try {
      const raw=addressInput.value.trim();
      const parts=raw.split("/");
      if(parts.length>2) throw new Error("Formato indirizzo non valido.");
      if(parts.length===2 && prefixInput.value.trim()) throw new Error("Il prefisso è già presente nell’indirizzo: svuota il campo del prefisso.");
      const addressText=parts[0], maskText=parts[1]||prefixInput.value;
      const prefix=family===4?prefix4(maskText):prefix6(maskText);
      const targetRaw=targetInput.value.trim();
      const target=targetRaw? (family===4?prefix4(targetRaw):prefix6(targetRaw)):null;
      if(target!==null && target<0) throw new Error("Prefisso subnet non valido.");
      const address=family===4?parse4(addressText):parse6(addressText);
      const r=family===4?calculate4(address,prefix,target):calculate6(address,prefix,target);
      if(target!==null && target>r.bits) throw new Error("Il prefisso subnet supera "+r.bits+".");
      if(target!==null && target>prefix && target-prefix>16) throw new Error("Per evitare risultati enormi, la suddivisione può aggiungere al massimo 16 bit.");
      family===4?show4(r):show6(r);
      results.hidden=false;
    } catch (e) {
      results.hidden=true; subnetSection.hidden=true; error.textContent=e.message||"Impossibile calcolare questo indirizzo."; error.hidden=false;
    }
  }
  familyButtons.forEach(button => button.addEventListener("click", () => {
    family=Number(button.dataset.family);
    familyButtons.forEach(b=>{const selected=b===button;b.classList.toggle("selected",selected);b.setAttribute("aria-pressed",String(selected));});
    addressInput.value=family===4?"192.168.10.25":"2001:db8:1234::25";
    prefixInput.value=family===4?"24":"64";
    prefixInput.placeholder=family===4?"/24 oppure 255.255.255.0":"/64";
    addressInput.placeholder=family===4?"192.168.10.25":"2001:db8:1234::25";
    hint.textContent=family===4?"Accetta CIDR, netmask IPv4 o wildcard.":"Accetta indirizzi IPv6 compressi o completi.";
    run();
  }));
  form.addEventListener("submit",event=>{event.preventDefault();run();});
  document.querySelector("#copy-all").addEventListener("click",async event=>{
    try { await navigator.clipboard.writeText(latestResults.join("\n")); event.currentTarget.textContent="Copiato"; setTimeout(()=>event.currentTarget.textContent="Copia riepilogo",1200); }
    catch { event.currentTarget.textContent="Copia non disponibile"; }
  });
  run();
})();

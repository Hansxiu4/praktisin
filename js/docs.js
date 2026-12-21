/* Praktisin — daftar generator: kolom formulir, contoh data, template, dan tata letak.
   Menambah generator baru = menambah satu entri P.DOCS. Set live:false untuk menyembunyikannya di seluruh situs. */
(function(){
const P=window.P,lines=(...a)=>a.filter(x=>x&&String(x).trim());
const C={indigo:'#4F46E5',navy:'#1E3A8A',teal:'#0F766E',emerald:'#047857',maroon:'#9F1239',orange:'#C2410C',violet:'#6D28D9',black:'#111827'};
P.ACCENTS=[['Indigo',C.indigo],['Biru tua',C.navy],['Toska',C.teal],['Hijau',C.emerald],['Marun',C.maroon],['Oranye',C.orange],['Ungu',C.violet],['Hitam',C.black]];

/* ================= Potongan tata letak ================= */
const party=(d,label,name,ls,x,w,o={})=>{let y=o.y??d.y;d.text(label,o.a==='r'?x+w:x,y+8,{z:8.8,c:o.lc||d.mute,a:o.a});y+=14;
  if(name)y=d.par(name,x,y,w,{z:11.5,b:700,c:o.nc||d.ink,a:o.a,lh:15.5})+2;for(const l of ls)y=d.par(l,x,y,w,{z:9.4,lh:13.8,a:o.a,c:o.c||d.body});return y};
const metaRows=(d,ms,x,w,y)=>{for(const [l,v] of ms){d.text(l,x,y+9.4,{z:9.4,c:d.mute});y=d.par(v,x+w*.42,y,w*.58,{z:9.4,b:700,c:d.ink,lh:13.6,a:'r'})+4}return y};
const biz=d=>d.data,contact=x=>lines(x.bizAddr,[x.bizPhone,x.bizEmail].filter(Boolean).join('  •  '));

/* Kepala dokumen bisnis dalam lima gaya */
function head(d,st,o){
  const x=d.data,m=d.m,W=d.W,iw=d.iw,k=W<500?.74:1,lh=(d.cfg.logoSize||44)*k,L=x.logo,name=x.biz,info=o.info||contact(x),hf=d.hf||d.font;
  const to=o.to||null,metas=o.metas||[];
  if(st==='corporate'){
    const nw=iw*.56,lw=L?(L.src?Math.min(L.w*Math.min(lh/L.h,1e9),lh*3.2):lh)+16:0,nl=d.wrap(name,nw-lw,15*k,700),il=info.flatMap(s=>d.wrap(s,nw-lw,9));
    const hh=Math.max(L?lh:0,nl.length*19*k+il.length*13,44)+48*k;d.rect(0,0,W,hh,{fill:d.accent});
    let y=24*k;if(L)d.logo(L,m,y,lh,{inv:!L.src,plate:!!L.src});
    y=d.par(name,m+lw,y,nw-lw,{z:15*k,b:700,c:d.on,lh:19*k})+2;for(const s of info)y=d.par(s,m+lw,y,nw-lw,{z:9,lh:13,c:P.mix(d.on,d.accent,.14)});
    d.fit(o.title,W-m,24*k+22*k,iw*.4,{z:27*k,b:700,c:d.on,a:'r',f:hf});if(o.no)d.fit(o.no,W-m,24*k+40*k,iw*.4,{z:10.5*k,c:P.mix(d.on,d.accent,.14),a:'r'});
    d.y=hh+26*k}
  else if(st==='modern'){
    const strip=()=>d.rect(0,0,9,d.H,{fill:d.accent});strip();d.onPage=strip;
    const half=iw*.47;let a=m;d.fit(o.title,m,a+27*k,half,{z:32*k,b:700,c:d.at,f:hf});if(o.no)d.fit(o.no,m,a+45*k,half,{z:11*k,c:d.mute});a+=54*k;
    let y=m-2;if(L){d.logo(L,W-m,y,lh,{a:'r'});y+=lh+8}
    y=d.par(name,W-m-half,y,half,{z:12,b:700,c:d.ink,lh:16,a:'r'});for(const s of info)y=d.par(s,W-m-half,y,half,{z:9,lh:13,a:'r',c:d.mute});
    d.y=Math.max(a,y)+20*k}
  else if(st==='classic'){
    let y=m-6;if(L){d.logo(L,W/2,y,lh,{a:'c'});y+=lh+8}
    y=d.par(name,m,y,iw,{z:19*k,b:700,c:d.ink,lh:25*k,a:'c',f:hf});for(const s of info)y=d.par(s,m,y,iw,{z:9,lh:13,a:'c'});
    y+=8;d.ln(m,y,W-m,y,d.at,1.6);d.ln(m,y+3.5,W-m,y+3.5,d.at,.6);y+=30*k;
    d.text(o.title.toUpperCase(),W/2,y,{z:15*k,b:700,c:d.at,a:'c',ls:2.2,f:hf});if(o.no)d.text('Nomor: '+o.no,W/2,y+16,{z:9.5,a:'c'});d.y=y+(o.no?34:20)}
  else if(st==='elegant'){
    let y=m-4;if(L){d.logo(L,W/2,y,lh*.9,{a:'c'});y+=lh*.9+12}
    y=d.par(name,m,y,iw,{z:12,b:700,c:d.ink,lh:16,a:'c'});for(const s of info)y=d.par(s,m,y,iw,{z:9,lh:13,a:'c',c:d.mute});
    y+=16*k;d.ln(m,y,W-m,y,P.mix(d.accent,'#FFFFFF',.45),.7);y+=36*k;d.text(o.title,W/2,y,{z:29*k,c:d.at,a:'c',f:'playfair'});if(o.no)d.text(o.no,W/2,y+18,{z:9.5,a:'c',c:d.mute});
    y+=o.no?34:20;d.ln(m,y,W-m,y,P.mix(d.accent,'#FFFFFF',.45),.7);d.y=y+20*k}
  else{/* minimal */
    let y=m,lw=0;const half=iw*.56;if(L)lw=d.logo(L,m,y,lh)+12;
    y=d.par(name,m+lw,y,half-lw,{z:13*k+1,b:700,c:d.ink,lh:18*k+1});for(const s of info)y=d.par(s,m+lw,y,half-lw,{z:9,lh:13,c:d.mute});
    d.fit(o.title,W-m,m+22*k,iw*.4,{z:27*k,b:700,c:d.ink,a:'r',f:hf});if(o.no)d.fit(o.no,W-m,m+39*k,iw*.4,{z:10.5*k,c:d.at,b:700,a:'r'});
    d.y=Math.max(y,m+(L?lh:44*k))+22*k;d.ln(m,d.y,W-m,d.y);d.y+=20*k}
  if(to||metas.length){
    const y0=d.y;
    if(st==='modern'){/* panel lembut */
      const pad=15,idx=d.pages[0].length,wL=iw*.5-pad*1.5,wR=iw*.5-pad*1.5;const a=to?party(d,to.label,to.name,to.lines,m+pad,wL,{y:y0+pad}):y0,b=metaRows(d,metas,m+iw/2+pad/2,wR,y0+pad+2),h=Math.max(a,b)-y0+pad-2;
      d.pages[0].splice(idx,0,{t:'r',x:m,y:y0+d.oy,w:iw,h,fill:d.tint,r:9});d.y=y0+h+22*k}
    else{const wl=iw*.5,a=to?party(d,to.label,to.name,to.lines,m,wl-14,{y:y0}):y0,b=metaRows(d,metas,m+iw*.56,iw*.44,y0);d.y=Math.max(a,b)+20*k}
  }
}
const kindOf=st=>({corporate:'fill',modern:'soft',classic:'grid',formal:'grid'}[st]||'line');

function itemTable(d,st,o={}){const x=d.data,cur=x.cur||'IDR',c=P.calc(x,cur),mini=d.W<500,items=(x.items||[]).filter(i=>i.name||+i.price);
  const cols=mini?[{l:'Barang',w:44},{l:'Jumlah',w:19,a:'r'},{l:'Harga',w:26,a:'r'},{l:'Total',w:28,a:'r'}]:[{l:'No.',w:8},{l:o.nm||'Barang atau jasa',w:43},{l:'Jumlah',w:14,a:'r'},{l:'Harga satuan',w:20,a:'r'},{l:'Total',w:21,a:'r'}];
  const rows=items.map((i,n)=>{const cells=[[{s:i.name||'—',b:700,c:d.ink},i.desc?{s:i.desc,c:d.mute}:''],P.qty(i.qty)+(i.unit?' '+i.unit:''),P.money(i.price,cur),{s:P.money(P.calc({items:[i]},cur).sub,cur),b:700,c:d.ink}];return mini?cells:[String(n+1),...cells]});
  d.table({cols,rows:rows.length?rows:[mini?['Belum ada item','','','']:['','Belum ada item','','','']],kind:kindOf(st),z:mini?8.6:9.5});d.y+=14;return {c,cur}}

function totals(d,st,rows,big,o={}){const w=o.w||Math.min(238,d.iw*.62),x=d.W-d.m-w,box=st==='corporate'||st==='modern',h=rows.length*18+40;d.need(h);let y=d.y;
  for(const [l,v] of rows){d.text(l,x+(box?12:0),y+11,{z:9.3,c:d.mute});d.text(v,x+w-(box?12:0),y+11,{z:9.3,a:'r',c:d.ink});y+=18}
  y+=3;if(box){const f=st==='corporate';d.rect(x,y,w,33,{fill:f?d.accent:d.tint2,r:7});const c=f?d.on:P.readable(P.mix(d.accent,'#0F172A',.35));d.text(big[0],x+12,y+21,{z:10,b:700,c});d.fit(big[1],x+w-12,y+21.5,w*.6,{z:14,b:700,a:'r',c});y+=33}
  else{d.ln(x,y,x+w,y,d.ink,1.2);d.text(big[0],x,y+20,{z:10,b:700,c:d.ink});d.fit(big[1],x+w,y+21,w*.66,{z:15,b:700,a:'r',c:d.at});y+=30;if(st==='classic')d.ln(x,y,x+w,y,d.ink,.6)}
  return y}
const sumRows=(x,c,cur)=>{const r=[['Subtotal',P.money(c.sub,cur)]];if(c.disc)r.push([x.discType==='nominal'?'Diskon':`Diskon (${P.qty(x.disc)}%)`,'-'+P.money(c.disc,cur)]);if(x.taxOn)r.push([`${x.taxName||'Pajak'} (${P.qty(x.tax)}%)`,P.money(c.tax,cur)]);if(c.fee)r.push([x.feeName||'Biaya tambahan',P.money(c.fee,cur)]);return r};
const heading=(d,s,h=40)=>{d.need(h);d.text(s,d.m,d.y+10,{z:9.5,b:700,c:d.ink});d.y+=17};
function sign(d,o){if(o.left){d.text(o.pre,d.m,d.y+10,{z:9.5});if(o.img){const s=Math.min(150/o.img.w,50/o.img.h);d.img(o.img,d.m,d.y+16,o.img.w*s,o.img.h*s)}d.text(o.name,d.m,d.y+76,{z:10,b:700,c:d.ink});return d.y+92}const w=o.w||190,x=o.x??d.W-d.m-w,h=(o.gap||58);let y=o.y??d.y;if(o.pre)d.text(o.pre,x+w/2,y+10,{z:9.5,a:'c'}),y+=14;if(o.pre2)d.text(o.pre2,x+w/2,y+10,{z:9.5,a:'c'}),y+=14;
  if(o.img){const s=Math.min(w*.8/o.img.w,(h-6)/o.img.h);d.img(o.img,x+(w-o.img.w*s)/2,y+(h-o.img.h*s)/2+2,o.img.w*s,o.img.h*s)}y+=h;
  if(!o.name)d.ln(x+w*.14,y+4,x+w*.86,y+4,d.mute,.7,'2 2');else d.fit(o.name,x+w/2,y+4,w,{z:10,b:700,c:d.ink,a:'c'});
  if(o.role)d.fit(o.role,x+w/2,y+17,w,{z:9,a:'c',c:d.mute});return y+22}
const toBlock=(x,label)=>({label,name:x.custCo||x.cust,lines:lines(x.custCo&&x.cust?'u.p. '+x.cust:'',x.custAddr,[x.custPhone,x.custEmail].filter(Boolean).join('  •  '))});

/* Kop surat */
function kop(d,st){const x=d.data,m=d.m,W=d.W,iw=d.iw,lh=d.cfg.logoSize||44,L=x.logo,info=contact(x),hf=d.hf||d.font;
  if(st==='formal'||st==='classic'){let y=m-10;const lw=L?d.logo(L,m,y,lh,{mw:90}):0,p=lw?lw+14:0;let e=d.par(x.biz,m+p,y,iw-2*p,{z:17,b:700,c:d.ink,a:'c',lh:22,f:hf});for(const s of info)e=d.par(s,m+p,e,iw-2*p,{z:9,lh:13,a:'c'});
    y=Math.max(e,y+(L?lh:0))+9;d.ln(m,y,W-m,y,d.ink,2);d.ln(m,y+3.4,W-m,y+3.4,d.ink,.7);d.y=y+24}
  else if(st==='corporate'){const il=info.flatMap(s=>d.wrap(s,iw*.62,9)),h=Math.max(L?lh:0,20+il.length*13)+40;d.rect(0,0,W,h,{fill:d.accent});let lw=0;if(L){d.logo(L,m,20,lh,{inv:!L.src,plate:!!L.src,mw:110});lw=(L.src?Math.min(L.w*lh/L.h,110):lh)+16}
    let y=d.par(x.biz,m+lw,20,iw-lw,{z:16,b:700,c:d.on,lh:21,max:1});for(const s of info)y=d.par(s,m+lw,y,iw*.62,{z:9,lh:13,c:P.mix(d.on,d.accent,.14)});d.y=h+28}
  else{if(st==='modern'){const strip=()=>d.rect(0,0,9,d.H,{fill:d.accent});strip();d.onPage=strip}
    let lw=0,y=m-4;if(L)lw=d.logo(L,m,y,lh,{mw:120})+12;const a=d.par(x.biz,m+lw,y+(L?Math.max(0,(lh-18)/2):0),iw*.5-lw,{z:14.5,b:700,c:st==='modern'?d.at:d.ink,lh:18,f:hf});let e=y;for(const s of info)e=d.par(s,W-m-iw*.42,e,iw*.42,{z:9,lh:13,a:'r',c:d.mute});
    y=Math.max(a,e,y+(L?lh:0))+14;d.ln(m,y,W-m,y,st==='modern'?d.accent:d.line,st==='modern'?1.6:.8);d.y=y+24}}
const paras=(d,s,o={})=>{for(const p of String(s||'').split(/\n{2,}/)){if(!p.trim())continue;d.flow(p,{z:10,lh:16,...o});d.y+=o.gap??9}};
const kv=(d,rows,w=88)=>{for(const [l,v] of rows){if(!v)continue;const L=d.wrap(v,d.iw-w-12,10);d.need(L.length*15);d.text(l,d.m,d.y+10,{z:10});d.text(':',d.m+w,d.y+10,{z:10});L.forEach((s,i)=>d.text(s,d.m+w+10,d.y+10+i*15,{z:10}));d.y+=L.length*15+1.5}};

/* ================= Tata letak per dokumen ================= */
const lay={};
lay.invoice=(d,st)=>{const x=d.data,s=d.cfg.show;d.mb=58;d.foot=['Invoice '+(x.no||''),x.biz].filter(Boolean).join('  •  ');
  head(d,st,{title:'Invoice',no:x.no,to:toBlock(x,'Ditagihkan kepada'),metas:[['Tanggal invoice',P.date(x.date)],s.due&&x.due?['Jatuh tempo',P.date(x.due)]:0,x.bizPic?['Penanggung jawab',x.bizPic]:0].filter(m=>m&&m[1])});
  const {c,cur}=itemTable(d,st);const pay=s.pay&&(x.bank||x.rek||x.an),box=st==='corporate'||st==='modern';
  const rows=sumRows(x,c,cur),estT=rows.length*18+40;d.need(Math.max(estT,pay?98:0));const y0=d.y,pg=d.pages.length;let a=y0;
  const e=totals(d,st,rows,['Total tagihan',P.money(c.total,cur)]);d.y=y0;
  if(pay&&d.pages.length===pg){const w=d.iw*.47,p=box?13:0,idx=d.pages[d.pages.length-1].length;a=y0+(box?p:2);d.text('Transfer ke rekening',d.m+p,a+9,{z:9.5,b:700,c:d.ink});a+=20;
    for(const [l,v,big] of [['Bank',x.bank],['No. rekening',x.rek,1],['Atas nama',x.an]]){if(!v)continue;d.text(l,d.m+p,a+9.4,{z:9.2,c:d.mute});a=d.par(v,d.m+p+72,a-(big?1:0),w-72-2*p,{z:big?11:9.4,b:700,c:big?d.at:d.ink,lh:big?16:14.5})+1.5}
    if(box){a+=p-6;d.pages[d.pages.length-1].splice(idx,0,{t:'r',x:d.m,y:y0,w,h:a-y0,fill:'#F6F8FB',r:7})}}
  d.y=Math.max(a,e)+18;
  if(s.words&&cur==='IDR'){d.flow('Terbilang: '+P.terbilang(c.total)+' rupiah',{z:9,lh:13.5,c:d.mute});d.y+=10}
  const blocks=[[s.pay&&x.payNote,'Instruksi pembayaran'],[s.notes&&x.notes,'Catatan'],[s.notes&&x.terms,'Syarat dan ketentuan']].filter(b=>b[0]);
  /* catatan di kiri, tanda tangan di kanan; selalu mulai di halaman yang sama */
  if(s.sign)d.need(100);const yn=d.y,pn=d.pages.length,nw=s.sign?d.iw*.56:d.iw;let ys=0;
  if(s.sign)ys=sign(d,{pre:'Hormat kami,',name:x.signer||x.bizPic,role:x.biz,img:x.signImg});d.y=yn;
  for(const [v,l] of blocks){heading(d,l);d.flow(v,{z:9,lh:13.8,w:d.pages.length===pn?nw:d.iw});d.y+=11}
  if(d.pages.length===pn)d.y=Math.max(d.y,ys)};

lay.kuitansi=(d,st)=>{const x=d.data,cur='IDR',W=d.W,base=419.5;let rowsN=0;const copies=d.cfg.paper==='A4';
  const one=(k,label,gap=0)=>{const m=st==='classic'?40:st==='modern'?56:44,iw=W-2*m,z=n=>n*k;let y=m-4;rowsN=0;
    if(st==='classic'){d.rect(18,18,W-36,base-36,{st:d.at,sw:1.6});d.rect(22.5,22.5,W-45,base-45,{st:d.at,sw:.5})}
    if(st==='modern'){d.rect(0,0,22,base,{fill:d.accent})}
    const lh=Math.min(d.cfg.logoSize||40,48);let lw=0;if(x.logo)lw=d.logo(x.logo,m,y,lh,{mw:110})+12;
    let a=d.par(x.biz,m+lw,y,iw*.6-lw,{z:13,b:700,c:d.ink,lh:17,max:2,f:d.hf||d.font});for(const s of contact(x))a=d.par(s,m+lw,a,iw*.6-lw,{z:8.3,lh:11.8,c:d.mute,max:2});
    d.text('Kuitansi',W-m,y+21,{z:25,b:700,c:d.at,a:'r',f:d.hf||d.font});if(x.no)d.fit('No. '+x.no,W-m,y+37,iw*.36,{z:9.5,a:'r',b:700,c:d.ink});
    y=Math.max(a,y+(x.logo?lh:40))+9;d.ln(m,y,W-m,y,st==='minimal'?d.line:d.at,1);y+=z(14);
    const lab=124,row=(l,v,o={})=>{const L=d.wrap(v||'',iw-lab-12-(o.box?20:0),z(10.5),o.b||700),h=Math.max(1,L.length)*z(15);if(o.box)d.rect(m+lab+8,y-3,iw-lab-8,h+8,{fill:d.tint,r:st==='classic'?0:6});
      d.text(l,m,y+z(11),{z:z(9.5),c:d.mute});d.text(':',m+lab-4,y+z(11),{z:z(9.5),c:d.mute});L.forEach((s,i)=>{d.text(s,m+lab+8+(o.box?10:0),y+z(11)+i*z(15),{z:z(10.5),b:o.b||700,c:d.ink});if(!o.box)d.ln(m+lab+8,y+z(15.5)+i*z(15),W-m,y+z(15.5)+i*z(15),'#CBD5E1',.6,'1.5 2')});y+=h+z(o.box?14:10)+gap;rowsN++};
    row('Telah diterima dari',x.custCo);const n=+x.amount||0;row('Uang sejumlah',n?P.terbilang(n).replace(/^./,c=>c.toUpperCase())+' rupiah':'',{box:1});row('Untuk pembayaran',x.for,{b:400});if(x.method)row('Metode pembayaran',x.method,{b:400});
    const by=Math.max(y+4,base-126);d.rect(m,by+46,206,42,{fill:st==='minimal'?null:d.accent,st:st==='minimal'?d.at:null,sw:1.4,r:st==='classic'?0:8});d.fit(P.money(n,cur),m+103,by+73,186,{z:18,b:700,a:'c',c:st==='minimal'?d.at:d.on});
    if(label)d.text(label,m,by+34,{z:8.5,c:d.mute});
    sign(d,{x:W-m-190,y:by-4,w:190,gap:58,pre:[x.place,P.date(x.date)].filter(Boolean).join(', '),name:x.receiver,role:'Penerima',img:x.signImg});if(d.cfg.show.meterai){d.rect(W-m-186,by+16,52,36,{st:'#94A3B8',sw:.8});d.text('Meterai',W-m-160,by+37,{z:8,c:d.mute,a:'c'})}return y+4};
  const L=d.pages[0];const run=(l)=>{for(const k of [1,.92,.84,.76]){const n=L.length,e=one(k,l);if(e<=base-122){const g=Math.min(13,(base-128-e)/rowsN);if(g>2){L.length=n;one(k,l,g)}return}if(k===.76)return;L.length=n}};
  run(copies?'Lembar 1: untuk pembayar':'');if(copies){d.oy=421;d.ln(0,-.5,W,-.5,'#94A3B8',.8,'5 4');run('Lembar 2: arsip penerima');d.oy=0}};

lay.penawaran=(d,st)=>{const x=d.data,s=d.cfg.show;d.mb=48;d.foot=['Penawaran '+(x.no||''),x.biz].filter(Boolean).join('  •  ');kop(d,st);const y0=d.y;d.text([x.place,P.date(x.date)].filter(Boolean).join(', '),d.W-d.m,y0+10,{z:10,a:'r'});
  const w=66;for(const [l,v] of [['Nomor',x.no],['Lampiran',x.attach],['Perihal',x.subject]]){if(!v)continue;const L=d.wrap(v,d.iw*.62-w,10,l==='Perihal'?700:400);d.text(l,d.m,d.y+10,{z:10});d.text(':',d.m+w-8,d.y+10,{z:10});L.forEach((t,i)=>d.text(t,d.m+w,d.y+10+i*15,{z:10,b:l==='Perihal'?700:400,c:l==='Perihal'?d.ink:d.body}));d.y+=L.length*15+1}
  d.y+=14;d.flow('Kepada Yth.',{z:10,lh:15});d.flow(x.custCo||x.cust,{z:10,lh:15,b:700,c:d.ink});if(x.custCo&&x.cust)d.flow('u.p. '+x.cust,{z:10,lh:15});d.flow(x.custAddr,{z:10,lh:15,w:d.iw*.6});d.y+=13;
  paras(d,x.open);d.y+=3;const {c,cur}=itemTable(d,st);d.y=totals(d,st,sumRows(x,c,cur),['Total penawaran',P.money(c.total,cur)],{w:258})+16;
  const L=[s.valid&&x.valid?['Masa berlaku',x.valid]:0,s.terms&&x.payTerms?['Pembayaran',x.payTerms]:0,s.terms&&x.lead?['Pengerjaan',x.lead]:0].filter(Boolean);
  if(L.length){heading(d,'Ketentuan penawaran',50);kv(d,L);d.y+=10}
  paras(d,x.close);d.need(114);d.y=sign(d,{pre:'Hormat kami,',pre2:x.biz,name:x.signer,role:x.role,img:x.signImg})};

lay.suratjalan=(d,st)=>{const x=d.data;d.mb=58;d.foot=['Surat Jalan '+(x.no||''),x.biz].filter(Boolean).join('  •  ');head(d,st,{title:'Surat Jalan',no:x.no,to:{label:'Dikirim kepada',name:x.custCo,lines:lines(x.cust&&'u.p. '+x.cust,x.custAddr,x.custPhone)},metas:[['Tanggal kirim',P.date(x.date)],['Pengemudi',x.driver],['Nomor kendaraan',x.plate],['No. pesanan',x.po]].filter(m=>m[1])});
  const it=(x.items||[]).filter(i=>i.name),q=it.reduce((a,i)=>a+(+i.qty||0),0),same=new Set(it.map(i=>i.unit)).size===1;
  d.table({kind:kindOf(st),cols:[{l:'No.',w:8},{l:'Nama barang',w:44},{l:'Jumlah',w:12,a:'r'},{l:'Satuan',w:13},{l:'Keterangan',w:25}],rows:it.length?it.map((i,n)=>[String(n+1),{s:i.name,b:700,c:d.ink},P.qty(i.qty),i.unit||'',i.desc||'']):[['','Belum ada barang','','','']]});d.y+=8;
  d.need(20);d.text(`Jumlah: ${it.length} jenis barang${same&&it.length?`, total ${P.qty(q)} ${it[0].unit||''}`:''}`,d.m,d.y+11,{z:9.5,b:700,c:d.ink});d.y+=26;
  if(d.cfg.show.notes&&x.notes){heading(d,'Catatan');d.flow(x.notes,{z:9,lh:13.8});d.y+=12}
  d.need(126);d.y+=6;const w=d.iw/3,y=d.y;['Pengirim','Pengemudi','Penerima'].forEach((l,i)=>sign(d,{x:d.m+i*w+6,w:w-12,y,pre:l,name:[x.sender,x.driver,''][i],role:['','','Nama, tanda tangan, dan stempel'][i],gap:62}));d.y=y+100};

lay.nota=(d,st)=>{const x=d.data,cur='IDR';
  if(d.cfg.paper==='80')return struk(d);
  head(d,st,{title:'Nota Penjualan',no:x.no,to:x.cust?{label:'Pelanggan',name:x.cust,lines:[]}:null,metas:[['Tanggal',P.date(x.date)],['Kasir',x.cashier]].filter(m=>m[1])});
  const {c}=itemTable(d,st);const paid=+x.paid||0,rows=sumRows(x,c,cur);d.y=totals(d,st,rows,['Total',P.money(c.total,cur)],{w:Math.min(230,d.iw*.66)})+6;
  if(paid){const w=Math.min(230,d.iw*.66),X=d.W-d.m-w,p=st==='modern'||st==='corporate'?12:0,ok=paid>=c.total;d.need(40);for(const [l,v] of [['Uang diterima',P.money(paid)],[ok?'Kembalian':'Kurang bayar',P.money(Math.abs(paid-c.total))]]){d.text(l,X+p,d.y+12,{z:9.3,c:d.mute});d.text(v,X+w-p,d.y+12,{z:9.3,b:700,c:d.ink,a:'r'});d.y+=17}}
  d.y+=16;if(d.cfg.show.notes&&x.notes)d.flow(x.notes,{z:8.6,lh:12.8,c:d.mute,a:'c'})};
function struk(d){const x=d.data,W=d.W,m=d.m,c=P.calc(x),K='#111111',o={z:8.2,c:K},dash=()=>{d.y+=5;d.ln(m,d.y,W-m,d.y,K,.7,'2 2');d.y+=6},lr=(l,r,b,z=8.2)=>{d.text(l,m,d.y+z,{z,c:K,b});d.text(r,W-m,d.y+z,{z,c:K,b,a:'r'});d.y+=z*1.55};
  d.fixed=1;d.y=14;if(x.logo){d.logo(x.logo,W/2,d.y,30,{a:'c'});d.y+=38}d.flow(x.biz,{z:12,b:700,c:K,a:'c',lh:16});d.flow(x.bizAddr,{...o,a:'c',lh:11.5});d.flow(x.bizPhone,{...o,a:'c',lh:11.5});dash();
  if(x.no)lr('No.',x.no);lr('Tanggal',P.date(x.date));if(x.cashier)lr('Kasir',x.cashier);if(x.cust)lr('Pelanggan',x.cust);dash();
  (x.items||[]).filter(i=>i.name||+i.price).forEach(i=>{d.flow(i.name||'—',{...o,b:700,lh:12});lr(`${P.qty(i.qty)} ${i.unit||''} × ${P.money(i.price)}`,P.money((+i.qty||0)*(+i.price||0)))});dash();
  sumRows(x,c,'IDR').forEach(r=>lr(r[0],r[1]));lr('TOTAL',P.money(c.total),700,11);const paid=+x.paid||0;if(paid){lr('Uang diterima',P.money(paid));lr(paid>=c.total?'Kembalian':'Kurang bayar',P.money(Math.abs(paid-c.total)),700)}dash();if(d.cfg.show.notes)d.flow(x.notes,{...o,a:'c',lh:11.5});d.H=Math.max(260,d.y+16)}

const letter=(d,x,o={})=>{paras(d,x)};
lay.lamaran=(d,st)=>{const x=d.data;
  if(st==='minimal'){d.fit(x.name,d.m,d.m+18,d.iw,{z:23,b:700,c:d.ink,f:d.hf||d.font});d.fit(lines(x.addr,x.phone,x.email).join('  •  '),d.m,d.m+37,d.iw,{z:9.2,c:d.mute});d.rect(d.m,d.m+50,46,3.2,{fill:d.accent});d.y=d.m+78;d.text([x.place,P.date(x.date)].filter(Boolean).join(', '),d.m,d.y+10,{z:10});d.y+=26}
  else{d.y=d.m+6;d.text([x.place,P.date(x.date)].filter(Boolean).join(', '),d.W-d.m,d.y+10,{z:10,a:'r'});kv(d,[['Perihal','Lamaran pekerjaan sebagai '+(x.pos||'…')],['Lampiran',x.attach?x.attach.split('\n').filter(Boolean).length+' berkas':'']],56);d.y+=14}
  d.flow('Yth. '+(x.hr||'Bagian Personalia'),{z:10,lh:15.5});d.flow(x.co,{z:10,lh:15.5,b:700,c:d.ink});d.flow(x.coAddr,{z:10,lh:15.5,w:d.iw*.6});d.y+=12;
  d.flow('Dengan hormat,',{z:10,lh:16});d.y+=8;paras(d,x.open);
  if(st!=='minimal'){kv(d,[['Nama',x.name],['Tempat, tanggal lahir',x.birth],['Pendidikan',x.edu],['Alamat',x.addr],['Telepon',x.phone],['Email',x.email]],118);d.y+=10}
  paras(d,x.bodyText);if(x.attach){const L=x.attach.split('\n').filter(s=>s.trim());d.need(16+15*Math.min(3,L.length));d.flow('Sebagai bahan pertimbangan, saya lampirkan:',{z:10,lh:16});L.forEach((s,i)=>{d.need(15);d.text(i+1+'.',d.m+6,d.y+10,{z:10});d.flow(s,{z:10,lh:15.5,x:d.m+22,w:d.iw-22})});d.y+=9}
  paras(d,x.close);d.need(104);d.y=sign(d,{left:st==='minimal',pre:'Hormat saya,',name:x.name,img:x.signImg})};

lay.resmi=(d,st)=>{const x=d.data;kop(d,st);d.text([x.place,P.date(x.date)].filter(Boolean).join(', '),d.W-d.m,d.y+10,{z:10,a:'r'});
  const w=66;for(const [l,v] of [['Nomor',x.no],['Lampiran',x.attach],['Perihal',x.subject]]){if(!v)continue;const b=l==='Perihal'?700:400,L=d.wrap(v,d.iw*.62-w,10,b);d.text(l,d.m,d.y+10,{z:10});d.text(':',d.m+w-8,d.y+10,{z:10});L.forEach((t,i)=>d.text(t,d.m+w,d.y+10+i*15,{z:10,b}));d.y+=L.length*15+1}
  d.y+=14;d.flow('Yth. '+(x.to||''),{z:10,lh:15.5,b:700,c:d.ink,w:d.iw*.7});d.flow(x.toAddr,{z:10,lh:15.5,w:d.iw*.6});d.y+=13;paras(d,x.open);
  const ev=[['Hari, tanggal',x.evDate],['Waktu',x.evTime],['Tempat',x.evPlace],['Agenda',x.evAgenda]];if(ev.some(e=>e[1])){kv(d,ev,84);d.y+=9}
  paras(d,x.bodyText);paras(d,x.close);d.need(118);d.y=sign(d,{pre:'Hormat kami,',pre2:x.biz,name:x.signer,role:x.role,img:x.signImg});
  if(x.cc){d.y+=16;heading(d,'Tembusan:',40);x.cc.split('\n').filter(s=>s.trim()).forEach((s,i)=>d.flow(`${i+1}. ${s}`,{z:9,lh:13.5}))}};

lay.sertifikat=(d,st)=>{const x=d.data,W=d.W,H=d.H,pf='playfair';d.noNum=1;let cx=W/2,w=W-200,y;
  const tri=(x1,y1,s,sx,sy,f)=>d.tri([x1,y1,x1+s*sx,y1,x1,y1+s*sy],f);
  if(st==='elegant'){d.rect(0,0,W,H,{fill:P.mix(d.accent,'#FFFFFF',.965)});d.rect(24,24,W-48,H-48,{fill:'#FFFFFF',st:d.at,sw:2});d.rect(32,32,W-64,H-64,{st:d.at,sw:.6});for(const [a,b,sx,sy] of [[24,24,1,1],[W-24,24,-1,1],[24,H-24,1,-1],[W-24,H-24,-1,-1]]){tri(a,b,74,sx,sy,d.accent);tri(a,b,42,sx,sy,P.mix(d.accent,'#FFFFFF',.55))}y=66}
  else if(st==='modern'){d.rect(0,0,212,H,{fill:d.accent});d.tri([212,0,212,H,300,0],P.mix(d.accent,'#FFFFFF',.8));d.tri([0,H,212,H,0,H-240],P.mix(d.accent,'#0F172A',.28));cx=212+(W-212)/2+22;w=W-212-120;y=58}
  else{d.rect(20,20,W-40,H-40,{st:d.ink,sw:1.2});d.rect(28,28,W-56,H-56,{st:d.at,sw:4});d.rect(38,38,W-76,H-76,{st:d.ink,sw:.6});y=62}
  const f=st==='modern'?d.font:pf,lh=Math.min(d.cfg.logoSize||44,64);
  if(x.logo){if(st==='modern')d.logo(x.logo,56,56,lh+14,{inv:!x.logo.src,plate:!!x.logo.src,mw:100});else{d.logo(x.logo,cx,y,lh,{a:'c'});y+=lh+4}}
  y+=st==='modern'?8:16;d.fit(x.biz,cx,y,w,{z:12,b:700,a:'c',c:d.ink});y+=st==='modern'?74:54;
  d.fit(st==='classic'?(x.title||'Sertifikat').toUpperCase():x.title||'Sertifikat',cx,y,w,{z:44,b:700,a:'c',c:d.at,f,ls:st==='classic'?4:0});y+=22;if(x.no)d.text('Nomor: '+x.no,cx,y,{z:10,a:'c',c:d.mute});y+=32;
  d.text('Diberikan kepada',cx,y,{z:11.5,a:'c'});y+=42;const nz=d.fit(x.name||'Nama penerima',cx,y,w,{z:34,a:'c',c:d.ink,f:pf,b:st==='elegant'?400:700});y+=13;d.ln(cx-150,y,cx+150,y,d.at,.9);y+=24;
  if(x.as){d.text('sebagai',cx,y,{z:10.5,a:'c',c:d.mute});y+=20;d.fit(x.as,cx,y,w,{z:15,b:700,a:'c',c:d.at});y+=12}
  y=d.par(x.desc,cx-Math.min(w,500)/2,y,Math.min(w,500),{z:11,lh:17,a:'c',max:4});
  const sy=Math.max(y+8,H-172),two=x.s2;const sw=180;d.text([x.place,P.date(x.date)].filter(Boolean).join(', '),cx,sy+10,{z:10,a:'c'});
  sign(d,{x:two?cx-sw-24:cx-sw/2,w:sw,y:sy+14,gap:58,name:x.s1,role:x.r1,img:x.signImg});if(two)sign(d,{x:cx+24,w:sw,y:sy+14,gap:58,name:x.s2,role:x.r2,img:x.signImg2})};

lay.cv=(d,st)=>{const x=d.data,s=d.cfg.show,side=st==='modern',W=d.W,hf=d.hf||d.font,skills=String(x.skills||'').split(/[,\n]/).map(t=>t.trim()).filter(Boolean),langs=String(x.langs||'').split(/[,\n]/).map(t=>t.trim()).filter(Boolean);
  let X=d.m,w=d.iw;const cts=lines(x.phone,x.email,x.addr,x.link);
  if(side){const sw=188,bg=P.mix(d.accent,'#0F172A',.45),bar=()=>d.rect(0,0,sw,d.H,{fill:bg});bar();d.onPage=bar;d.numC=d.mute;X=sw+30;w=W-X-40;let y=44;const sx=26,siw=sw-52,wh='#FFFFFF',so=P.mix('#FFFFFF',bg,.2);
    if(x.photo){d.rect(sx-3,y-3,96+6,128+6,{fill:wh,r:4});d.img(x.photo,sx,y,96,128);y+=152}
    const sec=(t,L,dot)=>{if(!L.length)return;d.text(t,sx,y+10,{z:11,b:700,c:wh});d.ln(sx,y+17,sx+siw,y+17,P.mix(bg,'#FFFFFF',.35),.8);y+=26;for(const l of L){if(y>d.H-40)break;if(dot)d.circ(sx+2.5,y+6.5,2,so);y=d.par(l,sx+(dot?11:0),y,siw-(dot?11:0),{z:9.2,lh:13.4,c:wh})+4}y+=15};
    sec('Kontak',cts);sec('Keahlian',skills,1);if(s.langs)sec('Bahasa',langs,1);
    d.y=46;d.par(x.name,X,d.y,w,{z:26,b:700,c:d.ink,lh:31,f:hf});d.y+=d.wrap(x.name,w,26,700,hf).length*31;d.y=d.par(x.pos,X,d.y+2,w,{z:12.5,b:700,c:d.at,lh:17})+16}
  else if(st==='elegant'){let y=d.m;y=d.par(x.name,X,y,w,{z:28,c:d.ink,a:'c',lh:36,f:'playfair'});y=d.par(x.pos,X,y+2,w,{z:11.5,c:d.at,a:'c',lh:16,b:700});y=d.par(cts.join('  •  '),X,y+5,w,{z:9,lh:13.5,a:'c',c:d.mute});d.ln(X,y+9,X+w,y+9,P.mix(d.accent,'#FFFFFF',.4),.8);d.y=y+26}
  else{let y=d.m-2;const pw=x.photo?88:0;if(x.photo)d.img(x.photo,W-d.m-72,y,72,96);y=d.par(x.name,X,y,w-pw,{z:27,b:700,c:d.ink,lh:33,f:hf});y=d.par(x.pos,X,y+1,w-pw,{z:12,c:d.at,b:700,lh:17});y=d.par(cts.join('  •  '),X,y+5,w-pw,{z:9,lh:13.5,c:d.mute});d.y=Math.max(y,x.photo?d.m+102:0)+20}
  const sec=t=>{d.need(64);if(st==='minimal'){d.text(t,X,d.y+11,{z:11.5,b:700,c:d.at});d.ln(X,d.y+18,X+w,d.y+18)}else if(st==='elegant'){d.text(t,X,d.y+12,{z:14,c:d.at,f:'playfair'});d.ln(X,d.y+19,X+w,d.y+19,d.line)}else{d.rect(X,d.y+1,4,13,{fill:d.accent});d.text(t,X+12,d.y+12,{z:13,b:700,c:d.ink})}d.y+=27};
  if(s.summary&&x.summary){sec('Profil');d.flow(x.summary,{x:X,w,z:9.6,lh:15});d.y+=14}
  const list=(t,L,f)=>{L=(L||[]).filter(i=>i.a||i.b);if(!L.length)return;sec(t);for(const i of L){d.need(46);const pw=d.width(d.clean(i.per||''),8.8)+8;const y0=d.y;d.y=d.par(i.a,X,y0,w-pw,{z:10.4,b:700,c:d.ink,lh:14.5});d.text(i.per,X+w,y0+10,{z:8.8,a:'r',c:d.mute});d.y=d.par(i.b,X,d.y,w,{z:9.6,c:d.at,lh:14})+2;
      for(const l of String(i.desc||'').split('\n').filter(l=>l.trim())){d.need(15);if(f)d.circ(X+3,d.y+6.6,1.4,d.mute);d.flow(l,{x:X+(f?11:0),w:w-(f?11:0),z:9.3,lh:14})}d.y+=10}d.y+=4};
  list('Pengalaman kerja',x.jobs,1);list('Pendidikan',x.edus,0);
  if(!side){if(skills.length){sec('Keahlian');d.flow(skills.join('  •  '),{x:X,w,z:9.6,lh:15.5});d.y+=14}if(s.langs&&langs.length){sec('Bahasa');d.flow(langs.join('  •  '),{x:X,w,z:9.6,lh:15.5});d.y+=14}}
  if(s.certs)list('Sertifikasi dan pelatihan',x.certs,0)};

/* ================= Contoh data (fiktif) ================= */
const BIZ={logo:{sample:1},biz:'Studio Karya Nusantara',bizPic:'Raka Pradana',bizAddr:'Jl. Cendana No. 18, Bandung 40115',bizPhone:'0812-5550-0142',bizEmail:'halo@studiokarya.example'};
const CUST={cust:'Dewi Lestari',custCo:'PT Maju Bersama',custAddr:'Jl. Merdeka Raya No. 45, Jakarta Pusat 10110',custPhone:'0813-5550-0187',custEmail:'keuangan@majubersama.example'};
const ITEMS=()=>[{name:'Desain Identitas Brand',desc:'Logo, palet warna, dan panduan merek',qty:1,unit:'paket',price:1500000},{name:'Desain Media Sosial',desc:'Konten feed ukuran 1080 × 1350 px',qty:5,unit:'desain',price:150000},{name:'Desain Kartu Nama',desc:'Dua sisi, berkas siap cetak',qty:1,unit:'paket',price:250000}];

/* ================= Skema formulir ================= */
const f=(k,l,t='text',o={})=>({k,l,t,...o});
const ph='Contoh: ';
const fBiz=(o={})=>({id:'biz',t:o.t||'Informasi bisnis',i:'building-2',f:[f('logo','Logo','image',{h:'PNG atau JPG, maksimal 5 MB. Diproses di perangkatmu.'}),f('biz',o.n||'Nama bisnis atau perusahaan','text',{r:1,p:ph+'Studio Karya Nusantara',max:80}),...(o.pic?[f('bizPic','Nama penanggung jawab','text',{more:1,p:'Nama lengkap',max:60})]:[]),f('bizAddr','Alamat','area',{p:'Jalan, nomor, kota, kode pos',max:160,rows:2}),f('bizPhone','Nomor WhatsApp','tel',{w:1,p:'0812…',max:30}),f('bizEmail','Alamat email','email',{w:1,more:1,p:'nama@bisnis.com',max:60})]});
const fCust=(t='Informasi pelanggan',o={})=>({id:'cust',t,i:'user-round',f:[f('custCo','Nama perusahaan','text',{w:1,p:ph+'PT Maju Bersama',max:80,r1:'cust'}),f('cust','Nama pelanggan','text',{w:1,p:'Nama kontak',max:60}),f('custAddr','Alamat','area',{p:'Jalan, nomor, kota, kode pos',max:160,rows:2}),f('custPhone','Nomor WhatsApp','tel',{w:1,more:1,p:'0813…',max:30}),f('custEmail','Email','email',{w:1,more:1,p:'nama@perusahaan.com',max:60})]});
const fItems=(o={})=>({id:'items',t:o.t||'Daftar barang atau jasa',i:'list',f:[{k:'items',t:'list',l:'Item',add:'Tambah Item',money:!o.nomoney,sub:[f('name',o.n||'Nama barang atau jasa','text',{p:o.p||ph+'Desain logo',r:1,max:120}),f('desc',o.d||'Deskripsi','text',{p:'Rincian singkat',max:200,opt:1}),f('qty','Jumlah','qty',{s:1}),f('unit','Satuan','text',{s:1,p:'pcs',max:14}),...(o.nomoney?[]:[f('price','Harga satuan','money',{s:2})])]},...(o.nomoney?[]:[{k:'sum',t:'sum',tax:o.tax!==false}])]});
const fSign=(o={})=>[f('signer','Nama penandatangan','text',{w:1,max:60,p:'Nama lengkap',...o}),f('signImg','Gambar tanda tangan (opsional)','image',{sig:1,h:'PNG dengan latar transparan memberi hasil terbaik.'})];
const CUR=f('cur','Mata uang','select',{w:1,o:Object.entries(P.CUR).map(([k,v])=>[k,`${k} — ${v[2]}`])});
const tpl=(id,name,st,accent,font='jakarta',hf)=>({id,name,st,accent,font,hf});
const PAP=[['A4','A4 (210 × 297 mm)'],['F4','F4 (215 × 330 mm)'],['Letter','Letter (216 × 279 mm)']];

P.CATS=[['bisnis','Dokumen Bisnis','Bisnis'],['pekerjaan','Dokumen Pekerjaan','Pekerjaan'],['pendidikan','Dokumen Pendidikan','Pendidikan'],['administrasi','Dokumen Administrasi','Administrasi']];
P.STYLES={minimal:'Minimal',modern:'Modern',corporate:'Corporate',classic:'Classic',elegant:'Elegant',formal:'Formal'};
P.DOCS=[
{id:'invoice',live:true,top:1,name:'Invoice Generator',short:'Invoice',icon:'receipt-text',col:'indigo',cat:['bisnis'],keys:'tagihan faktur penagihan bill invoice',desc:'Buat tagihan profesional untuk pelanggan dengan perhitungan total otomatis.',lead:'Lengkapi informasi di bawah ini untuk membuat invoice profesional.',rel:['kuitansi','suratjalan','penawaran'],no:'INV-0001',paper:PAP,
 show:{due:['Tanggal jatuh tempo',1],pay:['Informasi pembayaran',1],words:['Terbilang',0],notes:['Catatan dan ketentuan',1],sign:['Area tanda tangan',1]},
 tpls:[tpl('minimal','Minimal','minimal','#4F46E5'),tpl('corporate','Corporate','corporate','#1E3A8A','inter'),tpl('modern','Modern','modern','#C2410C'),tpl('classic','Classic','classic','#9F1239','lora'),tpl('elegant','Elegant','elegant','#0F766E','inter')],
 form:[{id:'info',t:'Informasi invoice',i:'receipt-text',f:[f('no','Nomor invoice','text',{w:1,r:1,p:'INV-0001',max:40}),f('date','Tanggal invoice','date',{w:1,r:1}),f('due','Tanggal jatuh tempo','date',{w:1,more:1,after:'date'}),CUR]},fBiz({pic:1}),fCust(),fItems(),
  {id:'pay',t:'Informasi pembayaran',i:'landmark',opt:1,f:[f('bank','Nama bank','text',{w:1,p:'Nama bank',max:50}),f('rek','Nomor rekening','text',{w:1,p:'Nomor rekening tujuan',max:40,im:'numeric'}),f('an','Nama pemilik rekening','text',{p:'Sesuai buku tabungan',max:60}),f('payNote','Instruksi pembayaran','area',{p:'Contoh: cantumkan nomor invoice pada berita transfer.',max:600,rows:2})]},
  {id:'notes',t:'Catatan dan tanda tangan',i:'pen-line',opt:1,f:[f('notes','Catatan','area',{max:900,rows:2,p:'Pesan singkat untuk pelanggan'}),f('terms','Syarat dan ketentuan','area',{max:1500,rows:3,p:'Ketentuan pembayaran, revisi, atau garansi'}),...fSign()]}],
 sample:{...BIZ,...CUST,no:'INV-0012',date:'2027-01-15',due:'2027-01-29',cur:'IDR',items:ITEMS(),discType:'percent',disc:0,taxOn:false,taxName:'PPN',tax:'',fee:0,feeName:'Biaya tambahan',bank:'Bank Contoh Indonesia',rek:'000 1234 5678',an:'Studio Karya Nusantara',payNote:'Cantumkan nomor invoice pada berita transfer.',notes:'Terima kasih atas kepercayaan dan kerja samanya.',terms:'Pembayaran paling lambat 14 hari setelah tanggal invoice.',signer:'Raka Pradana',signImg:null},
 file:x=>'Invoice '+(x.no||'')},
{id:'kuitansi',live:true,top:1,name:'Kuitansi',short:'Kuitansi',icon:'receipt',col:'emerald',cat:['bisnis','administrasi'],keys:'kwitansi bukti pembayaran tanda terima receipt terbilang',desc:'Buat bukti pembayaran lengkap dengan nominal dan terbilang otomatis.',lead:'Isi nominal, dan terbilangnya akan ditulis otomatis.',rel:['invoice','nota','suratjalan'],no:'KWT-0001',paper:[['A5L','A5 mendatar, 1 lembar'],['A4','A4 tegak, 2 rangkap dengan garis potong']],show:{meterai:['Ruang untuk meterai',0]},
 tpls:[tpl('classic','Classic','classic','#047857','inter','lora'),tpl('modern','Modern','modern','#4F46E5'),tpl('minimal','Minimal','minimal','#111827','inter')],
 form:[{id:'info',t:'Informasi kuitansi',i:'receipt',f:[f('no','Nomor kuitansi','text',{w:1,r:1,max:40,p:'KWT-0001'}),f('date','Tanggal','date',{w:1,r:1}),f('custCo','Telah diterima dari','text',{r:1,max:90,p:'Nama pembayar atau perusahaan'}),f('amount','Nominal pembayaran','money',{r:1,words:1}),f('for','Untuk pembayaran','area',{r:1,rows:2,max:220,p:ph+'pelunasan jasa desain'}),f('method','Metode pembayaran','select',{w:1,o:[['','Tidak dicantumkan'],...['Transfer bank','Tunai','QRIS','Kartu debit','Kartu kredit','Cek atau giro'].map(s=>[s,s])]}),f('place','Lokasi','text',{w:1,p:'Kota',max:40})]},fBiz({t:'Identitas penerima'}),{id:'sign',t:'Tanda tangan',i:'pen-line',opt:1,f:[f('receiver','Nama penerima','text',{max:60,p:'Nama yang menerima uang'}),f('signImg','Gambar tanda tangan (opsional)','image',{sig:1,h:'PNG dengan latar transparan memberi hasil terbaik.'})]}],
 sample:{...BIZ,no:'KWT-0008',date:'2027-01-20',custCo:'PT Maju Bersama',amount:2500000,for:'Pelunasan jasa desain sesuai Invoice INV-0012',method:'Transfer bank',place:'Bandung',receiver:'Raka Pradana',signImg:null},file:x=>'Kuitansi '+(x.no||'')},
{id:'penawaran',live:true,top:1,name:'Surat Penawaran',short:'Surat Penawaran',icon:'file-text',col:'violet',cat:['bisnis'],keys:'penawaran harga quotation proposal sph',desc:'Susun penawaran harga produk dan jasa dengan format yang rapi.',lead:'Lengkapi penerima, daftar harga, dan ketentuan penawaran.',rel:['invoice','suratjalan','resmi'],no:'001/SPH/I/2027',paper:PAP,show:{valid:['Masa berlaku',1],terms:['Ketentuan pembayaran',1]},
 tpls:[tpl('modern','Modern','modern','#6D28D9'),tpl('formal','Formal','formal','#111827','lora'),tpl('corporate','Corporate','corporate','#0F766E','inter')],
 form:[{id:'info',t:'Informasi surat',i:'file-text',f:[f('no','Nomor surat','text',{w:1,r:1,max:50}),f('date','Tanggal','date',{w:1,r:1}),f('subject','Perihal','text',{r:1,max:120,p:ph+'Penawaran jasa desain'}),f('place','Kota','text',{w:1,max:40}),f('attach','Lampiran','text',{w:1,more:1,max:40,p:ph+'1 berkas'})]},fBiz({t:'Kop perusahaan'}),{id:'cust',t:'Penerima',i:'user-round',f:[f('custCo','Nama penerima atau perusahaan','text',{r:1,max:80}),f('cust','Untuk perhatian (u.p.)','text',{max:60,p:'Nama kontak'}),f('custAddr','Alamat penerima','area',{max:160,rows:2})]},{id:'open',t:'Pembuka surat',i:'pen-line',f:[f('open','Isi pembuka','area',{rows:4,max:1500})]},fItems(),{id:'terms',t:'Ketentuan dan penutup',i:'calendar',f:[f('valid','Masa berlaku penawaran','text',{max:120,p:ph+'30 hari sejak tanggal surat'}),f('payTerms','Ketentuan pembayaran','area',{rows:2,max:500}),f('lead','Waktu pengerjaan','text',{more:1,max:160}),f('close','Penutup','area',{rows:3,max:1200})]},{id:'sign',t:'Penandatangan',i:'pen-line',f:[f('signer','Nama penandatangan','text',{w:1,r:1,max:60}),f('role','Jabatan','text',{w:1,max:60}),f('signImg','Gambar tanda tangan (opsional)','image',{sig:1,h:'PNG dengan latar transparan memberi hasil terbaik.'})]}],
 sample:{...BIZ,...CUST,no:'007/SPH/I/2027',date:'2027-01-08',place:'Bandung',attach:'',subject:'Penawaran Jasa Desain Identitas Brand',open:'Dengan hormat,\n\nMenindaklanjuti kebutuhan PT Maju Bersama untuk memperbarui identitas brand, bersama surat ini kami mengajukan penawaran jasa desain dengan rincian sebagai berikut.',cur:'IDR',items:ITEMS(),discType:'percent',disc:0,taxOn:false,taxName:'PPN',tax:'',fee:0,feeName:'Biaya tambahan',valid:'30 hari sejak tanggal surat',payTerms:'Uang muka 50% saat persetujuan, pelunasan 50% setelah pekerjaan selesai.',lead:'14 hari kerja setelah uang muka diterima',close:'Demikian penawaran ini kami sampaikan. Kami siap berdiskusi lebih lanjut bila ada penyesuaian yang dibutuhkan. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.',signer:'Raka Pradana',role:'Direktur Kreatif',signImg:null},file:x=>'Surat Penawaran '+(x.no||'')},
{id:'suratjalan',live:true,name:'Surat Jalan',short:'Surat Jalan',icon:'truck',col:'orange',cat:['bisnis','administrasi'],keys:'delivery order pengiriman barang do kirim ekspedisi',desc:'Buat dokumen pengiriman barang dengan informasi yang lengkap.',lead:'Catat barang, kendaraan, dan penerima untuk setiap pengiriman.',rel:['invoice','nota','kuitansi'],no:'SJ-0001',paper:PAP,show:{notes:['Catatan',1]},
 tpls:[tpl('corporate','Corporate','corporate','#C2410C','inter'),tpl('minimal','Minimal','minimal','#1E3A8A'),tpl('classic','Classic','classic','#111827','inter')],
 form:[{id:'info',t:'Informasi pengiriman',i:'truck',f:[f('no','Nomor surat jalan','text',{w:1,r:1,max:40}),f('date','Tanggal pengiriman','date',{w:1,r:1}),f('driver','Nama pengemudi','text',{w:1,max:50}),f('plate','Nomor kendaraan','text',{w:1,max:20,p:ph+'D 1234 XYZ'}),f('po','Nomor pesanan','text',{w:1,more:1,max:40}),f('sender','Nama pengirim','text',{w:1,max:50,p:'Petugas gudang'})]},fBiz({t:'Pengirim'}),{id:'cust',t:'Penerima',i:'user-round',f:[f('custCo','Nama penerima','text',{r:1,max:80}),f('cust','Nama kontak','text',{w:1,max:60}),f('custPhone','Nomor telepon','tel',{w:1,max:30}),f('custAddr','Alamat tujuan','area',{r:1,rows:2,max:200})]},fItems({t:'Daftar barang',n:'Nama barang',p:ph+'Kursi kantor',d:'Keterangan',nomoney:1}),{id:'notes',t:'Catatan',i:'pen-line',opt:1,f:[f('notes','Catatan','area',{rows:3,max:900})]}],
 sample:{...BIZ,logo:{sample:2},biz:'CV Sumber Makmur Interior',bizAddr:'Jl. Industri Selatan No. 7, Bekasi 17530',bizPhone:'0811-5550-0163',bizEmail:'gudang@sumbermakmur.example',...CUST,no:'SJ-0031',date:'2027-01-18',driver:'Agus Setiawan',plate:'B 9012 XYZ',po:'PO-2027-004',sender:'Hendra Wijaya',items:[{name:'Meja Kerja 120 × 60 cm',desc:'Warna kayu natural',qty:6,unit:'unit'},{name:'Kursi Kantor Ergonomis',desc:'Hitam, dengan sandaran kepala',qty:6,unit:'unit'},{name:'Lemari Arsip 4 Laci',desc:'Termasuk 2 anak kunci',qty:2,unit:'unit'},{name:'Rak Dokumen Dinding',desc:'',qty:4,unit:'unit'}],notes:'Mohon periksa jumlah dan kondisi barang sebelum menandatangani surat jalan ini.'},file:x=>'Surat Jalan '+(x.no||'')},
{id:'nota',live:true,name:'Nota Penjualan',short:'Nota Penjualan',icon:'shopping-bag',col:'maroon',cat:['bisnis'],keys:'struk toko kasir bon jualan warung kembalian',desc:'Catat transaksi penjualan dan buat nota siap cetak.',lead:'Masukkan barang dan uang diterima, kembaliannya dihitung otomatis.',rel:['kuitansi','invoice','suratjalan'],no:'NT-0001',paper:[['A5','A5 tegak'],['80','Struk kasir 80 mm'],['A4','A4']],show:{notes:['Pesan penutup',1]},
 tpls:[tpl('modern','Modern','modern','#9F1239'),tpl('minimal','Minimal','minimal','#111827','inter'),tpl('corporate','Corporate','corporate','#4F46E5')],
 form:[{id:'info',t:'Informasi transaksi',i:'shopping-bag',f:[f('no','Nomor transaksi','text',{w:1,r:1,max:40}),f('date','Tanggal transaksi','date',{w:1,r:1}),f('cust','Nama pelanggan','text',{w:1,max:50,p:'Opsional'}),f('cashier','Kasir','text',{w:1,max:40,p:'Opsional'})]},fBiz({t:'Identitas toko',n:'Nama toko'}),fItems({t:'Daftar barang',n:'Nama barang',p:ph+'Kopi susu',tax:true}),{id:'paid',t:'Pembayaran',i:'calculator',f:[f('paid','Uang diterima','money',{change:1})]},{id:'notes',t:'Pesan penutup',i:'pen-line',opt:1,f:[f('notes','Pesan','area',{rows:2,max:300})]}],
 sample:{logo:{sample:3},biz:'Toko Sari Rasa',bizAddr:'Jl. Kenanga No. 12, Yogyakarta 55221',bizPhone:'0815-5550-0119',bizEmail:'',no:'NT-0127',date:'2027-01-16',cust:'Ibu Ratna',cashier:'Sinta',items:[{name:'Keripik Tempe 250 g',desc:'',qty:3,unit:'bungkus',price:22000},{name:'Bakpia Kacang Hijau',desc:'Isi 20',qty:2,unit:'kotak',price:45000},{name:'Kopi Bubuk Robusta',desc:'200 g',qty:1,unit:'bungkus',price:38000}],discType:'nominal',disc:4000,taxOn:false,taxName:'PPN',tax:'',fee:0,feeName:'Biaya tambahan',paid:200000,notes:'Terima kasih sudah berbelanja. Barang yang sudah dibeli dapat ditukar dalam 2 hari dengan menunjukkan nota.'},file:x=>'Nota '+(x.no||'')},
{id:'cv',live:true,name:'CV Profesional',short:'CV',icon:'id-card',col:'navy',cat:['pekerjaan','pendidikan'],keys:'curriculum vitae resume daftar riwayat hidup kerja lamaran',desc:'Susun CV yang rapi dan profesional untuk kebutuhan melamar pekerjaan.',lead:'Tulis pengalamanmu, dan tata letaknya kami rapikan.',rel:['lamaran','sertifikat','resmi'],paper:PAP,show:{summary:['Profil singkat',1],langs:['Bahasa',1],certs:['Sertifikasi',1]},
 tpls:[tpl('modern','Modern','modern','#1E3A8A'),tpl('minimal','Minimal','minimal','#4F46E5','inter'),tpl('elegant','Elegant','elegant','#0F766E','inter')],
 form:[{id:'info',t:'Data diri',i:'id-card',f:[f('photo','Foto (opsional)','image',{photo:1,h:'Dipotong otomatis ke rasio 3 × 4. Tampil di template Modern dan Minimal.'}),f('name','Nama lengkap','text',{r:1,max:60}),f('pos','Posisi atau profesi','text',{max:70,p:ph+'Staf Administrasi'}),f('phone','Nomor telepon','tel',{w:1,max:30}),f('email','Email','email',{w:1,r:1,max:60}),f('addr','Domisili','text',{w:1,max:80}),f('link','Tautan portofolio','text',{w:1,more:1,max:80,p:'Opsional'}),f('summary','Profil singkat','area',{rows:4,max:700})]},{id:'jobs',t:'Pengalaman kerja',i:'briefcase',f:[{k:'jobs',t:'list',l:'Pengalaman',add:'Tambah Pengalaman',sub:[f('a','Posisi','text',{max:80}),f('b','Perusahaan dan kota','text',{max:90}),f('per','Periode','text',{max:40,p:ph+'2023 – sekarang'}),f('desc','Tugas dan pencapaian','area',{rows:3,max:900,p:'Satu poin per baris'})]}]},{id:'edus',t:'Pendidikan',i:'graduation-cap',f:[{k:'edus',t:'list',l:'Pendidikan',add:'Tambah Pendidikan',sub:[f('a','Jurusan atau jenjang','text',{max:80}),f('b','Institusi','text',{max:90}),f('per','Periode','text',{max:40}),f('desc','Keterangan','area',{rows:2,max:400,p:'IPK, organisasi, atau prestasi'})]}]},{id:'skills',t:'Keahlian dan bahasa',i:'award',f:[f('skills','Keahlian','area',{rows:2,max:500,h:'Pisahkan dengan koma.'}),f('langs','Bahasa','text',{max:200,h:'Pisahkan dengan koma.'})]},{id:'certs',t:'Sertifikasi dan pelatihan',i:'file-badge',opt:1,f:[{k:'certs',t:'list',l:'Sertifikasi',add:'Tambah Sertifikasi',sub:[f('a','Nama sertifikasi','text',{max:90}),f('b','Penyelenggara','text',{max:80}),f('per','Tahun','text',{max:20})]}]}],
 sample:{photo:null,name:'Nadia Putri Anggraini',pos:'Staf Administrasi dan Keuangan',phone:'0857-5550-0121',email:'nadia.putri@email.example',addr:'Semarang, Jawa Tengah',link:'',summary:'Staf administrasi dengan pengalaman tiga tahun mengelola dokumen penagihan, arsip, dan laporan kas bulanan. Terbiasa bekerja teliti dengan tenggat yang ketat dan berkoordinasi lintas divisi.',jobs:[{a:'Staf Administrasi Keuangan',b:'PT Cipta Logistik Utama, Semarang',per:'2024 – sekarang',desc:'Menyusun dan mengirim invoice pelanggan setiap bulan.\nMerapikan sistem arsip digital sehingga dokumen lebih cepat ditemukan.\nMenyiapkan laporan kas mingguan untuk manajer keuangan.'},{a:'Admin Penjualan',b:'CV Anugerah Tekstil, Solo',per:'2022 – 2024',desc:'Mencatat pesanan dan menerbitkan surat jalan.\nMenjadi penghubung antara tim gudang dan pelanggan.'}],edus:[{a:'S1 Akuntansi',b:'Universitas Contoh Nusantara',per:'2018 – 2022',desc:'IPK 3,62 dari 4,00. Bendahara himpunan mahasiswa.'}],skills:'Microsoft Excel, Pembukuan dasar, Pengarsipan digital, Penagihan, Komunikasi pelanggan',langs:'Indonesia (ibu), Inggris (menengah)',certs:[{a:'Pelatihan Brevet Pajak A dan B',b:'Lembaga Pelatihan Contoh',per:'2023'}]},file:x=>'CV '+(x.name||'')},
{id:'lamaran',live:true,name:'Surat Lamaran Kerja',short:'Surat Lamaran',icon:'briefcase',col:'teal',cat:['pekerjaan'],keys:'lamaran kerja cover letter melamar loker',desc:'Buat surat lamaran kerja dengan format yang formal dan terstruktur.',lead:'Isi data diri dan posisi tujuan, lalu sesuaikan isi suratnya.',rel:['cv','resmi','sertifikat'],paper:PAP,show:{},
 tpls:[tpl('formal','Formal','formal','#111827','lora'),tpl('minimal','Minimal','minimal','#0F766E','inter')],
 form:[{id:'info',t:'Tujuan lamaran',i:'briefcase',f:[f('pos','Posisi yang dilamar','text',{r:1,max:70}),f('co','Nama perusahaan','text',{r:1,max:80}),f('hr','Ditujukan kepada','text',{max:70,p:'Bagian Personalia'}),f('coAddr','Alamat perusahaan','area',{rows:2,max:160}),f('place','Kota penulisan','text',{w:1,max:40}),f('date','Tanggal','date',{w:1,r:1})]},{id:'me',t:'Data diri',i:'id-card',f:[f('name','Nama lengkap','text',{r:1,max:60}),f('birth','Tempat, tanggal lahir','text',{w:1,max:60}),f('edu','Pendidikan terakhir','text',{w:1,max:80}),f('addr','Alamat','text',{max:120}),f('phone','Telepon','tel',{w:1,max:30}),f('email','Email','email',{w:1,max:60})]},{id:'txt',t:'Isi surat',i:'pen-line',f:[f('open','Pembuka','area',{rows:4,max:1500}),f('bodyText','Isi','area',{rows:5,max:3000}),f('attach','Berkas yang dilampirkan','area',{rows:3,max:500,h:'Satu berkas per baris.'}),f('close','Penutup','area',{rows:3,max:1000}),f('signImg','Gambar tanda tangan (opsional)','image',{sig:1,h:'PNG dengan latar transparan memberi hasil terbaik.'})]}],
 sample:{pos:'Staf Administrasi',co:'PT Maju Bersama',hr:'Manajer Sumber Daya Manusia',coAddr:'Jl. Merdeka Raya No. 45, Jakarta Pusat 10110',place:'Semarang',date:'2027-01-11',name:'Nadia Putri Anggraini',birth:'Semarang, 14 Maret 2000',edu:'S1 Akuntansi, Universitas Contoh Nusantara',addr:'Jl. Melati No. 9, Semarang 50132',phone:'0857-5550-0121',email:'nadia.putri@email.example',open:'Berdasarkan informasi lowongan yang saya terima, PT Maju Bersama sedang membuka posisi Staf Administrasi. Melalui surat ini, saya mengajukan diri untuk mengisi posisi tersebut. Berikut data diri saya.',bodyText:'Saya memiliki pengalaman tiga tahun di bidang administrasi keuangan, terbiasa menyusun dokumen penagihan, mengelola arsip digital, dan membuat laporan kas. Saya teliti, dapat bekerja dalam tim, dan siap mempelajari sistem kerja yang baru.',attach:'Daftar riwayat hidup\nSalinan ijazah dan transkrip nilai\nSertifikat pelatihan',close:'Besar harapan saya untuk mendapat kesempatan wawancara agar dapat menjelaskan pengalaman saya lebih lanjut. Atas perhatian Bapak/Ibu, saya ucapkan terima kasih.',signImg:null},file:x=>'Surat Lamaran '+(x.name||'')},
{id:'sertifikat',live:true,name:'Sertifikat',short:'Sertifikat',icon:'award',col:'orange',cat:['pendidikan','administrasi'],keys:'piagam penghargaan pelatihan webinar seminar lomba',desc:'Buat sertifikat untuk kegiatan, pelatihan, dan penghargaan.',lead:'Isi nama penerima dan detail kegiatan.',rel:['resmi','cv','lamaran'],paper:[['A4L','A4 mendatar']],show:{},
 tpls:[tpl('elegant','Elegant','elegant','#1E3A8A','inter'),tpl('modern','Modern','modern','#4F46E5'),tpl('classic','Classic','classic','#9F1239','lora')],
 form:[{id:'info',t:'Isi sertifikat',i:'award',f:[f('title','Judul','text',{w:1,r:1,max:30}),f('no','Nomor sertifikat','text',{w:1,max:40}),f('name','Nama penerima','text',{r:1,max:60}),f('as','Diberikan sebagai','text',{max:60,p:ph+'Peserta'}),f('desc','Keterangan kegiatan','area',{rows:3,max:300}),f('place','Lokasi','text',{w:1,max:40}),f('date','Tanggal','date',{w:1,r:1})]},{id:'biz',t:'Penyelenggara',i:'building-2',f:[f('logo','Logo','image',{h:'PNG atau JPG, maksimal 5 MB. Diproses di perangkatmu.'}),f('biz','Nama penyelenggara','text',{r:1,max:80})]},{id:'sign',t:'Penandatangan',i:'pen-line',f:[f('s1','Nama penandatangan 1','text',{w:1,max:50}),f('r1','Jabatan','text',{w:1,max:50}),f('signImg','Tanda tangan 1 (opsional)','image',{sig:1}),f('s2','Nama penandatangan 2','text',{w:1,max:50}),f('r2','Jabatan','text',{w:1,max:50}),f('signImg2','Tanda tangan 2 (opsional)','image',{sig:1})]}],
 sample:{logo:{sample:4},biz:'Komunitas Belajar Nusantara',title:'Sertifikat',no:'021/KBN/I/2027',name:'Bagas Adi Nugroho',as:'Peserta Terbaik',desc:'dalam pelatihan “Dasar Desain Grafis untuk UMKM” yang diselenggarakan selama tiga hari dengan total 24 jam pelajaran.',place:'Yogyakarta',date:'2027-01-23',s1:'Laras Widyaningrum',r1:'Ketua Pelaksana',s2:'Damar Prasetyo',r2:'Pembina Komunitas',signImg:null,signImg2:null},file:x=>'Sertifikat '+(x.name||'')},
{id:'resmi',live:true,name:'Surat Resmi',short:'Surat Resmi',icon:'file-badge',col:'black',cat:['administrasi','pendidikan'],keys:'undangan rapat organisasi surat dinas pemberitahuan permohonan',desc:'Susun surat resmi untuk kebutuhan organisasi dan perusahaan.',lead:'Kop, nomor, isi, dan tembusan dalam susunan surat resmi.',rel:['penawaran','sertifikat','lamaran'],no:'001/SK/I/2027',paper:PAP,show:{},
 tpls:[tpl('formal','Formal','formal','#111827','lora'),tpl('modern','Modern','modern','#0F766E'),tpl('corporate','Corporate','corporate','#1E3A8A','inter')],
 form:[{id:'info',t:'Informasi surat',i:'file-badge',f:[f('no','Nomor surat','text',{w:1,r:1,max:50}),f('date','Tanggal','date',{w:1,r:1}),f('subject','Perihal','text',{r:1,max:120}),f('attach','Lampiran','text',{w:1,more:1,max:40,p:ph+'1 berkas'}),f('place','Kota','text',{w:1,max:40})]},fBiz({t:'Kop organisasi',n:'Nama organisasi'}),{id:'to',t:'Tujuan surat',i:'user-round',f:[f('to','Ditujukan kepada','text',{r:1,max:100}),f('toAddr','Alamat tujuan','area',{rows:2,max:160})]},{id:'txt',t:'Isi surat',i:'pen-line',f:[f('open','Pembuka','area',{rows:4,max:2000}),f('bodyText','Isi lanjutan','area',{rows:4,max:4000}),f('close','Penutup','area',{rows:3,max:1200})]},{id:'ev',t:'Detail acara',i:'calendar',opt:1,f:[f('evDate','Hari, tanggal','text',{w:1,max:60}),f('evTime','Waktu','text',{w:1,max:40}),f('evPlace','Tempat','text',{max:120}),f('evAgenda','Agenda','text',{max:160})]},{id:'sign',t:'Penandatangan dan tembusan',i:'pen-line',f:[f('signer','Nama penandatangan','text',{w:1,max:60}),f('role','Jabatan','text',{w:1,max:60}),f('signImg','Gambar tanda tangan (opsional)','image',{sig:1}),f('cc','Tembusan','area',{more:1,rows:2,max:300,h:'Satu penerima per baris.'})]}],
 sample:{logo:{sample:5},biz:'Yayasan Cahaya Nusantara',bizAddr:'Jl. Pahlawan No. 21, Surabaya 60174',bizPhone:'0821-5550-0156',bizEmail:'sekretariat@cahayanusantara.example',no:'014/YCN/I/2027',date:'2027-01-12',subject:'Undangan Rapat Koordinasi',attach:'1 berkas',place:'Surabaya',to:'Bapak/Ibu Koordinator Program',toAddr:'di tempat',open:'Dengan hormat,\n\nSehubungan dengan persiapan program kerja semester pertama tahun 2027, kami mengundang Bapak/Ibu untuk hadir dalam rapat koordinasi yang akan dilaksanakan pada:',evDate:'Rabu, 20 Januari 2027',evTime:'09.00 – 11.30 WIB',evPlace:'Aula Lantai 2, Yayasan Cahaya Nusantara',evAgenda:'Penetapan jadwal dan pembagian tugas',bodyText:'Mohon Bapak/Ibu membawa laporan perkembangan program masing-masing dan mengonfirmasi kehadiran paling lambat tiga hari sebelum acara.',close:'Demikian undangan ini kami sampaikan. Atas perhatian dan kehadiran Bapak/Ibu, kami ucapkan terima kasih.',signer:'Maya Kusumawati',role:'Sekretaris Yayasan',signImg:null,cc:''},file:x=>'Surat Resmi '+(x.no||'')},
].filter(x=>x.live);
P.doc=id=>P.DOCS.find(d=>d.id===id);
P.C=C;

/* ================= Keadaan & penyusunan ================= */
const clone=o=>JSON.parse(JSON.stringify(o));
P.fresh=(id,empty)=>{const D=P.doc(id),show={};for(const k in D.show)show[k]=!!D.show[k][1];const s={v:1,tpl:D.tpls[0].id,accent:null,font:null,logoSize:44,paper:D.paper[0][0],show,data:clone(D.sample),sample:!empty};
  if(empty){const x=s.data;for(const k in x){const v=x[k];if(k==='date')x[k]=P.today();else if(k==='due')x[k]=P.today(14);else if(k==='no')x[k]=D.no||'';else if(['cur','discType','taxName','feeName','title'].includes(k));else if(k==='taxOn')x[k]=false;else if(Array.isArray(v))x[k]=[P.blank(id,k)];else if(v&&typeof v==='object')x[k]=null;else if(typeof v==='number')x[k]='';else x[k]=typeof v==='string'?'':v}}
  return s};
P.blank=(id,k)=>{const F=P.doc(id).form.flatMap(s=>s.f).find(f=>f.k===k),o={};F.sub.forEach(f=>o[f.k]=f.t==='qty'?1:'');return o};
P.layout=(id,s)=>{const D=P.doc(id),t=D.tpls.find(t=>t.id===s.tpl)||D.tpls[0],p=s.paper;let [W,H]=P.SIZES[p==='80'?'A4':p]||P.SIZES.A4,m=46;if(p==='80'){W=226.77;H=4000;m=12}if(p==='A5')m=32;if(D.id==='penawaran'||D.id==='resmi'||D.id==='lamaran')m=54;
  const font=s.font||t.font,d=new P.Doc({W,H,m,accent:s.accent||t.accent,font,hf:s.font?null:t.hf,data:s.data,cfg:s});lay[id](d,t.st);return d.finish()};
const cache={};
P.thumb=(id,tid,accent)=>{const k=id+tid+(accent||'');if(!cache[k]){const s=P.fresh(id);s.tpl=tid;s.accent=accent||null;const d=P.layout(id,s);cache[k]={svg:P.svg(d),W:d.W,H:d.H}}return cache[k]};
})();

/* Praktisin — mesin dokumen.
   Tata letak menghasilkan daftar operasi gambar (teks, kotak, garis, gambar) dalam satuan pt.
   Daftar yang sama dirender menjadi SVG (pratinjau) dan PDF, sehingga keduanya selalu cocok. */
(function(){
const P=window.P=window.P||{};

/* ---------- Angka, tanggal, warna ---------- */
P.CUR={IDR:['Rp',0,'Rupiah Indonesia'],USD:['US$',2,'Dolar Amerika Serikat'],SGD:['S$',2,'Dolar Singapura'],MYR:['RM',2,'Ringgit Malaysia'],EUR:['€',2,'Euro']};
P.num=(n,dec=0)=>{const s=Math.abs(n).toFixed(dec).split('.');s[0]=s[0].replace(/\B(?=(\d{3})+(?!\d))/g,'.');return s.join(',')};
P.money=(n,cur='IDR')=>{const [s,d]=P.CUR[cur]||P.CUR.IDR;n=+n||0;return (Math.round(n*100)<0?'-':'')+s+P.num(n,d)};
P.qty=n=>{n=+n||0;return Number.isInteger(n)?P.num(n):String(+n.toFixed(3)).replace('.',',')};
P.MONTHS=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
P.date=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s||'');return m?`${+m[3]} ${P.MONTHS[m[2]-1]} ${m[1]}`:''};
P.today=(add=0)=>{const d=new Date();d.setDate(d.getDate()+add);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
P.terbilang=n=>{
  n=Math.floor(Math.abs(+n||0));if(!n)return 'nol';if(n>=1e15)return 'nominal terlalu besar';
  const S=['','satu','dua','tiga','empat','lima','enam','tujuh','delapan','sembilan','sepuluh','sebelas'];
  const t=x=>x<12?S[x]:x<20?S[x-10]+' belas':x<100?S[x/10|0]+' puluh '+S[x%10]:x<200?'seratus '+t(x-100):S[x/100|0]+' ratus '+t(x%100);
  let o='';for(const [v,l] of [[1e12,'triliun'],[1e9,'miliar'],[1e6,'juta'],[1e3,'ribu']]){const q=Math.floor(n/v);if(q){o+=(v===1e3&&q===1?'seribu ':t(q)+' '+l+' ');n%=v}}
  return (o+t(n)).replace(/\s+/g,' ').trim()};
P.calc=(d,cur='IDR')=>{
  const dec=(P.CUR[cur]||P.CUR.IDR)[1],r=n=>{const f=10**dec;return Math.round(+(n*f).toPrecision(15))/f};
  const rows=(d.items||[]).map(i=>r((+i.qty||0)*(+i.price||0))),sub=r(rows.reduce((a,b)=>a+b,0));
  let disc=d.discType==='nominal'?+d.disc||0:sub*Math.min(100,+d.disc||0)/100;disc=r(Math.max(0,Math.min(sub,disc)));
  const tax=d.taxOn?r((sub-disc)*Math.max(0,+d.tax||0)/100):0,fee=r(Math.max(0,+d.fee||0));
  return {rows,sub,disc,tax,fee,total:r(sub-disc+tax+fee)}};
const rgb=h=>{h=/^#[0-9a-f]{6}$/i.test(h)?h:'#4F46E5';return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16))};
const mix=P.mix=(a,b,t)=>{a=rgb(a);b=rgb(b);return '#'+a.map((v,i)=>Math.round(v+(b[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const lum=h=>{const [r,g,b]=rgb(h).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
P.on=h=>lum(h)>.36?'#0F172A':'#FFFFFF';
/* aksen yang aman dibaca sebagai teks di atas putih */
P.readable=h=>{let i=0;while(lum(h)>.18&&i++<14)h=mix(h,'#0F172A',.12);return h};
P.SIZES={A4:[595.28,841.89],F4:[609.45,935.43],Letter:[612,792],A5:[419.53,595.28],A5L:[595.28,419.53],A4L:[841.89,595.28]};

/* ---------- Kanvas dokumen ---------- */
class Doc{
  constructor(o){Object.assign(this,{W:595.28,H:841.89,m:46,mb:52,font:'jakarta',hf:null,accent:'#4F46E5',ink:'#0F172A',body:'#334155',mute:'#64748B',line:'#DCE3EC'},o);
    this.pages=[[]];this.y=this.m;this.oy=0;this.at=this.readable=P.readable(this.accent);this.on=P.on(this.accent);this.tint=mix(this.accent,'#FFFFFF',.92);this.tint2=mix(this.accent,'#FFFFFF',.8)}
  get iw(){return this.W-2*this.m}
  push(o){this.pages[this.pages.length-1].push(o);return this}
  clean(s,f=this.font,w=400){const T=P.fonts[f][w].w;let o='';for(const c of String(s??'')){if(T[c]!=null)o+=c;else if(c==='\n')o+=c;else if(/\s/.test(c))o+=' ';else for(const k of c.normalize('NFKD'))if(T[k]!=null)o+=k}return o}
  width(s,z,w=400,f=this.font,ls=0){const T=P.fonts[f][w].w;let n=0,k=0;for(const c of s){n+=T[c]||0;k++}return n*z+ls*k}
  wrap(s,w,z,b=400,f=this.font){const out=[];
    for(const par of this.clean(s,f,b).split('\n')){let l='';
      for(let word of par.split(' ')){
        const t=l?l+' '+word:word;if(this.width(t,z,b,f)<=w){l=t;continue}
        if(l)out.push(l);
        while(this.width(word,z,b,f)>w&&word.length>1){let i=1;while(i<word.length&&this.width(word.slice(0,i+1),z,b,f)<=w)i++;out.push(word.slice(0,i));word=word.slice(i)}
        l=word}
      out.push(l)}
    return out.map(l=>l.replace(/\s+•\s*$/,''))}
  text(s,x,y,o={}){const f=o.f||this.font,b=o.b||400,z=o.z||9.5,ls=o.ls||0;s=this.clean(s,f,b);if(!s.trim())return this;
    if(o.a){const w=this.width(s,z,b,f,ls)-ls;x-=o.a==='r'?w:w/2}
    return this.push({t:'t',s,x,y:y+this.oy,z,b,f,c:o.c||this.body,ls})}
  /* teks satu baris yang mengecil bila terlalu panjang */
  fit(s,x,y,w,o){let z=o.z;const f=o.f||this.font;while(z>7&&this.width(this.clean(s,f,o.b||400),z,o.b||400,f,o.ls||0)>w)z-=.5;this.text(s,x,y,{...o,z});return z}
  rect(x,y,w,h,o={}){return this.push({t:'r',x,y:y+this.oy,w,h,fill:o.fill,st:o.st,sw:o.sw||.7,r:o.r||0})}
  ln(x1,y1,x2,y2,c=this.line,sw=.7,dash){return this.push({t:'l',x1,y1:y1+this.oy,x2,y2:y2+this.oy,c,sw,dash})}
  tri(p,fill){return this.push({t:'p',p:p.map((v,i)=>i%2?v+this.oy:v),fill})}
  circ(x,y,r,fill,st,sw=1){return this.push({t:'c',x,y:y+this.oy,r,fill,st,sw})}
  img(i,x,y,w,h){return this.push({t:'i',src:i.src,x,y:y+this.oy,w,h})}
  /* paragraf tetap (tanpa pindah halaman); mengembalikan y berikutnya (batas atas) */
  par(s,x,y,w,o={}){const z=o.z||9.5,lh=o.lh||z*1.5;let L=this.wrap(s,w,z,o.b||400,o.f||this.font);if(o.max&&L.length>o.max)L=L.slice(0,o.max);
    L.forEach(l=>{this.text(l,o.a==='r'?x+w:o.a==='c'?x+w/2:x,y+z*.95,o);y+=lh});return y}
  /* paragraf mengalir, pindah halaman bila perlu */
  flow(s,o={}){const z=o.z||10,lh=o.lh||z*1.6,x=o.x??this.m,w=o.w??this.iw;if(!String(s||'').trim())return this;
    const L=this.wrap(s,w,z,o.b||400,o.f||this.font);
    L.forEach((l,i)=>{if(i===0&&L.length>1)this.need(lh*2);this.need(lh);this.text(l,o.a==='c'?x+w/2:x,this.y+z*.95,o);this.y+=l.trim()?lh:lh*.6});return this}
  need(h){if(this.y+h>this.H-this.mb&&!this.fixed){this.page();return true}}
  page(){this.pages.push([]);this.y=this.m;this.onPage&&this.onPage(this)}
  /* Logo: gambar unggahan, atau tanda contoh Studio Karya Nusantara */
  logo(l,x,y,h,o={}){if(!l)return 0;const scale=l.src?Math.min(h/l.h,(o.mw||h*3.2)/l.w):1,w=l.src?l.w*scale:h,hh=l.src?l.h*scale:h;
    x=o.a==='r'?x-w:o.a==='c'?x-w/2:x;
    if(l.src){if(o.plate)this.rect(x-6,y-6,w+12,hh+12,{fill:'#FFFFFF',r:6});this.img(l,x,y+(h-hh)/2*(o.plate?0:1),w,hh)}
    else{const c=o.inv?this.on:this.accent,k=o.inv?this.accent:'#FFFFFF';const R=(a,b,p,q,f=k,r=0)=>this.rect(x+h*a,y+h*b,h*p,h*q,{fill:f,r:h*r}),T=(...p)=>this.tri(p.map((v,i)=>(i%2?y:x)+h*v),k),O=(a,b,r,f=k)=>this.circ(x+h*a,y+h*b,h*r,f);
      if(l.sample===2){R(0,0,1,1,c,.1);R(.2,.52,.27,.27);R(.53,.52,.27,.27);R(.365,.19,.27,.27)}
      else if(l.sample===3){O(.5,.5,.5,c);O(.5,.52,.3);O(.5,.4,.3,c);O(.5,.3,.09)}
      else if(l.sample===4){R(0,0,1,1,c,.22);T(.2,.3,.47,.4,.2,.72);T(.47,.4,.47,.82,.2,.72);T(.8,.3,.53,.4,.8,.72);T(.53,.4,.53,.82,.8,.72);O(.5,.24,.08)}
      else if(l.sample===5){O(.5,.5,.5,c);O(.5,.62,.17);for(const a of [-72,-36,0,36,72]){const q=a*Math.PI/180,s=Math.sin(q),m=Math.cos(q);T(.5+s*.24-m*.05,.62-m*.24-s*.05,.5+s*.24+m*.05,.62-m*.24+s*.05,.5+s*.42,.62-m*.42)}}
      else{R(0,0,1,1,c,.22);T(.24,.76,.24,.24,.5,.5);T(.76,.24,.76,.76,.5,.5);O(.5,.26,.075)}}
    return w}
  table({x=this.m,w=this.iw,cols,rows,kind='line',z=9.5,py=8}){
    const lh=z*1.45,sum=cols.reduce((a,c)=>a+c.w,0),cw=cols.map(c=>c.w/sum*w),xs=[];cw.reduce((a,c,i)=>(xs[i]=a,a+c),x);
    const last=cols.length-1,open=kind==='line',pl=i=>open&&i===0?0:7,pr=i=>open&&i===last?0:7;
    const hl=cols.map((c,i)=>this.wrap(c.l,cw[i]-pl(i)-pr(i),z-.4,700)),hh=Math.max(...hl.map(l=>l.length))*lh+py*1.7;
    const put=(l,i,y,o)=>this.text(l,cols[i].a==='r'?xs[i]+cw[i]-pr(i):cols[i].a==='c'?xs[i]+cw[i]/2:xs[i]+pl(i),y,{...o,a:cols[i].a});
    const head=()=>{const y=this.y;let c=this.ink;
      if(kind==='fill'){this.rect(x,y,w,hh,{fill:this.accent});c=this.on}
      if(kind==='soft'){this.rect(x,y,w,hh,{fill:this.tint2,r:5});c=P.readable(mix(this.accent,'#0F172A',.35))}
      if(kind==='grid')cols.forEach((_,i)=>this.rect(xs[i],y,cw[i],hh,{fill:this.tint,st:mix(this.ink,'#FFFFFF',.45)}));
      if(open){this.ln(x,y,x+w,y,this.ink,1.1);this.ln(x,y+hh,x+w,y+hh,this.line,.8)}
      hl.forEach((L,i)=>L.forEach((l,j)=>put(l,i,y+py*.85+lh*j+z*.98,{z:z-.4,b:700,c})));this.y+=hh};
    const R=rows.map(r=>r.map((cell,i)=>(Array.isArray(cell)?cell:[cell]).filter(c=>c!==''&&c!=null).flatMap((c,k)=>{const o=typeof c==='object'?c:{s:c};return this.wrap(o.s,cw[i]-pl(i)-pr(i),o.z||z,o.b||400).map(s=>({s,z:o.z||z,b:o.b,c:o.c||(k?this.mute:this.body)}))})));
    const height=n=>n*lh+py*2;
    if(R.length&&this.y+hh+Math.min(height(Math.max(1,...R[0].map(l=>l.length))),150)>this.H-this.mb)this.page();
    head();
    R.forEach((cells,ri)=>{let from=0;const total=Math.max(1,...cells.map(l=>l.length));
      while(from<total){let room=this.H-this.mb-this.y,left=total-from,n=left;
        if(height(left)>room){const fits=Math.floor((room-py*2)/lh);if(fits<3||height(left)<220){this.page();head();room=this.H-this.mb-this.y}n=Math.max(1,Math.min(left,Math.floor((room-py*2)/lh)))}
        const h=height(n),y=this.y;
        if(kind==='grid')cols.forEach((_,i)=>this.rect(xs[i],y,cw[i],h,{st:mix(this.ink,'#FFFFFF',.45)}));
        else if((kind==='soft')&&ri%2)this.rect(x,y,w,h,{fill:'#F6F8FB',r:3});
        cells.forEach((L,i)=>L.slice(from,from+n).forEach((l,j)=>put(l.s,i,y+py+lh*j+z*.95,l)));
        if(kind==='line'||kind==='fill')this.ln(x,y+h,x+w,y+h,this.line,.7);
        this.y+=h;from+=n;if(from<total){this.page();head()}}});
    return this}
  finish(){const n=this.pages.length;if((n>1||this.foot)&&!this.noNum)this.pages.forEach((p,i)=>{const s=`Halaman ${i+1} dari ${n}`;if(this.foot){p.push({t:'l',x1:this.m,y1:this.H-38,x2:this.W-this.m,y2:this.H-38,c:this.line,sw:.7});let f=this.clean(this.foot);while(f.length>4&&this.width(f,8)>this.iw-90)f=f.slice(0,-2);p.push({t:'t',s:f,x:this.m,y:this.H-24,z:8,b:400,f:this.font,c:this.mute,ls:0})}p.push({t:'t',s,x:this.W-this.m-this.width(s,8),y:this.H-24,z:8,b:400,f:this.font,c:this.numC||this.mute,ls:0})});return this}
}
P.Doc=Doc;

/* ---------- Render SVG ---------- */
const esc=P.esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const N=n=>+n.toFixed(2);
P.svg=(d,i=0)=>{let o='';
  for(const p of d.pages[i])switch(p.t){
    case 't':o+=`<text x="${N(p.x)}" y="${N(p.y)}" font-size="${p.z}" font-family="doc-${p.f}" fill="${p.c}"${p.b===700?' font-weight="700"':''}${p.ls?` letter-spacing="${p.ls}"`:''}>${esc(p.s)}</text>`;break;
    case 'r':o+=`<rect x="${N(p.x)}" y="${N(p.y)}" width="${N(p.w)}" height="${N(p.h)}"${p.r?` rx="${p.r}"`:''} fill="${p.fill||'none'}"${p.st?` stroke="${p.st}" stroke-width="${p.sw}"`:''}/>`;break;
    case 'l':o+=`<line x1="${N(p.x1)}" y1="${N(p.y1)}" x2="${N(p.x2)}" y2="${N(p.y2)}" stroke="${p.c}" stroke-width="${p.sw}"${p.dash?` stroke-dasharray="${p.dash}"`:''}/>`;break;
    case 'p':o+=`<polygon points="${p.p.map(N).join(' ')}" fill="${p.fill}"/>`;break;
    case 'c':o+=`<circle cx="${N(p.x)}" cy="${N(p.y)}" r="${N(p.r)}" fill="${p.fill||'none'}"${p.st?` stroke="${p.st}" stroke-width="${p.sw}"`:''}/>`;break;
    case 'i':o+=`<image href="${esc(p.src)}" x="${N(p.x)}" y="${N(p.y)}" width="${N(p.w)}" height="${N(p.h)}" preserveAspectRatio="none"/>`}
  return `<svg class="page" viewBox="0 0 ${N(d.W)} ${N(d.H)}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${o}</svg>`};

/* ---------- Render PDF ---------- */
let lib;
P.loadPdf=()=>lib=lib||new Promise((ok,no)=>{if(window.jspdf)return ok(window.jspdf);const s=document.createElement('script');s.src='vendor/jspdf.umd.min.js';s.onload=()=>ok(window.jspdf);s.onerror=()=>{lib=null;s.remove();no(new Error('Pustaka PDF gagal dimuat'))};document.head.append(s)});
P.pdf=async(d,title)=>{const {jsPDF}=await P.loadPdf(),or=d.W>d.H?'l':'p',pdf=new jsPDF({unit:'pt',format:[d.W,d.H],orientation:or,compress:true}),used={};
  pdf.setProperties({title,creator:'Praktisin'});
  for(const p of d.pages.flat())if(p.t==='t')used[p.f+'-'+p.b]=[p.f,p.b];
  /* Nama PDF subset Lora/Playfair: Praktisin Serif/Display (Reserved Font Name OFL). */
  const PN=f=>({lora:'PraktisinSerif',playfair:'PraktisinDisplay'})[f]||f;
  for(const k in used){const [f,b]=used[k];pdf.addFileToVFS(k+'.ttf',P.fonts[f][b].b);pdf.addFont(k+'.ttf',PN(f),b===700?'bold':'normal')}
  d.pages.forEach((ops,i)=>{if(i)pdf.addPage([d.W,d.H],or);
    for(const p of ops)switch(p.t){
      case 't':pdf.setFont(PN(p.f),p.b===700?'bold':'normal');pdf.setFontSize(p.z);pdf.setTextColor(p.c);pdf.text(p.s,p.x,p.y,{charSpace:p.ls||0});break;
      case 'r':{const m=p.fill&&p.st?'FD':p.fill?'F':'S';if(p.fill)pdf.setFillColor(p.fill);if(p.st){pdf.setDrawColor(p.st);pdf.setLineWidth(p.sw)}p.r?pdf.roundedRect(p.x,p.y,p.w,p.h,p.r,p.r,m):pdf.rect(p.x,p.y,p.w,p.h,m);break}
      case 'l':pdf.setDrawColor(p.c);pdf.setLineWidth(p.sw);pdf.setLineDashPattern(p.dash?p.dash.split(' ').map(Number):[],0);pdf.line(p.x1,p.y1,p.x2,p.y2);pdf.setLineDashPattern([],0);break;
      case 'p':pdf.setFillColor(p.fill);pdf.triangle(...p.p,'F');break;
      case 'c':if(p.fill)pdf.setFillColor(p.fill);if(p.st){pdf.setDrawColor(p.st);pdf.setLineWidth(p.sw)}pdf.circle(p.x,p.y,p.r,p.fill&&p.st?'FD':p.fill?'F':'S');break;
      case 'i':pdf.addImage(p.src,p.src.startsWith('data:image/jpeg')?'JPEG':'PNG',p.x,p.y,p.w,p.h)}});
  return pdf.output('blob')};
P.loadFonts=()=>Promise.all(Object.entries(P.fonts).flatMap(([k,f])=>[400,700].map(w=>{const b=Uint8Array.from(atob(f[w].b),c=>c.charCodeAt(0)),ff=new FontFace('doc-'+k,b,{weight:String(w)});document.fonts.add(ff);return ff.load()})));
})();

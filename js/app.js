/* Praktisin — rute, tindakan global, dan awal halaman */
(function(){
const P=window.P,{$,$$}=P;
P.ready=P.loadFonts().catch(()=>{});
const views=['home','dokumen','template','info','editor'];
const show=v=>{views.forEach(n=>$('#v-'+n).hidden=n!==v);const ed=v==='editor';$('#nav').hidden=ed;$('#foot').hidden=ed;if(!ed)P.leave();$$('[data-nav]').forEach(a=>{const on=a.dataset.nav===(v==='home'?'beranda':v);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')})};
let at=null;
/* bilah bawah beranda di HP: muncul setelah hero, hilang di dekat kaki halaman */
const bar=()=>{const h=$('.hero').getBoundingClientRect(),f=$('.end-cta').getBoundingClientRect();$('#hbar').hidden=$('#v-home').hidden||h.bottom>innerHeight*.35||f.top<innerHeight};
const route=()=>{const h=location.hash.slice(1)||'beranda',id=h.startsWith('buat-')&&h.slice(5);mega(false);$$('dialog[open]').forEach(d=>d.close());let t='Praktisin generator dokumen';
  if(id&&P.doc(id)){show('editor');P.edit(id);t='Buat '+P.doc(id).short}
  else if(h==='dokumen'||h.startsWith('dokumen-')){show('dokumen');const c=h.slice(8);P.dir(P.CATS.some(x=>x[0]===c)?c:'');t='Semua generator dokumen'}
  else if(h==='template'){show('template');P.gallery();t='Template dokumen'}
  else if(P.isInfo(h)){show('info');P.info(h);t=$('#v-info h1').textContent}
  else{show('home');P.hero();const s=['cara-kerja','faq'].includes(h)&&document.getElementById(h);document.title=t;if(s){s.scrollIntoView();at=h;return}}
  document.title=t==='Praktisin generator dokumen'?t:t+' di Praktisin';scrollTo(0,0);if(at!==null&&at!==h)$('#utama').focus({preventScroll:true});at=h;bar()};
const mega=o=>{$('#mega').hidden=!o;$('#megab').setAttribute('aria-expanded',o)};
$('#megab').onclick=()=>mega($('#mega').hidden);
addEventListener('scroll',()=>{$('#nav').classList.toggle('scrolled',scrollY>8);bar()},{passive:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#mega').hidden){mega(false);$('#megab').focus()}if((e.ctrlKey||e.metaKey)&&e.key==='s'&&P.current()){e.preventDefault();P.save()}});
const act={search:()=>{P.open('#dsearch');$('#q-dlg').focus()},menu:()=>P.open('#dnav'),pdf:()=>P.download(P.current()),'hero-pdf':()=>P.download('invoice'),save:P.save,reset:P.reset,empty:P.empty,full:P.full,tpop:P.tpop,flip:P.flip,again:P.again,goedit:P.goedit,new:P.fresh2,
  wipe:async()=>{if(await P.ask('Hapus semua draf?','Draf yang tersimpan di browser ini akan dihapus permanen. PDF yang sudah diunduh tidak terpengaruh.',[['no','Batal','out'],['ok','Hapus Semua Draf','dng']])==='ok'){P.wipe();P.drafts();P.toast('Semua draf dihapus.')}}};
document.addEventListener('click',async e=>{const t=e.target;if(!t.closest('#nav'))mega(false);
  const b=t.closest('[data-act]');if(b&&act[b.dataset.act])return act[b.dataset.act]();
  const p=t.closest('[data-prev]');if(p)return P.preview(...p.dataset.prev.split('/'));const u=t.closest('[data-use]');if(u)return P.useTpl(...u.dataset.use.split('/'));
  const q=t.closest('[data-q]');if(q){const i=$('#q-home');i.value=q.dataset.q;i.focus();i.dispatchEvent(new Event('input'));return}
  const a=t.closest('a[href^="#"]');if(!a)return;const h=a.getAttribute('href').slice(1);if(a.hasAttribute('data-skip')){e.preventDefault();return $('#utama').focus()}
  const id=P.current();if(id&&P.S[id].dirty&&h!=='buat-'+id&&!t.closest('dialog')){e.preventDefault();const r=await P.ask('Simpan draf sebelum keluar?','Perubahanmu masih ada selama tab ini terbuka, tetapi hilang jika tab ditutup.',[['stay','Lanjut Mengedit','out'],['go','Keluar Tanpa Menyimpan','out'],['save','Simpan dan Keluar','pri']]);if(r==='go'||(r==='save'&&P.save()))location.hash=h;return}
  if(h===location.hash.slice(1)){e.preventDefault();a.closest('dialog')?.close();mega(false);const s=['cara-kerja','faq'].includes(h)&&document.getElementById(h);s?s.scrollIntoView():scrollTo(0,0)}});
addEventListener('hashchange',route);
addEventListener('beforeunload',e=>{if(!window.claude?.hot&&Object.values(P.S).some(s=>s.dirty)){e.preventDefault();e.returnValue=''}});
if(P.CONFIG.email){$('#kontak-li').hidden=false;$('#kontak-a').href='mailto:'+P.CONFIG.email}
const start=d=>{if(d?.S)P.S=d.S;P.home();route()};
const hot=window.claude?.hot;hot?.snapshot?.(()=>({S:P.S}));hot?.ready?hot.ready(start):start(hot?.data);
})();

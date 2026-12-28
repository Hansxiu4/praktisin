/* Seberapa besar tiap gambar tampil di halaman, dibaca dari isi halaman tanpa mengubahnya. */
export type M = [number, number, number, number, number, number];
export const SATU: M = [1, 0, 0, 1, 0, 0];
/** Terapkan `a` lalu `b`. */
export const kali = (a: M, b: M): M => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];

/** Panggil `gambar(nama, matriks)` untuk setiap perintah Do. Teks, gambar sebaris, dan komentar dilewati dengan benar. */
export const telusuri = (isi: string, awal: M, gambar: (nama: string, m: M) => void): void => {
  const T = /[\0\t\n\f\r ]+|%[^\r\n]*|\/([^\0\t\n\f\r ()<>[\]{}/%]*)|([+-]?(?:\d+\.?\d*|\.\d+))(?=[\0\t\n\f\r ()<>[\]{}/%]|$)|<<|>>|<[^>]*>|[[\]{}]|[^\0\t\n\f\r ()<>[\]{}/%]+|[()<>]/y;
  const tumpuk: M[] = [];
  let m = awal, angka: number[] = [], nama = '', p = 0;
  while (p < isi.length) {
    if (isi[p] === '(') { // teks: tanda kurung bersarang dan yang didahului garis miring terbalik
      let d = 0;
      do { const c = isi[p]; if (c === '\\') p++; else if (c === '(') d++; else if (c === ')') d--; p++; } while (d && p < isi.length);
      continue;
    }
    T.lastIndex = p;
    const h = T.exec(isi);
    if (!h) return;
    p = T.lastIndex;
    if (h[1] !== undefined) { nama = h[1].replace(/#([0-9a-f]{2})/gi, (_, x) => String.fromCharCode(parseInt(x, 16))); continue; }
    if (h[2] !== undefined) { angka.push(+h[2]); continue; }
    const k = h[0];
    if (/^[\0\t\n\f\r %<>[\]{}]/.test(k)) continue;
    if (k === 'q') tumpuk.push(m);
    else if (k === 'Q') m = tumpuk.pop() ?? m;
    else if (k === 'cm' && angka.length >= 6) m = kali(angka.slice(-6) as M, m);
    else if (k === 'Do' && nama) gambar(nama, m);
    else if (k === 'ID') { const e = /[\0\t\n\f\r ]EI(?=[\0\t\n\f\r ]|$)/g; e.lastIndex = p; p = e.exec(isi) ? e.lastIndex : isi.length; }
    angka = [];
    nama = '';
  }
};

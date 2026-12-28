/* Hasil video ditulis bertahap menjadi potongan Blob. Browser boleh menaruh Blob besar di berkas sementaranya sendiri, sehingga
   memori tidak sebesar hasilnya, dan tidak ada yang tertinggal di penyimpanan situs. */
export class Penampung {
  private bagian: Blob[] = [];
  panjang = 0;
  tulis(posisi: number, data: Uint8Array<ArrayBuffer>) {
    const b = new Blob([data]);
    if (posisi === this.panjang) this.bagian.push(b);
    else { // header ditulis ulang di akhir, setelah panjang isinya diketahui
      const a = new Blob(this.bagian);
      if (posisi > a.size) throw new RangeError('celah');
      this.bagian = [a.slice(0, posisi), b, a.slice(posisi + data.length)];
    }
    this.panjang = Math.max(this.panjang, posisi + data.length);
  }
  blob = (type: string) => new Blob(this.bagian, { type });
}

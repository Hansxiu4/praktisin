"""Membuat ulang PDF bersandi di folder ini: pip install pikepdf && python buat.py
Sandi pembuka "rahasia", sandi pemilik "pemilik". Dibuat dengan qpdf agar tidak bergantung pada pustaka yang diuji."""
import os
import pikepdf
from pikepdf import Dictionary, Encryption, Name, Permissions, Stream, String

DI = os.path.dirname(os.path.abspath(__file__))
SEMUA = Permissions(modify_assembly=True)


def dasar(metadata=False):
    p = pikepdf.new()
    if metadata:
        p.Root.Metadata = Stream(p, b"<x:xmpmeta xmlns:x='adobe:ns:meta/'><rdf:RDF xmlns:rdf='http://www.w3.org/1999/02/22-rdf-syntax-ns#'/></x:xmpmeta>", Type=Name.Metadata, Subtype=Name.XML)
    for i in (1, 2):
        h = p.add_blank_page(page_size=(300, 400))
        h.obj.Resources = Dictionary(Font=Dictionary(F1=Dictionary(Type=Name.Font, Subtype=Name.Type1, BaseFont=Name.Helvetica)))
        h.obj.Contents = p.make_stream(b"BT /F1 24 Tf 60 200 Td (Kunci %d) Tj ET" % i)
    # tanda kurung, garis miring terbalik, dan UTF-16 yang memuat byte 0x28 menguji penulisan ulang string sesudah sandi dibuka
    p.pages[0].obj.Annots = p.make_indirect(pikepdf.Array([p.make_indirect(Dictionary(
        Type=Name.Annot, Subtype=Name.Link, Rect=[20, 20, 200, 50], Border=[0, 0, 0],
        A=Dictionary(S=Name.URI, URI=String("https://contoh.test/a(b\\c")))), p.make_indirect(Dictionary(
        Type=Name.Annot, Subtype=Name.Text, Rect=[250, 350, 270, 370], Contents=String("\u2028 catatan \u0128")))]))
    return p


def simpan(nama, objek=False, xmp=False, **k):
    dasar(xmp).save(os.path.join(DI, nama), encryption=Encryption(**k), object_stream_mode=pikepdf.ObjectStreamMode.generate if objek else pikepdf.ObjectStreamMode.disable,
                 deterministic_id=False, static_id=True)


U = dict(user="rahasia", owner="pemilik")
simpan("rc4-40.pdf", **U, R=2, aes=False, metadata=False, allow=SEMUA)
simpan("rc4-128.pdf", **U, R=3, aes=False, metadata=False, allow=SEMUA)
simpan("aes-128.pdf", **U, R=4, allow=SEMUA)
simpan("aes-256.pdf", True, **U, R=6, allow=SEMUA)
# metadata dibiarkan terbuka, dan tabel xref berupa aliran: keduanya tidak dikunci walau file lainnya dikunci
simpan("rc4-128-padat.pdf", True, True, **U, R=3, aes=False, metadata=False, allow=SEMUA)
simpan("aes-128-padat.pdf", True, True, **U, R=4, metadata=False, allow=SEMUA)
simpan("aes-256-padat.pdf", True, True, **U, R=6, metadata=False, allow=SEMUA)
TANPA_UBAH = Permissions(modify_other=False, modify_assembly=False, extract=False)
simpan("batas-tanpa-sandi.pdf", True, user="", owner="pemilik", R=6, allow=TANPA_UBAH)
simpan("batas-rc4.pdf", **U, R=3, aes=False, metadata=False, allow=TANPA_UBAH)
simpan("batas-aes-256.pdf", True, **U, R=6, allow=TANPA_UBAH)
simpan("bebas-tanpa-sandi.pdf", user="", owner="pemilik", R=4, allow=SEMUA)

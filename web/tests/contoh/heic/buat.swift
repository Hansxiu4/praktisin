/* Membuat contoh HEIC untuk uji (macOS): swift tests/contoh/heic/buat.swift tests/contoh/heic
   Gambarnya empat bidang warna (kiri atas merah, kanan atas hijau, kiri bawah biru, kanan bawah kuning), tanpa foto sungguhan.
   Argumen kedua "besar" membuat 20 foto 12 MP untuk pengukuran; hasilnya jangan disimpan di repo. */
import CoreGraphics
import CoreImage
import Foundation
import ImageIO

let folder = URL(fileURLWithPath: CommandLine.arguments[1])

func gambar(_ w: Int, _ h: Int, _ ruang: CFString, alfa: Bool = false, derau: Bool = false) -> CGImage {
  var d = [UInt8](repeating: 255, count: w * h * 4)
  var s: UInt32 = 7
  for y in 0..<h { for x in 0..<w {
    let c: [UInt8] = y < h / 2 ? (x < w / 2 ? [220, 30, 30] : [30, 170, 60]) : x < w / 2 ? [30, 60, 200] : [235, 200, 40]
    let i = (y * w + x) * 4
    var n = 0
    if derau { s = s &* 1103515245 &+ 12345; n = Int((s >> 16) % 25) - 12 + Int(20 * sin(Double(x) / 37) * cos(Double(y) / 29)) }
    for k in 0..<3 { d[i + k] = UInt8(max(0, min(255, Int(c[k]) + n))) }
    if alfa && x < w / 4 { d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; d[i + 3] = 0 }
  } }
  let info = CGBitmapInfo(rawValue: (alfa ? CGImageAlphaInfo.premultipliedLast : CGImageAlphaInfo.noneSkipLast).rawValue)
  return CGImage(width: w, height: h, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: w * 4, space: CGColorSpace(name: ruang)!, bitmapInfo: info,
    provider: CGDataProvider(data: Data(d) as CFData)!, decode: nil, shouldInterpolate: false, intent: .defaultIntent)!
}

func tulis(_ nama: String, _ g: CGImage, arah: Int = 1, mutu: Double = 0.95) {
  let t = CGImageDestinationCreateWithURL(folder.appendingPathComponent(nama) as CFURL, "public.heic" as CFString, 1, nil)!
  let sifat: [CFString: Any] = [
    kCGImagePropertyOrientation: arah, kCGImageDestinationLossyCompressionQuality: mutu,
    kCGImagePropertyTIFFDictionary: [kCGImagePropertyTIFFMake: "ALAT-RAHASIA", kCGImagePropertyTIFFModel: "MODEL-RAHASIA"],
    kCGImagePropertyGPSDictionary: [kCGImagePropertyGPSLatitude: 6.2, kCGImagePropertyGPSLatitudeRef: "S", kCGImagePropertyGPSLongitude: 106.8, kCGImagePropertyGPSLongitudeRef: "E"],
  ]
  CGImageDestinationAddImage(t, g, sifat as CFDictionary)
  if !CGImageDestinationFinalize(t) { fatalError(nama) }
}

if CommandLine.arguments.count > 2 {
  let g = gambar(4032, 3024, CGColorSpace.displayP3, derau: true)
  for i in 1...20 { tulis("foto-\(i).heic", g, arah: i % 2 == 0 ? 6 : 1, mutu: 0.8) }
  exit(0)
}
for o in 1...8 { tulis("arah-\(o).heic", gambar(96, 64, CGColorSpace.sRGB), arah: o) }
tulis("p3.heic", gambar(96, 64, CGColorSpace.displayP3))
tulis("alfa.heic", gambar(96, 64, CGColorSpace.sRGB, alfa: true))
tulis("petak.heic", gambar(1300, 900, CGColorSpace.sRGB), arah: 6, mutu: 0.5)
let ci = CIImage(cgImage: gambar(96, 64, CGColorSpace.displayP3))
try! CIContext().writeHEIF10Representation(of: ci, to: folder.appendingPathComponent("sepuluh-bit.heic"), colorSpace: CGColorSpace(name: CGColorSpace.displayP3)!, options: [:])
try! CIContext().writeHEIF10Representation(of: ci, to: folder.appendingPathComponent("hdr.heic"), colorSpace: CGColorSpace(name: CGColorSpace.itur_2100_PQ)!, options: [:])

import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers
// Render original PDF/Illustrator PDF-compatible art, without changing its drawing.
// Optional explicit page and transparent-canvas bounding rectangle in PDF coordinates.
let args=CommandLine.arguments
let input=URL(fileURLWithPath: args[1]);let out=URL(fileURLWithPath: args[2]);
let pageNumber=args.count>=4 ? Int(args[3])! : 1
guard let doc=CGPDFDocument(input as CFURL),let page=doc.page(at: pageNumber) else { fatalError("Not a PDF-compatible artwork or invalid page") }
let box=args.count==8 ? CGRect(x:Double(args[4])!,y:Double(args[5])!,width:Double(args[6])!,height:Double(args[7])!) : page.getBoxRect(.cropBox)
let scale=1024/max(box.width,box.height)
let w=Int(ceil(scale*box.width));let h=Int(ceil(scale*box.height))
let rgb=CGColorSpace(name: CGColorSpace.sRGB)!
let ctx=CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:0,space:rgb,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
ctx.clear(CGRect(x:0,y:0,width:w,height:h));ctx.setShouldAntialias(true)
ctx.scaleBy(x:scale,y:scale);ctx.translateBy(x:-box.minX,y:-box.minY);ctx.drawPDFPage(page)
let dest=CGImageDestinationCreateWithURL(out as CFURL,UTType.png.identifier as CFString,1,nil)!
CGImageDestinationAddImage(dest,ctx.makeImage()!,nil);precondition(CGImageDestinationFinalize(dest))
print("Rendered exact original vector page \(pageNumber)/\(doc.numberOfPages) cropbox \(box) as \(w)x\(h)")

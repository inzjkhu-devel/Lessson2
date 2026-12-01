import {PDFDocument,PageSizes,rgb} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
export async function reportPdf(rows:string[][]) {
 const response=await fetch('./fonts/NotoSans-Regular.ttf');
 if(!response.ok)throw Error('Report font unavailable');
 const doc=await PDFDocument.create();
 doc.registerFontkit(fontkit);
 const font=await doc.embedFont(await response.arrayBuffer(),{subset:true});
 doc.setTitle('LessonRecovery');
 const [width,height]=PageSizes.A4;
 const margin=45;
 const bodyWidth=width-margin*2;
 let page=doc.addPage(PageSizes.A4);
 let y=height-margin;
 function write(line:string,size:number,color=rgb(.10,.15,.26)){
   if(y<margin){page=doc.addPage(PageSizes.A4);y=height-margin;}
   page.drawText(line,{x:margin,y,font,size,color});
   y-=size*1.55;
 }
 function wrap(text:string,size:number){
   const lines=[];
   let line='';
   for(const char of text){
     if(line&&font.widthOfTextAtSize(line+char,size)>bodyWidth){lines.push(line.trim());line='';}
     line+=char;
   }
   if(line.trim())lines.push(line.trim());
   return lines;
 }
 write('LessonRecovery',23,rgb(.21,.34,.87));
 y-=9;
 for(const [index,row] of rows.entries()){
   const value=row.join('  ·  ').replace(/\s+/g,' ').trim();
   const size=index===0?15:10;
   for(const line of wrap(value,size))write(line,size);
   y-=index===0?8:4;
 }
 const bytes=await doc.save();
 return new Blob([new Uint8Array(bytes)],{type:'application/pdf'});
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PDFDocument} from 'pdf-lib';
import {reportPdf} from '../lib/pdf.ts';
test('PDF embeds the Kazakh typeface and spans several pages',async context=>{
 const font=await readFile(new URL('../public/fonts/NotoSans-Regular.ttf',import.meta.url));
 context.mock.method(globalThis,'fetch',async()=>new Response(font));
 const content=Array.from({length:80},()=>['Әр сабақ маңызды','Ә Ғ Қ Ң Ө Ұ Ү Һ І']);
 const pdf=await reportPdf(content);
 assert.equal(pdf.type,'application/pdf');
 const doc=await PDFDocument.load(await pdf.arrayBuffer());
 assert.equal(doc.getTitle(),'LessonRecovery');
 assert.ok(doc.getPageCount()>1);
});
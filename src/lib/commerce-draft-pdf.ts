// Narrow, dependency-free PDF renderer for staff draft documents, not statutory invoices.
// Standard PDF Helvetica is ASCII; non-ASCII characters are shown as explicit code points.
const safe=(s:string)=>Array.from(s).map(c=>{const n=c.codePointAt(0)!;return n>=32&&n<=126?c:'[U+'+n.toString(16).toUpperCase()+']'}).join('')
const literal=(s:string)=>s.replaceAll('\\','\\\\').replaceAll('(','\\(').replaceAll(')','\\)')
export function draftPdf(lines:string[]){
 const rows=lines.flatMap(line=>{const s=safe(line);return s.match(/.{1,83}/g)??['']})
 const chunks:string[][]=[]
 for(let i=0;i<rows.length;i+=43)chunks.push(rows.slice(i,i+43))
 if(!chunks.length)chunks.push([])
 const objects:string[]=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
 const kids:number[]=[]
 for(const [index,chunk] of chunks.entries()){
  const page=objects.length+1,stream=page+1
  kids.push(page)
  const commands='0.73 0.55 0.18 rg 40 790 515 5 re f\n0 0 0 rg\nBT /F1 20 Tf 40 765 Td (EvoLeveX) Tj ET\nBT /F1 12 Tf 40 740 Td (DRAFT - NOT A TAX INVOICE OR CREDIT NOTE) Tj ET\nBT /F1 10 Tf 40 710 Td 15 TL\n'+chunk.map(t=>'('+literal(t)+') Tj T*').join('\n')+'\nET\nBT /F1 9 Tf 40 35 Td (Staff review only - page '+(index+1)+' of '+chunks.length+') Tj ET\n'
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents '+stream+' 0 R >>','<< /Length '+Buffer.byteLength(commands)+' >>\nstream\n'+commands+'endstream')
 }
 objects[1]='<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.map(n=>n+' 0 R').join(' ')+'] >>'
 let output='%PDF-1.4\n'
 const offsets=[0]
 for(let i=0;i<objects.length;i++){offsets.push(Buffer.byteLength(output));output+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n'}
 const xref=Buffer.byteLength(output)
 output+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n'
 return Buffer.from(output,'ascii')
}

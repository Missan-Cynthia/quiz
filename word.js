async function word(buffer){
 const view=new DataView(buffer),u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true)
 let end=buffer.byteLength-22
 while(end>=0&&u32(end)!==0x06054b50)end--
 if(end<0)throw Error('不是有效的 Word 文件')
 const decode=b=>new TextDecoder().decode(b)
 for(let i=0,p=u32(end+16);i<u16(end+10);i++){
   const name=decode(buffer.slice(p+46,p+46+u16(p+28)))
   if(name==='word/document.xml'){
     const offset=u32(p+42),start=offset+30+u16(offset+26)+u16(offset+28)
     const data=buffer.slice(start,start+u32(p+20))
     if(u32(p+24)>64000000)throw Error('文件內容過大')
     const xml=u16(p+10)===0?decode(data):await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()
     const doc=new DOMParser().parseFromString(xml,'application/xml')
     const values=Array.from(doc.getElementsByTagNameNS('*','p'),p=>{
       let line=''
       for(const el of p.getElementsByTagName('*')){
         if(el.localName==='t')line+=el.textContent
         if(el.localName==='tab')line+=' '
         if(el.localName==='br')line+='\n'
       }
       return line
     })
     if(!values.join('').trim())throw Error('找不到可讀取的文字')
     return values.join('\n')
   }
   p+=46+u16(p+28)+u16(p+30)+u16(p+32)
 }
 throw Error('找不到 Word 主文件')
}

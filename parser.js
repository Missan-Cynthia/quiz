const Quiz = (() => {
// Fold full-width punctuation without changing mathematical superscripts or units.
const fold = s => s.replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248))
const clean = s => fold(s).replace(/\*\*|__|\x60/g,'').replace(/^[\s>#•*]+/,'').replace(/^-(?:\s+|--+$)/,'').trim()
const section = /^[【[]?(?:參考答案|正確答案|解答|答案|Answers?|Answer Key)(?:區|彙整|總表|與解析|及解析)?[】\]]?\s*:?\s*$/i
const number = /^(?:第\s*(\d+)\s*題|Q\s*(\d+)|(\d+)(?=[.、):]|\s|$))\s*[.、):]?\s*/i
const label = /^(?:[✅💡📌✔️\s]*)[\[【(]?\s*(正確答案|參考答案|答案|Answer|解答|答案解析|解析|詳解|Explanation|知識領域|領域|科目|Domain|難度|Difficulty|題型|題目類型|Type|題目|Question)(?=[\s:】\])]|$)[】\])]?\s*:?\s*/iu
const yn = new Map('是 對 正確 真 true t o ○ 〇 √ ✓ 否 錯 錯誤 假 false f x × ✗'.split(' ').map((x,i)=>[x,i<10?'是':'否']))
function decode(s,options){
 let a=clean(s).replace(/[。.]$/,'').trim()
 if(yn.has(a.toLowerCase())){
   const v=yn.get(a.toLowerCase())
   if(!Object.keys(options).length)return v
   const keys=Object.keys(options).filter(k=>yn.get(options[k].toLowerCase())===v)
   if(keys.length===1)return keys[0]
 }
 a=a.toUpperCase().replace(/[\s,、，;和及與&/()[\]【】]/g,'')
 return /^[A-H]+$/.test(a)?[...new Set(a)].sort().join(''):''
}
// Word list numbers may be absent from paragraph text. Only use positions
// for a complete list paired with consecutive, unique question numbers.
function splitSections(lines){
 const title=s=>clean(s).replace(/^(?:[一二三四五六七八九十]+|\d+)[、.]\s*/,'')
 const a=lines.findIndex(s=>/^(?:共?\s*\d+\s*題\s*)?(?:選擇題|單選題|參考|正確)?答案(?:區|總表)?\s*:?$/.test(title(s)))
 if(a<1)return
 const d=lines.findIndex((s,i)=>i>a&&/^(?:共?\s*\d+\s*題\s*)?(?:完整)?(?:詳解|解析)(?:區)?(?:\s*\(.*\))?:?$/.test(title(s)))
 if(d<0)return
 const domains=[],body=[]
 let header=''
 for(const line of lines.slice(0,a)){
   const s=title(line)
   const range=s.match(/^(.+?)\s*\(第\s*(\d+)\s*[~至–—-]\s*(\d+)\s*題\)$/)
   if(range){domains.push({name:range[1],start:+range[2],end:+range[3]});continue}
   if(!body.length&&/試題|測驗|題庫/.test(s)&&!number.test(clean(line))){
     header=s.match(/單選題|複選題|是非題/)?.[0]||''
     continue
   }
   if(body.length||s)body.push(line)
 }
 const blocks=split(body.join('\n'),true)
 const byId=new Map(blocks.map(b=>[b.n,b]))
 if(!blocks.length||byId.size!==blocks.length||byId.has(undefined))return
 const unmatched=[]
 for(const b of blocks){
   b.header=b.header||header
   b.domain=domains.find(v=>v.start<=b.n&&b.n<=v.end)?.name||''
 }
 const list=lines.slice(a+1,d).filter(s=>clean(s))
 const sequential=list.length===blocks.length&&blocks.every((b,i)=>b.n===i+1)&&list.every(v=>/^[A-H是否對錯]+$/i.test(clean(v)))
 for(const [i,v] of list.entries()){
   const s=clean(v),m=s.match(number)
   const b=byId.get(sequential?i+1:m?Number(m[1]||m[2]||m[3]):null)
   if(!b){unmatched.push(v);continue}
   const choice=s.replace(number,'').replace(/^\s*[|:]*\s*(?:正確答案|答案|Answer)?\s*:?\s*/i,'')
   b.keys.push({lines:['答案：'+choice],original:v})
 }
 let key
 for(const v of lines.slice(d+1)){
   const s=clean(v)
   if(domains.some(x=>title(v)===x.name+'詳解'||title(v)===x.name+'解析')){key=null;continue}
   const m=s.match(number)
   if(m){
     const b=byId.get(Number(m[1]||m[2]||m[3]))
     key=null
     if(!b){unmatched.push(v);continue}
     const rest=s.slice(m[0].length).replace(/^\|\s*/,'')
     const answer=rest.match(/^(?:正確答案|答案|Answer)\s*:?\s*(.+)$/i)
     key={lines:answer?['答案：'+answer[1],'詳解：']:['詳解：'+rest.replace(/^(詳解|解析)\s*:\s*/,'')],original:[v]}
     b.keys.push(key)
   }else if(key){
     key.original.push(v)
     key.lines.push(v)
   }else if(s)unmatched.push(v)
 }
 if(unmatched.length)blocks.push({lines:unmatched,keys:[],error:'答案或詳解無法安全對應題號，請核對筆數'})
 return blocks
}
// Flattened Word answer grids: each range cell is followed by its answers.
function gridSections(lines){
 const headers=[]
 lines.forEach((v,i)=>{
   if(/^(?:選擇題|第\d+[–~-]\d+題)答案$/.test(clean(v))&&/^題號/.test(clean(lines[i+1]||'')))headers.push(i)
 })
 if(!headers.length)return
 const result=[]
 let start=0
 const range=/^.+\(第\d+[–~-]\d+題\)$/
 for(const h of headers){
   const d=lines.findIndex((v,i)=>i>h&&/^(?:第\d+[–~-]\d+題)?詳解$/.test(clean(v)))
   if(d<0)return
   const keys=[]
   for(let i=h+1;i<d;i++){
     const m=clean(lines[i]).match(/^(\d+)[–~-](\d+)$/)
     if(!m)continue
     const length=Number(m[2])-Number(m[1])+1
     const cells=lines.slice(i+1,i+1+length).map(clean)
     if(length<1||length>100||cells.length!==length||cells.some(c=>!/^[A-H]+$/.test(c)))throw Error('答案表欄數與題號範圍不符')
     cells.forEach((c,j)=>keys.push((Number(m[1])+j)+'. '+c))
     i+=length
   }
   if(!keys.length)return
   const body=lines.slice(start,h)
   const first=body.findIndex(v=>number.test(clean(v)))
   if(first<0)return
   const from=first&&range.test(clean(body[first-1]))?first-1:first
   const end=lines.findIndex((v,i)=>i>d&&/^(?:增補|補充)題庫/.test(clean(v)))
   const details=lines.slice(d+1,end<0?undefined:end).filter(v=>!range.test(clean(v)))
     .map(v=>clean(v).replace(/^(\d+):\s*([A-H]+)$/,'第$1題:答案 $2'))
   const section=splitSections([...body.slice(from),'答案',...keys,'詳解',...details])
   if(!section)return
   result.push(...section)
   start=end<0?lines.length:end
 }
 return result
}
function combinedSections(lines){
 const boundary=lines.findIndex(v=>/^(?:正確)?答案(?:與|及|和)(?:詳解|解析)\s*:?$/.test(clean(v)))
 if(boundary<1)return
 const heading=/^第[一二三四五六七八九十\d]+部分\s*:\s*(.+)$/
 const body=[],domains=[]
 let domain='',started=false
 for(const v of lines.slice(0,boundary)){
   const s=clean(v),h=s.match(heading)
   if(h){domain=h[1];continue}
   if(number.test(s)){started=true;domains.push(domain)}
   if(started)body.push(v)
 }
 if(!started)return
 const blocks=split(body.join('\n'),true)
 const byId=new Map(blocks.map(b=>[b.n,b]))
 if(byId.size!==blocks.length||blocks.length!==domains.length)return
 blocks.forEach((b,i)=>b.domain=domains[i])
 let key
 const unmatched=[]
 for(const v of lines.slice(boundary+1)){
   const s=clean(v)
   if(!s||heading.test(s))continue
   const m=s.match(number)
   if(m){
     const b=byId.get(Number(m[1]||m[2]||m[3]))
     key=null
     if(!b){unmatched.push(v);continue}
     const answer=s.slice(m[0].length).replace(/^(?:正確答案|答案|Answer)\s*:?\s*/i,'')
     key={original:[v],lines:['答案：'+answer,'詳解：']}
     b.keys.push(key)
   }else if(key){
     key.original.push(v)
     key.lines.push(v)
   }else if(!/^以下/.test(s))unmatched.push(v)
 }
 if(unmatched.length)blocks.push({lines:unmatched,keys:[],error:'無法對應詳解題號'})
 return blocks
}
function split(raw,bodyOnly=false){
 const lines=raw.split(/\r?\n/)
 if(!bodyOnly){
   const sections=combinedSections(lines)||gridSections(lines)||splitSections(lines)
   if(sections)return sections
 }
 const blocks=[], keys=new Map(), extra=[], seen=new Set()
 let current,tail=false,entry,header='',preface=[],heading
 function addKey(n,line){
   entry={n,lines:[line]}
   if(!keys.has(n))keys.set(n,[])
   keys.get(n).push(entry)
 }
 for(const original of lines){
   let s=clean(original)
   if(s.startsWith('|')){
     const cells=s.replace(/^\||\|$/g,'').split('|').map(x=>x.trim())
     if(/^(?:題號|No\.?|Question)$/i.test(cells[0])&&/答案|answer/i.test(cells[1])&&current){tail=true;continue}
     if(tail&&cells.every(c=>/^:?-+:?$/.test(c)))continue
     if(tail&&/^\d+$/.test(cells[0])&&cells.length>=2){
       addKey(Number(cells[0]),cells[0]+'. '+cells[1])
       if(cells[2])entry.lines.push('解析：'+cells.slice(2).join(' | '))
       entry.original=original
       continue
     }
   }
   if(!s){(entry||current)?.lines.push(original);continue}
   const h=s.match(/^[【[]?(單選題|複選題|多選題|是非題|判斷題)[】\]]?:?$/)
   if(h&&!tail){header=h[1];continue}
   if(section.test(s)&&current){tail=true;entry=null;heading=original;continue}
   let content=s.replace(/^(?:答案|Answers?|Answer Key)\s*:\s*(?=(?:Q|第)?\d+[.、:])/i,'')
   const m=content.match(number)
   const n=m&&Number(m[1]||m[2]||m[3])
   const rest=m&&content.slice(m[0].length)
   if(tail&&!entry&&(!m||!seen.has(n))&&heading&&label.test(clean(heading))){
     current.lines.push(heading)
     heading=null
     tail=false
   }
   if(m&&current&&(tail||seen.has(n)&&/^(?:答案|Answer|[A-H是否對錯√×○]|true|false|正確|錯誤)(?:[\s,、.。:A-H]|$)/i.test(rest))){
     tail=true
     const pieces=content.split(/(?:[,;、]\s*|\s+)(?=(?:Q|第)?\d+(?:題|[.、:)])\s*(?:[A-H是對錯否]|true|false)(?:[\s,;、A-H]|$))/i)
     for(const piece of pieces){
       const p=piece.match(number)
       addKey(Number(p[1]||p[2]||p[3]),pieces.length===1&&content===s?original:piece)
     }
   }else if(tail){
     if(entry)entry.lines.push(original)
     else if(current&&!label.test(s)) {current.lines.push('答案：'+original);tail=false}
     else extra.push(original)
   }else if(m){
     seen.add(n)
     current={n,header,lines:[original]}
     blocks.push(current)
   }else if(current)current.lines.push(original)
   else preface.push(original)
 }
 if(preface.length)blocks.unshift({lines:preface})
 const counts=new Map()
 for(const b of blocks)counts.set(b.n,(counts.get(b.n)||0)+1)
 for(const [n,list] of keys){
   if(counts.get(n)!==1)extra.push(...list.flatMap(x=>x.lines))
 }
 if(extra.length)blocks.push({lines:extra,error:'無法對應題號'})
 return blocks.map(b=>({...b,keys:counts.get(b.n)===1?keys.get(b.n)||[]:[]}))
}
function parse(b){
 const options={}, answers=[], fields={stem:'',explanation:'',domain:b.domain||'',difficulty:'',type:b.header||''}
 let mode='stem',error=b.error||''
 function append(v){
   if(!v)return
   if(mode==='answer'){answers.push(v);mode='after';return}
   if(mode==='after'){error='答案後有未標示的文字';return}
   if(mode.length===1)options[mode]+=(options[mode]?'\n':'')+v
   else fields[mode]+=(fields[mode]?'\n':'')+v
 }
 function read(s){
   const l=s.match(label)
   if(l){
     const k=l[1].toLowerCase()
     mode=/解析|詳解|explanation/.test(k)?'explanation':/答案|解答|answer/.test(k)?'answer':/領域|科目|domain/.test(k)?'domain':/難度|difficulty/.test(k)?'difficulty':/型|type/.test(k)?'type':'stem'
     if(mode==='type')fields.type=''
     append(s.slice(l[0].length));return
   }
   const opt=s.match(/^(?:\(([A-H])\)|([A-H])[.)、:])\s*/i)
   if(opt&&!['answer','explanation','after'].includes(mode)){
     mode=(opt[1]||opt[2]).toUpperCase()
     if(mode in options)error='選項代號重複'
     options[mode]='';append(s.slice(opt[0].length));return
   }
   append(s)
 }
 function line(s){
   if(!s)return
   const t=s.match(/^[【[(]?(單選題?|複選題?|多選題?|是非題?|判斷題|判斷(?=[】\]):]))[】\])]?\s*:?\s*/)
   if(t&&mode==='stem'){fields.type=t[1];s=s.slice(t[0].length)}
   for(const part of s.split(/\s+(?=(?:答案解析|解析|詳解|Explanation|答案|正確答案|Answer|難度|領域)\s*:)/i)){
     if(label.test(part)||['answer','after','explanation'].includes(mode))read(part)
     else for(const piece of part.split(/\s+(?=(?:\([A-H]\)|[A-H][.)、]))/))read(piece)
   }
 }
 b.lines.forEach((v,i)=>line(i===0&&b.n!=null?clean(v).replace(number,''):clean(v)))
 for(const key of b.keys){
   mode='answer'
   key.lines.forEach((v,i)=>line(i?clean(v):clean(v).replace(number,'')))
 }
 const values=answers.map(a=>decode(a,options)),answer=values[0]||''
 const letters=Object.keys(options), binary=/^[是否]$/.test(answer)
 const booleanOptions=letters.length===2&&new Set(Object.values(options).map(v=>yn.get(v.toLowerCase())).filter(Boolean)).size===2
 const type=/複|多選|multiple.response/i.test(fields.type)?'複選題':/是非|判斷|true/i.test(fields.type)?'是非題':/單選|single/i.test(fields.type)?'單選題':binary||booleanOptions?'是非題':answer.length>1?'複選題':'單選題'
 if(!fields.stem)error||='缺少題目內容'
 if(values.some(v=>!v))error||='答案格式無法確認'
 if(letters.length<2&&!(letters.length===0&&(binary||type==='是非題')))error||='選項不足或格式不明'
 if(letters.some(k=>!options[k])||(!binary&&[...answer].some(k=>!(k in options))))error||='選項空白或答案無對應選項'
 if((type!=='複選題'&&answer.length>1)||(binary&&type!=='是非題')||(type==='是非題'&&letters.length&&letters.length!==2))error||='題型與答案或選項不符'
 return {...fields,type,options,answer,n:b.n,error,conflict:new Set(values.filter(Boolean)).size>1,raw:[...b.lines,...b.keys.flatMap(k=>k.lines)].join('\n'),original:[...b.lines,...b.keys.flatMap(k=>k.original||k.lines)].join('\n')}
}
const norm=s=>fold(s).normalize('NFC').toLowerCase().replace(/\s/g,'')
function identity(q){
 const opts=Object.values(q.options).map(norm).sort()
 return JSON.stringify([norm(q.stem),opts])
}
function solution(q){
 return JSON.stringify([...q.answer].map(k=>norm(q.options[k]||k)).sort())
}
function check(rows,bank){
 const groups=new Map()
 for(const q of [...bank,...rows]){
   q.status=q.error?'invalid':q.conflict?'conflict':!q.answer?'missing':'ok'
   if(q.status!=='ok')continue
   const id=identity(q),prev=groups.get(id)
   if(!prev)groups.set(id,q)
   else if(prev.status==='conflict'||solution(prev)!==solution(q))prev.status=q.status='conflict'
   else q.status='duplicate'
 }
 for(const q of rows)if(q.status==='duplicate'&&groups.get(identity(q)).status==='conflict')q.status='conflict'
}
return {split,parse,check,identity}
})()
if(typeof module!=='undefined')module.exports=Quiz

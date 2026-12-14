const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),os=require('node:os')
const {spawn,execFileSync}=require('node:child_process')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'shiti-'))
async function test(){
 const check=(x,m)=>{if(!x)throw Error(m)}
 await ready
 check(!$('paste')&&!$('files')&&!$('source')&&$('home').textContent==='選擇題庫','html')
 await initialized
 check(client&&!client.uid&&!$('login').hidden,'Firebase init: '+$('cloudState').textContent)
 client={uid:'fixture',list:async()=>['甲','乙'].map(id=>({id,name:id})),questions:async id=>[{id:'one',stem:id,type:'單選題',options:{A:'a',B:'b'},answer:'B'}]}
 await readCloud(listBanks)
 const uploaded=[]
 client.upload=async(id,name,rows,report)=>{uploaded.push(...rows);report(rows.length)}
 const files=new DataTransfer()
 files.items.add(new File(['1. 甲\nA. a B. b\n答案：B\n2. 丙\nA. a B. b\n答案：A'],'quiz.txt'))
 $('docs').files=files.files
 await $('docs').onchange()
 $('bankName').value='甲'
 await $('confirmUpload').onclick()
 check(uploaded.length===1&&uploaded[0].stem==='丙','upload '+$('cloudState').textContent)
 for(const card of ['甲','乙']){
   const el=[...$('banks').children].find(e=>e.firstChild.textContent===card)
   await el.lastChild.onclick()
   $('play').click()
   check($('stem').textContent===card&&!current().mistake,'switch')
   $('opts').firstChild.firstChild.click()
   await $('grade').onclick()
   check(current().mistake.count===1,'wrong')
   $('home').click()
 }
 return 'PASS'
}
const server=http.createServer((req,res)=>{
 req.url=req.url.split('?')[0]
 if(req.url==='/result'){
   let msg=''
   req.on('data',s=>msg+=s).on('end',()=>{res.end();finish(msg)})
 }else if(req.url==='/'){
   res.setHeader('Content-Type','text/html;charset=utf-8')
   res.end(fs.readFileSync('index.html','utf8')+'<script>('+test+')('+!!process.argv[2]+').catch(e=>String(e)).then(body=>fetch("/result",{method:"POST",body}))</script>')
 }else if(['/cloud.js','/app.js','/parser.js','/word.js'].includes(req.url))res.end(fs.readFileSync(req.url.slice(1)))
 else res.end()
})
let chrome
function finish(msg){console.log(msg);chrome?.kill();server.close();process.exit(msg.startsWith('PASS')?0:1)}
server.listen(0,'127.0.0.1',()=>{
 chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless','--no-first-run','--disable-background-networking','--user-data-dir='+dir,'http://127.0.0.1:'+server.address().port],{windowsHide:true,stdio:'ignore'})
 chrome.on('error',e=>finish(String(e)))
 setTimeout(()=>finish('Browser timeout'),35000)
})



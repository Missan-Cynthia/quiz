const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),os=require('node:os')
const {spawn,execFileSync}=require('node:child_process')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'shiti-'))
const fixtures=process.argv.slice(2)
async function test(names){
 const check=(x,m)=>{if(!x)throw Error(m)}
 await ready
 function returnToBanks(){
   $('home').click()
   check($('selector').getClientRects().length&&$('home').classList.contains('active')&&$('practice').hidden&&$('notebook').hidden,'題庫頁未顯示')
 }
 returnToBanks()
 check(!$('paste')&&!$('files')&&!$('source')&&$('home').textContent==='選擇題庫','html')
 await initialized
 check(client&&!client.uid&&!$('login').hidden,'Firebase init: '+$('cloudState').textContent)
 client={uid:'fixture',email:'123456@quiz.app',list:async()=>['甲','乙'].map(id=>({id,name:id})),questions:async id=>[{id:'one',stem:id,type:'單選題',options:{A:'a',B:'b'},answer:'B'}]}
 await readCloud(listBanks)
 check(!document.querySelector('input[type=file]'),'read only')
 const samples=Array.from({length:5},(_,i)=>({name:i+'.txt',i}))
 let started=0
 const partial=parseBank(samples,f=>{
   started++
   if(!f.i)return new Promise(()=>{})
   return new TextEncoder().encode('1. 題目'+f.i+'\nA. 甲 B. 乙\n答案：B')
 },100)
 check(started===5,'parallel')
 const usable=await partial
 check(usable.incomplete&&usable.length===4&&$('report').textContent.includes('0.txt 下載逾時'),'partial timeout')
 if(names.length){
   const start=performance.now()
   const result=await parseBank(names.map((name,i)=>({name,i})),f=>downloadDocument({getDownloadURL:async item=>'/fixture/'+item.i},f))
   const stats=$('report').textContent
   check(result.every(q=>q.explanation&&Object.keys(q.options).length===4)&&result.length>=310,stats)
   return 'PASS '+stats+' '+Math.round(performance.now()-start)+'ms'
 }
 for(const card of ['甲','乙']){
   const el=[...$('banks').children].find(e=>e.firstChild.textContent===card)
   await el.lastChild.onclick()
   $('play').click()
   check($('stem').textContent===card&&!current().mistake,'switch')
   $('opts').firstChild.firstChild.click()
   await $('grade').onclick()
   check(current().mistake.count===1,'wrong')
   returnToBanks()
   $('book').click()
   check(!$('notebook').hidden,'錯題本未顯示')
   returnToBanks()
   returnToBanks()
 }
 for(const page of ['play','book']){
   client.uid='fixture'
   client.logout=async()=>{client.uid=null}
   await readCloud(listBanks)
   await $('banks').firstChild.lastChild.onclick()
   $(page).click()
   check(document.querySelector('nav #who').textContent.includes(client.email)&&document.documentElement.scrollWidth<=innerWidth,'account layout')
   check(document.querySelector('nav #logout')&&!$('logout').hidden,'logout button')
   await $('logout').onclick()
   check(!document.querySelector('nav #who').textContent,'clear account')
   check(!$('selector').hidden&&!$('login').hidden&&$('logout').hidden&&!$('stem').textContent&&!$('mistakes').childElementCount,'logout '+page)
 }
 return 'PASS'
}
const server=http.createServer((req,res)=>{
 req.url=req.url.split('?')[0]
 if(/^\/fixture\/\d+$/.test(req.url)&&fixtures[Number(req.url.split('/')[2])])return res.end(fs.readFileSync(fixtures[Number(req.url.split('/')[2])]))
 if(req.url==='/result'){
   let msg=''
   req.on('data',s=>msg+=s).on('end',()=>{res.end();finish(msg)})
 }else if(req.url==='/'){
   res.setHeader('Content-Type','text/html;charset=utf-8')
   res.end(fs.readFileSync('index.html','utf8')+'<script>('+test+')('+JSON.stringify(fixtures.map(f=>path.basename(f)))+').catch(e=>String(e)).then(body=>fetch("/result",{method:"POST",body}))</script>')
 }else if(['/cloud.js','/app.js','/parser.js','/word.js'].includes(req.url))res.end(fs.readFileSync(req.url.slice(1)))
 else res.end()
})
let chrome
function finish(msg){console.log(msg);chrome?.kill();server.close();process.exit(msg.startsWith('PASS')?0:1)}
server.listen(0,'127.0.0.1',()=>{
 chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless','--window-size='+(process.env.TEST_WIDTH||1100)+',800','--no-first-run','--disable-background-networking','--user-data-dir='+dir,'http://127.0.0.1:'+server.address().port],{windowsHide:true,stdio:'ignore'})
 chrome.on('error',e=>finish(String(e)))
 setTimeout(()=>finish('Browser timeout'),35000)
})




const $=id=>document.getElementById(id)
let db,bank=[],localBank=[],selected='local',busy=false
const opening=indexedDB.open('shiti',1)
opening.onupgradeneeded=()=>opening.result.createObjectStore('questions',{keyPath:'id'})
opening.onerror=()=>$('msg').textContent='無法開啟本機題庫，請檢查瀏覽器儲存權限。'
const ready=new Promise(resolve=>opening.onsuccess=async()=>{
 db=opening.result
 localBank=await loadBank()
 if(selected==="local")bank=localBank
 renderBanks()
 count()
 resolve()
})
function count(){
 $('book').disabled=busy||!bank.length
 $('play').textContent='開始刷題'
 $('play').disabled=busy||!bank.length
}
count()
function loadBank(){
 return new Promise((resolve,reject)=>{
   const req=db.transaction('questions').objectStore('questions').getAll()
   req.onsuccess=()=>resolve(req.result)
   req.onerror=()=>reject(req.error)
 })
}
function element(tag,value,parent){
 const el=document.createElement(tag)
 el.textContent=value
 parent.append(el)
 return el
}
let review=null,position=0,round=[]
function shuffle(list){
 const deck=list.slice()
 for(let i=deck.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1))
   ;[deck[i],deck[j]]=[deck[j],deck[i]]
 }
 if(deck.length>1&&deck[0].id===round[position]?.id){
   const j=1+Math.floor(Math.random()*(deck.length-1))
   ;[deck[0],deck[j]]=[deck[j],deck[0]]
 }
 return deck
}
function screen(name){
 for(const [button,section] of Object.entries({home:'selector',play:'practice',book:'notebook'})){
   $(section).hidden=section!==name
   $(button).classList.toggle('active',section===name||button==='book'&&name==='practice'&&review!==null)
 }
 if(review&&name==='practice')$('play').classList.remove('active')
}
async function saveMistake(q,value){
 if(q.storageKey){
   if(value)localStorage.setItem(q.storageKey,JSON.stringify(value))
   else localStorage.removeItem(q.storageKey)
   q.mistake=value
   return
 }
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('questions','readwrite')
   tx.objectStore('questions').put({...q,mistake:value})
   tx.oncomplete=()=>{q.mistake=value;resolve()}
   tx.onabort=()=>reject(tx.error)
 })
}
function notebook(){
 screen('notebook')
 const list=bank.filter(q=>q.mistake).sort((a,b)=>b.mistake.time-a.mistake.time)
 $('summary').textContent=list.length?'共 '+list.length+' 題，依最近答錯時間排序。答對後仍保留，可自行移出。':'目前沒有錯題。答錯的題目會自動收錄在這裡。'
 $('retry').disabled=!list.length
 $('retry').onclick=()=>start(list)
 $('mistakes').replaceChildren()
 for(const q of list){
   const card=element('article','',$('mistakes'))
   element('small',[q.type,q.domain,'答錯 '+q.mistake.count+' 次',q.mistake.correct?'最近已答對':'待複習'].filter(Boolean).join(' · '),card)
   element('pre',q.stem,card)
   const detail=element('details','',card)
   element('summary','查看答案與詳解',detail)
   element('pre',[...Object.entries(q.options).map(([k,v])=>k+'. '+v),'上次錯答 '+q.mistake.choice+' · 正確答案 '+q.answer,q.explanation||'原文未提供解析'].join('\n'),detail)
   const bar=element('div','',card)
   bar.className='bar'
   element('button','重練這題',bar).onclick=()=>start([q])
   const remove=element('button','移出錯題本',bar)
   remove.onclick=async()=>{
     if(!confirm('移出後會清除此題的錯答紀錄，題庫仍會保留題目。確定移出？'))return
     remove.disabled=true
     try{await saveMistake(q,null);if(!$('notebook').hidden)notebook()}
     catch{remove.disabled=false;$('msg').textContent='移出失敗，請重試。'}
   }
 }
}
function start(list){
 round=shuffle(list||bank)
 review=list;position=0
 screen('practice')
 $('mode').textContent=review?'錯題複習':'開始刷題'
 question()
}
$('home').onclick=()=>screen('selector')
$('play').onclick=()=>start(null)
$('book').onclick=notebook
const current=()=>round[position]
function question(){
 const q=current()
 $('next').textContent=review&&position===review.length-1?'返回錯題本':'下一題'
 $('meta').textContent=q.type
 $('stem').textContent=q.stem
 $('feedback').textContent=''
 $('next').hidden=true;$('grade').hidden=false
 $('opts').replaceChildren()
 for(const [k,v] of Object.entries(Object.keys(q.options).length?q.options:{是:'是',否:'否'})){
   const label=element('label','',$('opts'))
   const input=element('input','',label)
   input.type=q.type==='複選題'?'checkbox':'radio';input.name='choice';input.value=k
   label.append(' '+(v===k?v:k+'. '+v))
 }
}
$('grade').onclick=async()=>{
 const q=current(),choices=[...$('opts').querySelectorAll('input')]
 const result=choices.filter(x=>x.checked).map(x=>x.value).sort().join('')
 if(!result){$('feedback').textContent='請先選擇答案';return}
 choices.forEach(x=>x.disabled=true)
 const correct=result===q.answer
 let message=correct?'答對了':'答錯了'
 if(!correct||q.mistake){
   $('grade').disabled=$('home').disabled=$('play').disabled=$('book').disabled=true
   try{
     await saveMistake(q,correct?{...q.mistake,correct:true}:{choice:result,count:(q.mistake?.count||0)+1,time:Date.now()})
     if(!correct)message+=' · 已收錄至錯題本'
   }catch{message+=' · 錯題紀錄未能儲存'}
   finally{$('grade').disabled=$('home').disabled=false;count()}
 }
 $('feedback').textContent=message+' · 正確答案 '+q.answer+'\n'+(q.explanation||'原文未提供解析')
 const mark=document.createElement('span')
 mark.textContent=correct?'✓ ':'✗ '
 mark.style.cssText='font-weight:800;font-size:1.2em;color:'+(correct?'#16733E':'#C32929')
 mark.setAttribute('aria-hidden','true')
 $('feedback').prepend(mark)
 $('next').hidden=false;$('grade').hidden=true
}
$('next').onclick=()=>{
 if(position===round.length-1)return review?notebook():start(null)
 position++
 question()
}


let client,available=[]
function renderBanks(){
 const list=$('banks')
 list.replaceChildren()
 function card(id,name,action){
   const row=element('article','',list)
   row.className='bar'
   element('h2',name,row)
   const retry=selected===id&&bank.incomplete
   const button=element('button',retry?'重試讀取':selected===id?'已選取':'選擇',row)
   button.className=selected===id?'push active':'push'
   button.disabled=busy||(selected===id&&!retry)
   button.onclick=action
 }
 if(localBank.length)card('local','本機題庫',()=>selectBank('local',localBank))
 for(const item of available){
   const key=JSON.stringify([client.uid,item.id])
   card(key,item.name,()=>readCloud(async()=>{
     const data=await client.questions(item.id)
     if(!data.length)throw Error(data.incomplete?'文件讀取失敗，請查看下方原因並重試。':'沒有可練習的題目。')
     if(data.some(q=>!q.stem||!q.type||!q.answer||!q.options||Array.isArray(q.options)))throw Error('題目格式不符，請確認題庫欄位。')
     for(const q of data){
       q.storageKey=JSON.stringify(['quizMistake',key,q.id])
       q.mistake=JSON.parse(localStorage.getItem(q.storageKey)||'null')
     }
     selectBank(key,data)
   }))
 }
 if(!list.children.length&&!$('cloudState').textContent)element('p','請直接讀取 Firebase，選擇想練習的題庫。',list)
}
function selectBank(key,data){
 selected=key;bank=data;round=[];review=null
 $('cloudState').textContent=data.incomplete?'部分文件未載入，可先開始刷題或重試讀取。':'已選取題庫，可以開始刷題。'
 renderBanks();count()
}
async function readCloud(action){
 if(busy)return
 $('report').textContent=''
 busy=true;count();renderBanks()
 $('signin').disabled=$('cloud').disabled=$('logout').disabled=true
 $('cloudState').textContent='讀取中…'
 try{
   if(!client){
     client=await connectFirebase()
     client.observe(uid=>{if(!busy&&uid!==activeUid)location.reload()})
   }
   await action()
 }catch(e){
   $('cloudState').textContent=e.code==='storage/unauthorized'?'此帳號已登入，但沒有題庫讀取權限。請確認 Storage 規則允許此帳號的 UID。':
     e.code==='storage/retry-limit-exceeded'?'讀取逾時，請檢查網路和 Storage 的 CORS 設定。':
     e.code?.startsWith('auth/')?'登入失敗，請確認刷題帳號及密碼。':e.message
 }finally{
   busy=false
   activeUid=client?.uid
   $('login').hidden=!!activeUid
   $('logout').hidden=!activeUid
   $('who').textContent=activeUid?'登入帳號 · '+client.email:''
   $('cloud').textContent=activeUid?'重新整理題庫':'重新連線'
   $('signin').disabled=$('cloud').disabled=$('logout').disabled=false
   renderBanks();count()
 }
}
async function listBanks(){
 $('login').hidden=!!client.uid
 if(!client.uid){$('cloudState').textContent='請先登入刷題帳號。';return}
 available=await client.list()
 if(selected!=='local')selectBank('local',localBank)
 $('cloudState').textContent=available.length?'請選擇雲端題庫。':'Storage 的 quiz 資料夾中尚無題庫。'
}
$('cloud').onclick=()=>readCloud(listBanks)
$('login').onsubmit=e=>{
 e.preventDefault()
 const account=$('account').value.trim()
 const password=$('password').value
 $('password').value=''
 return readCloud(async()=>{
   await client.login(account.includes('@')?account:account+'@quiz.app',password)
   await listBanks()
 })
}
$('logout').onclick=()=>readCloud(async()=>{
 screen('selector')
 await client.logout()
 available=[]
 selectBank('local',localBank)
 $('login').reset()
 $('mistakes').replaceChildren()
 $('stem').textContent=$('opts').textContent=$('feedback').textContent=''
 $('retry').onclick=null
 $('summary').textContent=''
 $('cloudState').textContent='已登出。'
})

let activeUid
const initialized=readCloud(listBanks)

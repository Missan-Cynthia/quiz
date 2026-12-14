// Firebase Console → 專案設定 → 一般 → Web 應用程式
const firebaseConfig = {
  projectId: 'good-habits-alarm',
  authDomain: 'good-habits-alarm.firebaseapp.com',
  apiKey: 'AIzaSyAUGE6Olt6UKYuJOO5XZH_mP56XsniV0Fo',
  storageBucket: 'good-habits-alarm.firebasestorage.app',
  messagingSenderId: '193168297950',
  appId: '1:193168297950:web:6ac511401e934db3ab974f'
}
async function connectFirebase(){
 const config=firebaseConfig
 if(!config.apiKey)throw Error('尚未設定 Firebase 連線，目前可使用本機題庫。')
 const base='https://www.gstatic.com/firebasejs/13.5.0/firebase-'
 const [app,auth,store]=await Promise.all(['app','auth','storage'].map(name=>import(base+name+'.js')))
 const instance=app.initializeApp(config)
 const session=auth.getAuth(instance)
 const storage=store.getStorage(instance)
 storage.maxDownloadRetryTime=6500
 storage.maxOperationRetryTime=6500
 const cache=new Map()
 await session.authStateReady()
 return {
   get uid(){return session.currentUser?.uid},
   get email(){return session.currentUser?.email},
   observe:fn=>auth.onAuthStateChanged(session,user=>fn(user?.uid)),
   login:(email,password)=>auth.signInWithEmailAndPassword(session,email,password),
   logout:()=>{cache.clear();return auth.signOut(session)},
   async list(){
     cache.clear()
     const root=await deadline(store.listAll(store.ref(storage,'quiz')))
     return root.prefixes.map(folder=>({id:folder.fullPath,name:folder.name}))
   },
   async questions(id){
     const uid=session.currentUser.uid
     const key=JSON.stringify([uid,id])
     if(cache.has(key)){
       const saved=cache.get(key)
       $('report').textContent=saved.report
       return saved.data
     }
     const folder=await deadline(store.listAll(store.ref(storage,id)))
     const files=folder.items.filter(f=>!f.name.startsWith('~$')&&/\.(txt|docx)$/i.test(f.name))
     if(!files.length)throw Error('這個資料夾沒有 Word 或 TXT 文件。')
     const data=await parseBank(files,f=>store.getBytes(f))
     if(uid!==session.currentUser?.uid)throw Error('帳號已變更，請重新整理。')
     if(data.length&&!data.incomplete)cache.set(key,{data,report:$('report').textContent})
     return data
   }
 }
}
function deadline(request,ms=8000){
 let timer
 const timeout=new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(Error('下載逾時，請重試。')),ms)
 })
 return Promise.race([request,timeout]).finally(()=>clearTimeout(timer))
}
async function parseBank(files,download,ms=8000){
 const results=[],notes=[],pending=new Set()
 let next=0,done=0
 function progress(){
   $('report').textContent='已處理 '+done+' / '+files.length+' 份文件'+(pending.size?' · 讀取中 '+[...pending].join('、'):'')
 }
 async function worker(){
  while(next<files.length){
   const i=next++,file=files[i]
   pending.add(file.name)
   progress()
   try{
     const bytes=await deadline(download(file),ms)
     const raw=/\.docx$/i.test(file.name)?await word(bytes):new TextDecoder('utf-8',{fatal:true}).decode(bytes)
     const blocks=Quiz.split(raw)
     if(!blocks.length)throw Error('找不到題目')
     const rows=[]
     for(let j=0;j<blocks.length;j+=50){
       rows.push(...blocks.slice(j,j+50).map(Quiz.parse))
       await new Promise(resolve=>setTimeout(resolve,0))
     }
     results[i]=rows
   }catch(e){
     const reason=e.code==='storage/unauthorized'?'無讀取權限':
       e.code==='storage/retry-limit-exceeded'||e.message.includes('逾時')?'下載逾時':'讀取失敗'
     notes.push(file.name+' '+reason)
   }finally{
     pending.delete(file.name)
     done++
     progress()
   }
  }
 }
 await Promise.all(Array.from({length:Math.min(files.length,5)},worker))
 const rows=results.flat()
 Quiz.check(rows,[])
 const valid=rows.filter(q=>q.status==='ok')
 valid.incomplete=notes.length>0
 const duplicate=rows.filter(q=>q.status==='duplicate').length
 const conflict=rows.filter(q=>q.status==='conflict').length
 for(const q of valid)q.id=Quiz.identity(q)
 $('report').textContent=[valid.length+' 題可練習','重複 '+duplicate,'答案衝突 '+conflict,'其他異常 '+(rows.length-valid.length-duplicate-conflict),...notes].join(' · ')
 return valid
}

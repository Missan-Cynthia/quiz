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
 storage.maxDownloadRetryTime=15000
 storage.maxOperationRetryTime=15000
 await session.authStateReady()
 return {
   get uid(){return session.currentUser?.uid},
   get email(){return session.currentUser?.email},
   observe:fn=>auth.onAuthStateChanged(session,user=>fn(user?.uid)),
   login:(email,password)=>auth.signInWithEmailAndPassword(session,email,password),
   logout:()=>auth.signOut(session),
   async list(){
     const root=await store.listAll(store.ref(storage,'quiz'))
     return root.prefixes.map(folder=>({id:folder.fullPath,name:folder.name}))
   },
   async questions(id){
     const folder=await store.listAll(store.ref(storage,id))
     const files=folder.items.filter(f=>!f.name.startsWith('~$')&&/\.(txt|docx)$/i.test(f.name))
     if(!files.length)throw Error('這個資料夾沒有 Word 或 TXT 文件。')
     return parseBank(files,f=>store.getBytes(f))
   }
 }
}
async function parseBank(files,download){
 const rows=[],notes=[]
 for(const [i,file] of files.entries()){
   $('report').textContent='正在讀取 '+(i+1)+' / '+files.length+' · '+file.name
   try{
     const bytes=await download(file)
     const raw=/\.docx$/i.test(file.name)?await word(bytes):new TextDecoder('utf-8',{fatal:true}).decode(bytes)
     const blocks=Quiz.split(raw)
     if(!blocks.length)throw Error('找不到題目')
     for(let j=0;j<blocks.length;j+=50){
       rows.push(...blocks.slice(j,j+50).map(Quiz.parse))
       await new Promise(resolve=>setTimeout(resolve,0))
     }
   }catch(e){
     if(e.code?.startsWith('storage/'))throw e
     notes.push(file.name+' 讀取失敗')
   }
 }
 Quiz.check(rows,[])
 const valid=rows.filter(q=>q.status==='ok')
 const duplicate=rows.filter(q=>q.status==='duplicate').length
 const conflict=rows.filter(q=>q.status==='conflict').length
 for(const q of valid)q.id=Quiz.identity(q)
 $('report').textContent=[valid.length+' 題可練習','重複 '+duplicate,'答案衝突 '+conflict,'其他異常 '+(rows.length-valid.length-duplicate-conflict),...notes].join(' · ')
 return valid
}

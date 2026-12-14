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
 const [app,auth,store]=await Promise.all(['app','auth','firestore'].map(name=>import(base+name+'.js')))
 const instance=app.initializeApp(config)
 const session=auth.getAuth(instance)
 const db=store.getFirestore(instance)
 await session.authStateReady()
 function path(...parts){
   return store.collection(db,'quizUsers',session.currentUser.uid,'banks',...parts)
 }
 return {
   get uid(){return session.currentUser?.uid},
   get email(){return session.currentUser?.email},
   observe:fn=>auth.onAuthStateChanged(session,user=>fn(user?.uid)),
   login:(email,password)=>auth.signInWithEmailAndPassword(session,email,password),
   logout:()=>auth.signOut(session),
   async list(){
     const snapshot=await store.getDocsFromServer(path())
     return snapshot.docs.map(d=>({id:d.id,name:d.data().name||d.id}))
   },
   async questions(id){
     const snapshot=await store.getDocsFromServer(path(id,'questions'))
     return snapshot.docs.map(d=>({...d.data(),id:d.id}))
   },
   async upload(id,name,rows,progress){
     const ref=id?store.doc(path(),id):store.doc(path())
     const target=store.collection(ref,'questions')
     for(let i=0;i<rows.length;i+=100){
       const batch=store.writeBatch(db)
       if(i===0&&!id)batch.set(ref,{name})
       const group=rows.slice(i,i+100)
       for(const q of group){
         const {stem,type,answer,options,explanation='',domain='',difficulty=''}=q
         batch.set(store.doc(target),{stem,type,answer,options,explanation,domain,difficulty})
       }
       await batch.commit()
       progress(i+group.length)
     }
     return ref.id
   }
 }
}


async function callBank(action,course='',params={}){
 const r=await fetch('api',{method:'POST',headers:{'X-Study':'1','X-Session':sessionStorage.studyToken||'','Content-Type':'application/json'},body:JSON.stringify({action,course,params})})
 if(r.status===401){sessionStorage.removeItem('studyToken');location.reload()}
 if(!r.ok)throw Error((await r.json()).error||'请求失败')
 return r.json()
}
let subjects=[],sub,data,pos=0,mode=0,view=[],gen=0,session,opening=false
const statusBtn=document.querySelector('#syncState')
function status(msg){statusBtn.hidden=false;statusBtn.textContent=msg}
function enqueue(s,action,params){
 s.tail=s.tail.then(async()=>{
  const res=await callBank(action,s.id,{...params,rev:s.rev})
  s.rev=res.rev
  if(s===session){clearTimeout(s.timer);s.timer=null;status('已保存到服务器')}
  return res.result
 })
 s.tail.catch(e=>{
  if(s!==session)return
  status('未保存 · '+e.message+' · 点击重试')
  if(e instanceof TypeError && !s.timer){
   s.timer=setTimeout(()=>{s.timer=null;if(s===session&&!s.retrying)statusBtn.click()},5000)
  }
 })
 return s.tail
}
function save(){
 if(opening)return
 const s=session
 const changed=[]
 data.qs.forEach((q,i)=>{
  const raw=JSON.stringify(q)
  if(raw!==s.previous[i]){changed.push(JSON.parse(raw));s.previous[i]=raw}
 })
 status('正在保存…')
 const payload={questions:changed,mode:data.mode,c:data.c,tabs:data.tabs}
 s.pending.push(structuredClone(payload))
 const entry=s.pending.at(-1)
 enqueue(s,'save',entry).then(()=>s.pending.shift(),()=>{})
}
statusBtn.onclick=async()=>{
 if(!session)return openPage()
 if(session.retrying)return
 const s=session
 try{await s.tail;return openPage()}catch{}
 s.retrying=true
 s.tail=Promise.resolve()
 for(const p of [...s.pending]){
  try{await enqueue(s,'save',p);s.pending.shift()}catch(e){s.retrying=false;alert(e.message);return}
 }
 s.retrying=false
 openPage()
}
async function openPage(){
 const g=++gen
 dlg.close();hideNotice()
 document.querySelector('main').inert=true
 try{
  if(session)await session.tail
  const list=await callBank('subjects')
  if(g!==gen)return
  subjects=list
  const id=location.hash.slice(1)||subjects[0].id
  const s=subjects.find(x=>x.id===id)
  if(!s){
   $('nav').innerHTML=subjects.map(x=>'<a href="#'+x.id+'">'+esc(x.name)+'</a>').join('')
   document.querySelector('main').hidden=true
   $('#actions').hidden=true
   status('未找到该科目，请选择上方科目')
   return
  }
  const state=await callBank('read',id)
  if(g!==gen)return
  if(state.data.courseId!==id)throw Error('科目不匹配')
  history.replaceState(null,'','#'+id)
  data=state.data;sub=s
  session={id,rev:state.rev,tail:Promise.resolve(),pending:[],previous:data.qs.map(q=>JSON.stringify(q))}
  document.querySelector('main').hidden=false
  $('#actions').hidden=false
  renderCourse(s)
  status('已连接服务器')
  document.querySelector('main').inert=false
 }catch(e){status('加载失败 · '+e.message+' · 点击重试')}
}
async function submitAnswer(q,score){
 const s=session
 if(s.busy)return
 s.busy=true
 document.querySelector('main').inert=true
 try{
  const r=await enqueue(s,'grade',{id:q.id,score,answer:structuredClone(q.d??null)})
  if(s===session)return r
 }catch(e){alert('判分失败，'+e.message)}
 finally{s.busy=false;if(s===session)document.querySelector('main').inert=false}
}
async function manage(action,name){
 const s=session
 try{
  await s.tail
  const res=await callBank('manage',s.id,{action,name})
  dlg.close()
  const id=action==='delete'?res[0].id:res.id
  if(location.hash==='#'+id)openPage()
  else location.hash=id
 }catch(e){alert(e.message)}
}
setInterval(async()=>{
 const s=session
 if(!s||s.pending.length||s.busy||document.hidden||dlg.open||location.hash!=='#'+s.id)return
 try{
  const rev=await callBank('version',s.id)
  if(s===session&&!s.pending.length&&!s.busy&&rev>s.rev)openPage()
 }catch{status('后端连接中断 · 点击重试')}
},15000)
window.addEventListener('beforeunload',e=>{if(session?.pending.length||session?.busy){e.preventDefault();e.returnValue=''}})


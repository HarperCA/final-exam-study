const requestAccount=(action,params)=>callBank(action,'',params)
function accountForm(host,title,fields,submit,run){
 host.innerHTML='<form class="credentials"><h2>'+title+'</h2>'+fields.map(([key,label])=>
  '<label>'+label+'<input required name="'+key+'" type="'+(key==='name'?'text':'password')+'" autocomplete="'+(key==='name'?'username':key==='old'||submit==='登录'?'current-password':'new-password')+'"></label>').join('')+
  '<button>'+submit+'</button><output role="alert"></output></form>'
 const form=host.querySelector('form')
 form.onsubmit=async e=>{
  e.preventDefault()
  form.querySelector('button').disabled=true
  try{
   const fields=Object.fromEntries(new FormData(form))
   if(submit!=='登录' && (Array.from(fields.password).length<6 || Array.from(fields.password).length>12))
    throw Error('密码长度应为 6 至 12 位')
   await run(fields)
  }
  catch(err){form.querySelector('output').textContent=err.message}
  finally{form.querySelector('button').disabled=false}
 }
}
function accountButton(host,label,fn){
 const b=document.createElement('button')
 b.textContent=label
 b.onclick=async()=>{try{await fn()}catch(e){alert(e.message)}}
 host.append(b)
}
function accountPanel(title){
 dlg.querySelector('h3').textContent=title
 $('#body').replaceChildren()
 if(!dlg.open)dlg.showModal()
 return $('#body')
}
const credentials=[['name','用户名'],['password','密码（6 至 12 位）']]
async function userManager(){
 const users=await callBank('users')
 const host=accountPanel('用户管理')
 const add=document.createElement('div')
 host.append(add)
 accountForm(add,'新增用户',credentials,'创建账号',async p=>{await requestAccount('createUser',p);await userManager()})
 for(const u of users){
  const line=document.createElement('div')
  line.className='accountLine'
  line.textContent=u.name+(u.disabled?' · 已停用':u.id===1?' · 管理员':'')
  host.append(line)
  const info=document.createElement('div')
  host.append(info)
  accountButton(line,'学习进度',async()=>{
   const rows=await requestAccount('progress',{id:u.id})
   info.innerHTML=rows.map(r=>'<p>'+esc(r.name)+'　已判 '+r.done+' / '+r.total+'　错题 '+r.wrong+'</p>').join('')
  })
  if(u.id===1)continue
  accountButton(line,'重置密码',()=>accountForm(info,'重置 '+esc(u.name)+' 的密码',[credentials[1]],'重置并注销会话',async p=>{
   await requestAccount('reset',{id:u.id,...p});await userManager()
  }))
  accountButton(line,u.disabled?'启用':'停用',async()=>{
   if(!confirm((u.disabled?'启用':'停用')+'账号 '+u.name+'？'))return
   await requestAccount('disable',{id:u.id,disabled:!u.disabled});await userManager()
  })
 }
}
async function startAccount(){
 if(!sessionStorage.studyToken){
  const card=document.createElement('section')
  card.id='signIn'
  document.body.append(card)
  function showLogin(name=''){
   accountForm(card,'期末自习室',[credentials[0],['password','密码']],'登录',async p=>{
    sessionStorage.studyToken=(await requestAccount('login',p)).token
    location.replace(location.pathname)
   })
   card.querySelector('[name=name]').value=name
   const links=document.createElement('div')
   links.className='row'
   card.append(links)
   accountButton(links,'注册账号',showRegister)
   accountButton(links,'忘记密码？',()=>{
    card.querySelector('output').textContent='请联系管理员重置密码，提供用户名即可，请勿发送原密码。'
   })
   if(name)card.insertAdjacentHTML('afterbegin','<p role="status">注册成功，请使用新密码登录。</p>')
  }
  function showRegister(){
   accountForm(card,'注册账号',[['name','用户名（2 至 32 位）'],credentials[1],['confirm','确认密码']],'立即注册',async p=>{
    if(p.password!==p.confirm)throw Error('两次输入的密码不一致')
    await requestAccount('register',{name:p.name,password:p.password})
    showLogin(p.name.trim())
   })
   accountButton(card,'返回登录',()=>showLogin())
  }
  showLogin()
  return
 }
 const me=await callBank('me')
 const bar=$('#accountBar')
 bar.textContent=me.name
 if(me.admin)accountButton(bar,'用户管理',userManager)
 accountButton(bar,'修改密码',()=>accountForm(accountPanel('账号安全'),'修改密码',[['old','原密码'],['password','新密码（6 至 12 位）']],'保存并重新登录',async p=>{
  await session?.tail
  await requestAccount('change',p)
  sessionStorage.removeItem('studyToken')
  location.reload()
 }))
 accountButton(bar,'退出登录',async()=>{
  try{await session?.tail}catch{if(!confirm('还有未保存的更改，确定退出？'))return}
  await callBank('logout')
  sessionStorage.removeItem('studyToken')
  location.replace(location.pathname)
 })
 $('header').hidden=false
 window.onhashchange=openPage
 await openPage()
}
startAccount().catch(e=>alert(e.message))

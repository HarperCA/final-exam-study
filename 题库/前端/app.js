const $=s=>document.querySelector(s),dlg=$('dialog'),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icons={plus:'M12 5v14M5 12h14',book:'M3 4h7l2 2 2-2h7v16h-7l-2 1-2-1H3ZM12 6v15',db:'M3 5C3 0 21 0 21 5S3 10 3 5V19C3 24 21 24 21 19V5M3 12C3 17 21 17 21 12',list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',edit:'M15 5l4 4M4 20l4-1L21 6l-3-3L5 16Z',wrong:'M6 3h12v18l-6-4-6 4ZM10 7l4 4m0-4-4 4',reset:'M3 10a9 9 0 1 1 2 8M3 4v6h6',check:'M3 12l6 6L21 5'}
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>'
const modes=['全部练习','单选题','填空题','错题本','多选题','判断题','实操自检','主观题']
const type=q=>q.essay?7:q.practice?6:q.judge?5:Array.isArray(q.a)?4:q.o.length?1:2
const asList=x=>Array.isArray(x)?x:[x],letters=x=>asList(x).map(i=>String.fromCharCode(65+i)).join('')
const tabOrder=[0,1,4,5,2,6,7,3]
function feedback(q){
 if(q.javaNo||q.tf)return '你选了 '+choiceLetter(q,q.d)+'，'+answerTitle(q)+'为 '+choiceLetter(q,q.a)+'。'
 const extra=asList(q.d).filter(i=>!asList(q.a).includes(i)),missing=asList(q.a).filter(i=>!asList(q.d).includes(i))
 return [extra.length?'错选了 '+letters(extra):'',missing.length?'漏选了 '+letters(missing):''].filter(Boolean).join('，')+'。'+(type(q)===4?'多选题须选齐全部正确选项。':'')
}

function renderCourse(s){
data.tabs??=[]
while(data.tabs.length<modes.length)data.tabs.push({})
while(data.c.length<modes.length)data.c.push(0)
data.uid??=0
for(let q of data.qs)q.id??=++data.uid
document.title=s.name+' · 期末自习室'
$('nav').innerHTML=subjects.map(x=>'<a class="'+(x===s?'active':'')+'" href="#'+x.id+'">'+esc(x.name)+'</a>').join('')+'<button class="muted" onclick="subjectForm(false)">'+icon('plus')+'添加科目</button>'
$('nav .active').scrollIntoView({block:'nearest',inline:'nearest'})
opening=true
try{change(data.mode)}finally{opening=false}
}

$('#actions').innerHTML='<button onclick="subjectForm(true)">'+icon('book')+'科目管理</button><button class="primary" onclick="bank()">'+icon('db')+'题库管理</button>'
let slots=[],numbers
function change(m){
mode=data.mode=m
const tab=data.tabs[m]
const active=data.qs.filter(q=>!q.bin&&(!m||type(q)===m||m===3&&q.w))
const byId=new Map(active.map(q=>[q.id,q]))
if(tab.order){
 const known=new Set(tab.order)
 for(const q of active)if(!known.has(q.id))tab.order.push(q.id)
 slots=tab.order.map(id=>byId.get(id))
}else slots=active
view=slots.filter(Boolean)
numbers=new Map(slots.flatMap((q,i)=>q?[[q.id,i+1]]:[]))
let idx=view.findIndex(q=>q.id===tab.current)
if(idx<0&&tab.order&&tab.current){
 const old=tab.order.indexOf(tab.current)
 idx=view.findIndex(q=>numbers.get(q.id)>old+1)
 if(idx<0)idx=view.length-1
}
go(idx<0?data.c[m]:idx)
}
function reorder(){
 const tab=data.tabs[mode],kind=$('#sort').value
 let list=data.qs.filter(q=>numbers.has(q.id))
 if(kind==='tabs')list.sort((a,b)=>tabOrder.indexOf(type(a))-tabOrder.indexOf(type(b)))
 if(kind==='random'){
  for(let i=list.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1))
   ;[list[i],list[j]]=[list[j],list[i]]
  }
  if(list.length>1&&list.every((q,i)=>q===view[i]))list.push(list.shift())
 }
 tab.kind=kind
 tab.order=list.map(q=>q.id)
 tab.current=null
 data.c[mode]=0
 change(mode)
}
function go(i){
 pos=data.c[mode]=Math.max(0,Math.min(i,view.length-1))
 data.tabs[mode].current=view[pos]?.id
 save();render()
}
function drawOrder(){
 let tab=data.tabs[mode]
 $('aside').insertAdjacentHTML('afterbegin','<div class="sortbar"><div class="row"><select id="sort" aria-label="排序方式"><option value="original">录入顺序</option><option value="tabs">按标签页排序</option><option value="random">随机排序</option></select><button class="primary" onclick="reorder()">重新排序</button></div><small id="sortHint"></small></div>')
 const select=$('#sort')
 select.value=tab.pending||tab.kind||'original'
 function hint(){
 $('#sortHint').textContent=select.value!==(tab.kind||'original')?'点击「重新排序」后生效':select.value==='tabs'?'按题型标签顺序排列':select.value==='random'?'已固定题号 · 回收后保留空位':'按题目录入顺序练习'
 }
 select.onchange=()=>{tab.pending=select.value;hint();save()}
 hint()
 let grid=$('.grid'),current=$('.grid .current')
 if(current)grid.scrollTop=current.offsetTop-grid.offsetTop-grid.clientHeight/2+19
}
const registerPicture='registers.png'
function questionImage(q){
 if(q.figure!=='registers')return ''
 return '<figure class="questionFigure"><img src="'+registerPicture+'" alt="MIPS 寄存器堆端口和位宽示意图" onclick="showFigure()"><button type="button" onclick="showFigure()">放大查看原图</button></figure>'
}
function showFigure(){
 let panel=document.getElementById('photoView')
 if(!panel){
  panel=document.createElement('dialog')
  panel.id='photoView'
  document.body.append(panel)
 }
 panel.innerHTML='<div class="row"><strong>寄存器堆端口图</strong><button type="button" onclick="this.closest(\'dialog\').lastElementChild.classList.toggle(\'zoom\')">缩放</button><button type="button" onclick="this.closest(\'dialog\').close()">关闭</button></div><div><img src="'+registerPicture+'" alt="MIPS 寄存器堆端口和位宽示意图"></div>'
 panel.showModal()
}
function render(){
let qs=data.qs,q=view[pos],n=view.length,done=qs.filter(x=>x.r).length,right=qs.filter(x=>x.r?.ok).length,w=qs.filter(x=>!x.bin&&x.w).length,archived=qs.filter(x=>x.bin).length,count=view.filter(x=>x.r).length,graded=n-view.filter(x=>x.pending||x.practice).length
$('#summary').innerHTML='<h1>'+esc(sub.name)+'</h1><div class="stats"><span>待练题库<b>'+(qs.length-archived)+'</b></span><span>累计已答<b>'+done+'</b></span><span>累计正确率<b>'+(done?Math.round(right/done*100)+'%':'—')+'</b></span></div>'
$('.modes').innerHTML=tabOrder.filter(i=>i<4||data.qs.some(q=>type(q)===i)).map(i=>'<button class="'+(mode===i?'selected':'muted')+'" onclick="change('+i+')">'+icon(['list','check','edit','wrong','list','check','edit','edit'][i])+modes[i]+(i===3?' '+w:'')+'</button>').join('')
$('aside').innerHTML='<div class="row"><h3>答题卡</h3><span class="purple">'+count+' / '+graded+'</span></div><div class="track"><div style="width:'+(graded?count*100/graded:0)+'%"></div></div><div class="grid">'+slots.map((x,i)=>!x?'<span class="gap" title="当前列表已移除">'+(i+1)+'</span>':'<button class="'+(x.pending?'pending':x.r?x.r.ok?'good':'bad':'')+(x===q?' current':'')+'" onclick="go(view.indexOf(slots['+i+']))">'+(i+1)+'</button>').join('')+'</div><div class="row legend">'+['当前','未答','正确','错误'].map((v,i)=>'<span><i style="background:'+['#7564f4','#e9ebf3','#65caa6','#ff8791'][i]+'"></i>'+v+'</span>').join('')+'</div><div class="bottom row"><small>进度自动保存</small><button class="purple" onclick="again()">'+icon('reset')+'重新练习</button></div>'
$('.modes').insertAdjacentHTML('beforeend','<button class="bin purple" onclick="recycleBin()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>回收站 '+archived+'</button>')
drawOrder()
if(mode===7){
 const all=qs.filter(x=>x.essay),total=all.reduce((n,x)=>n+x.points,0),score=all.reduce((n,x)=>n+(x.r?.score||0),0)
 $('aside').insertAdjacentHTML('beforeend','<div class="row bottom"><small>主观题自评（含回收站）</small><b class="purple">'+score+' / '+total+' 分</b></div>')
}
let el=$('article')
if(!q&&mode!==3&&qs.some(x=>x.bin&&(!mode||type(x)===mode))){el.innerHTML='<div class="empty">本组题目已全部回收<button class="primary" onclick="recycleBin()">查看回收站</button></div>';return}
if(!q){el.innerHTML='<div class="empty">'+(mode===3?'暂时没有错题，继续保持！':'当前没有题目<button class="primary" onclick="edit()">添加题目</button>')+'</div>';return}
let r=q.r,letter=i=>choiceLetter(q,i)
el.classList.toggle('javaCode',!!q.javaChoice&&q.t.includes('\n'))
el.innerHTML='<div class="row"><div class="line"><span class="tag">'+modes[type(q)]+'</span><span class="muted">第 '+numbers.get(q.id)+' / '+slots.length+' 题</span></div><div class="line tools">'+(q.e||q.why?'<button class="purple" onclick="review(view[pos])">看解析</button>':'')+'<button class="purple" onclick="archive(view[pos])">已掌握，回收</button>'+(r?'<button class="purple" onclick="retry()">再答一次</button>':'')+'</div></div>'+(q.source?'<small>'+esc(q.source)+'</small>':'')+'<h2>'+esc(q.t)+'</h2>'+questionImage(q)+
(q.essay?essayForm(q):q.practice?'':(q.orgFill||q.dbFill)?blankInputs(q):q.o.length?q.o.map((o,i)=>'<button class="option outline '+(r?asList(q.a).includes(i)?'good':asList(q.d).includes(i)?'bad':'':asList(q.d).includes(i)?'pick':'')+'" onclick="pick('+i+')"><b>'+letter(i)+'</b>'+esc(o)+'</button>').join(''):'<input placeholder="请输入答案" id="fill" value="'+esc(q.d??'')+'" '+(r?'readonly':'oninput="pick(this.value)" onkeydown="if(event.key===\'Enter\'&&!event.isComposing)grade()"')+'>')+
(r&&!q.essay?'<div class="answer '+(r.ok?'good':'bad')+'"><strong>'+((q.javaNo||q.javaChoice)&&q.note?'原卷判定不同':r.ok?'回答正确':'回答错误')+('　'+answerTitle(q)+' ')+esc(q.o.length?choiceLetter(q,q.a):blankAnswer(q))+'</strong>'+(q.e||q.why?'<br>'+explanation(q):'')+'</div>':'')+
'<div class="row bottom"><button class="outline" onclick="go(pos-1)" '+(!pos?'disabled':'')+'>‹　上一题</button>'+(r?'':'<button class="primary" onclick="grade()">'+(q.essay?'对照自评':q.practice?'确认完成':q.pending?'查看推导':'提交答案')+'</button>')+'<button class="'+(r?'primary':'outline')+'" onclick="next()">'+(pos===n-1?'查看进度':'下一题　›')+'</button></div>'
}
function blankKeys(q){return q.a.split(';').map(x=>x.split('|'))}
function blankAnswer(q){return (q.orgFill||q.dbFill)?blankKeys(q).map((a,i)=>(q.a.includes(';')?String.fromCodePoint(0x2460+i)+' ':'')+a[0]).join('　'):q.a}
function blankInputs(q){
 const keys=blankKeys(q)
 return keys.map((_,i)=>{
  const title=q.dbFill?'第 '+(i+1)+' 空':keys.length>1?(i?'② 读数据输出端口':'① 寄存器编号输入端口'):'填写答案'
  const result=q.r?.parts?.[i]
  return '<label>'+title+(result==null?'':result?' · 正确':' · 错误')+'<input autocomplete="off" id="fill'+(i||'')+'" placeholder="请输入答案" value="'+esc(q.d?.[i]??'')+'" '+(q.r?'readonly class="'+(result?'good':'bad')+'"':'oninput="storeBlank('+i+',this.value)" onkeydown="blankEnter(event,'+i+')"')+'></label>'
 }).join('')
}
function storeBlank(i,v){const q=view[pos];if(q.r)return;q.d??=[];q.d[i]=v;save()}
function blankEnter(e,i){
 if(e.key!=='Enter'||e.isComposing)return
 e.preventDefault()
 const next=document.getElementById('fill'+(i+1))
 if(next)next.focus();else grade()
}
async function gradeBlanks(q){
 const clean=x=>norm(x)
 const missing=blankKeys(q).findIndex((_,i)=>!clean(q.d?.[i]??''))
 if(missing>=0){const input=document.getElementById('fill'+(missing||''));input.focus();input.placeholder='请先填写这一空';return}
 const result=await submitAnswer(q);if(!result)return;const {keys,parts,ok}=result
 q.r={ok,parts};q.w=!ok
 if(ok)return archive(q,true)
 save();render()
 if(!ok)modal('回答错误',questionImage(q)+parts.map((pass,i)=>'<div class="answer '+(pass?'good':'bad')+'">第 '+(i+1)+' 空 · '+(pass?'正确':'错误')+'<br>你的答案　'+esc(q.d[i])+'<br>参考答案　'+esc(keys[i][0])+'</div>').join('')+'<h3>答案解析</h3><div class="answer">'+explanation(q)+'</div><div class="row"><button class="outline" onclick="dlg.close();retry()">再答一次</button><button class="primary" onclick="dlg.close()">知道了</button></div>')
 if(mode===3&&ok)document.querySelector('.answer').append('（已移出错题本）')
}
function pick(v){let q=view[pos];if(q.r)return;if(type(q)===4){
 const sel=new Set(q.d||[])
 if(sel.has(v))sel.delete(v);else sel.add(v)
 q.d=[...sel].sort((a,b)=>a-b)
}else q.d=v
save();if(q.o.length)document.querySelectorAll('.option').forEach((btn,i)=>btn.classList.toggle('pick',asList(q.d).includes(i)))}
const norm=v=>String(v).normalize('NFKC').trim().replaceAll('−','-')
function answerTitle(q){return q.practice?'自检目标':q.suggested?'参考答案':q.note?'原卷答案':'正确答案'}
function choiceLetter(q,i){return (q.javaNo||q.tf)?'TF'[i]:letters(i)}
function reasons(q){
 if(!q.why||q.why.length!==q.o.length)return ''
 const key=asList(q.a),picked=asList(q.d)
 return '<section class="reasons"><h3>逐项解析</h3>'+q.o.map((o,i)=>{
  const yes=key.includes(i),chosen=picked.includes(i)
  let cls=yes?'yes':'',label=yes?'应选':'不选'
  if(q.practice)label='核对步骤';else if(q.pending)label='条件分析';else if(q.note)label=yes?'原卷选':'原卷不选'
  if(q.r&&chosen&&!yes){cls+=' extra';label='错选 · '+label}
  else if(q.r&&!chosen&&yes){cls+=' missed';label='漏选 · '+label}
  else if(q.r&&chosen&&yes)label='已选对'
  return '<div class="reason '+cls+'"><div class="row"><strong>'+choiceLetter(q,i)+'．'+esc(o)+'</strong><span>'+label+'</span></div><p>'+esc(q.why[i])+'</p></div>'
 }).join('')+'</section>'
}
function explanation(q){
 return (q.note?'<strong class="danger">注意原题表述或判分</strong><br>':'')+(q.why?.includes(q.e)?'':esc(q.e||''))+(q.ref&&q.ref.startsWith('https://')?'<br><a class="purple" style="display:inline-block;font-size:13px;padding:0" href="'+esc(q.ref)+'" target="_blank" rel="noopener noreferrer">查看参考资料 ↗</a>':'')+reasons(q)
}
function review(q,back=false){
 if(q.essay)return essayReview(q,back,false)
 const answers=q.pending?'':q.o.length?asList(q.a).map(i=>choiceLetter(q,i)+' · '+esc(q.o[i])).join('<br>'):esc(blankAnswer(q))
 modal('答案解析','<small>'+esc(q.source||modes[type(q)])+'</small><h2>'+esc(q.t)+'</h2>'+questionImage(q)+'<div class="answer '+(q.pending?'pending':'good')+'">'+(q.pending?'题目信息不足，暂不判分':answerTitle(q)+'　'+answers)+'</div><div class="answer">'+explanation(q)+'</div><button class="primary" onclick="'+(back?'recycleBin()':'dlg.close()')+'">'+(back?'返回回收站':'继续练习')+'</button>')
}
function essayTable(q,ref=false,read=false){
 if(!q.rows)return ''
 return '<div class="sheet"><table><thead><tr>'+q.cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+q.rows.map((row,i)=>'<tr>'+row.map((v,j)=>{
  const key=i+'_'+j,val=q.cells?.[key]||''
  const field='<input aria-label="第'+(i+1)+'次 '+esc(q.cols[j])+'" value="'+esc(val)+'" oninput="writeCell(\''+key+'\',this.value)">'
  return '<td>'+(j<2||ref?esc(v):read?esc(val||'—'):field)+'</td>'
 }).join('')+'</tr>').join('')+'</tbody></table></div>'
}
function writeCell(key,v){const q=view[pos];q.cells??={};q.cells[key]=v;save()}
function essayForm(q){
 return (q.rows?'<small>横向滚动可填写完整表格</small>'+essayTable(q,false,!!q.r):'')+
 '<label>我的作答<textarea class="essayText" placeholder="按小问写出要点、计算步骤和结论，草稿自动保存" '+(q.r?'readonly':'oninput="pick(this.value)"')+'>'+esc(q.d||'')+'</textarea></label>'+
 (q.r?'<div class="answer '+(q.r.ok?'good':'bad')+'">自评 '+q.r.score+' / '+q.points+' 分 · '+(q.r.ok?'已掌握':'已加入错题本')+'<button onclick="grade()">重新自评</button></div>':'')
}
function essayReview(q,back,assess){
 const has=q.d?.trim()||Object.values(q.cells||{}).some(v=>v.trim())
 if(assess&&!has){$('.essayText').focus();$('.essayText').placeholder='请先作答，或点击上方「看解析」直接复习';return}
 modal(assess?'对照自评':q.r&&!q.r.ok?'自评 '+q.r.score+' / '+q.points+' 分 · 已加入错题本':'参考解答','<small>'+esc(q.source)+'</small><h2>'+esc(q.t)+'</h2>'+
 (has?'<h3>我的作答</h3>'+essayTable(q,false,true)+'<div class="essayNote">'+esc(q.d||'')+'</div>':'')+
 '<h3>参考解答</h3><div class="essayNote">'+esc(q.a)+'</div>'+essayTable(q,true)+(q.e?'<h3>解析</h3><div class="essayNote">'+esc(q.e)+'</div>':'')+
 (assess?'<form><label>自评分（满分 '+q.points+' 分）<input type="number" required step="0.5" min="0" max="'+q.points+'" value="'+(q.r?.score??'')+'"></label><small>满分自动移入回收站，未满分保留在练习区并加入错题本。</small><button class="primary">保存自评</button></form>':'<button class="primary" onclick="'+(back?'recycleBin()':'dlg.close()')+'">'+(back?'返回回收站':'继续练习')+'</button>'))
 if(assess)$('dialog form').onsubmit=async e=>{
  e.preventDefault()
  const score=$('dialog form input').valueAsNumber
  const result=await submitAnswer(q,score)
  if(!result)return
  q.r=result;q.w=!result.ok;dlg.close()
  if(result.ok)return archive(q,true)
  save();render();essayReview(q,false,false)
 }
}
async function grade(){
 if(view[pos].essay)return essayReview(view[pos],false,true)
let q=view[pos];if(q.practice){archive(q);return}if(q.pending)return review(q);if(q.r)return
if((q.orgFill||q.dbFill))return gradeBlanks(q)
if(q.d==null||!norm(q.d))return alert('请先作答')
const result=await submitAnswer(q);if(!result)return;const {ok}=result
q.r={ok};q.w=!ok
if(ok)return archive(q,true)
save();render()
if(!q.o.length)return review(q)
if(!ok&&q.o.length){
let label=x=>asList(x).map(i=>choiceLetter(q,i)+' · '+esc(q.o[i])).join('<br>')
modal((q.javaNo||q.javaChoice)&&q.note?'与原卷答案不同':'回答错误','<div class="answer bad">你的答案　'+label(q.d)+'</div><div class="answer good"><strong>'+(answerTitle(q))+'　'+label(q.a)+'</strong></div><h3>答案解析</h3><div class="answer">'+esc(feedback(q))+(q.e||q.why?'<br><br>'+explanation(q):'')+'</div><div class="row"><button class="outline" onclick="dlg.close();retry()">再答一次</button><button class="primary" onclick="dlg.close()">知道了</button></div>')
}
if(mode===3&&ok)document.querySelector('.answer').append('（已移出错题本）')
}
function clearQ(q){delete q.r;delete q.d;delete q.cells}
function retry(){clearQ(view[pos]);save();render()}
function again(){if(view.length&&confirm('清除当前列表的作答并重新开始？错题记录保留，答对后自动移出。')){view.forEach(clearQ);go(0)}}
function next(){if(pos+1<view.length)return go(pos+1)
let pending=view.filter(q=>q.pending).length,practical=view.filter(q=>q.practice).length,i=view.findIndex(q=>!q.pending&&!q.practice&&!q.r),a=view.filter(q=>q.r?.ok).length,b=view.filter(q=>q.r&&!q.r.ok).length
modal('练习进度','<p class="answer">正确 '+a+' 题　错误 '+b+' 题　未答 '+(view.length-a-b-pending-practical)+' 题'+(practical?'　自检 '+practical+' 项':'')+(pending?'　待核对 '+pending+' 题':'')+'</p><button class="primary" onclick="dlg.close();'+(i>=0?'go('+i+')':'change(3)')+'">'+(i>=0?'继续未答题':'查看错题本')+'</button>')}
function modal(title,html){$('dialog h3').textContent=title;$('#body').innerHTML=html;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function subjectForm(rename){
modal(rename?'管理当前科目':'添加科目','<form><label>科目名称<input required maxlength="24" value="'+(rename?esc(sub.name):'')+'"></label><div class="row">'+(rename&&subjects.length>1?'<button type="button" class="danger" onclick="removeSubject()">删除本科目</button>':'')+'<button class="primary">'+(rename?'保存名称':'创建科目')+'</button></div></form>')
$('form').onsubmit=e=>{e.preventDefault();let name=$('form input').value.trim();if(!name||subjects.some(x=>x.name===name&&(!rename||x!==sub)))return alert('请输入不重复的科目名称')
manage(rename?'rename':'create',name)}
}
function removeSubject(){if(confirm('将「'+sub.name+'」从课程列表移除？后端保留题库文件。'))manage('delete')}
let timer
function hideNotice(){clearTimeout(timer);$('#notice').hidden=true}
function archive(q,auto=false){
hideNotice()
q.bin=true
change(mode)
let bar=$('#notice')
bar.innerHTML=(auto?q.essay?'自评满分，':((q.javaNo||q.javaChoice)&&q.note?'符合原卷，请核对解析。':'回答正确，'):'')+'已移入本科目回收站 <button>撤销</button>'
if(q.e||q.why){
 const btn=document.createElement('button')
 btn.textContent='看解析'
 btn.onclick=()=>{hideNotice();review(q)}
 bar.append(btn)
}
bar.hidden=false
bar.querySelector('button').onclick=()=>restore(q)
timer=setTimeout(hideNotice,4500)
}
function restore(q){
hideNotice()
delete q.bin
clearQ(q)
change(mode)
if(!dlg.open&&view.includes(q))go(view.indexOf(q))
if(dlg.open)recycleBin()
}
function recycleBin(){
let rows=data.qs.map((q,i)=>!q.bin?'':'<div class="row item"><span><small>'+modes[type(q)]+' · '+(q.r?.ok?(q.essay?'满分回收':'答对回收'):'手动回收')+'</small>'+esc(q.t)+'</span>'+(q.e||q.why?'<button class="purple" onclick="review(data.qs['+i+'],true)">解析</button>':'')+'<button class="outline purple" onclick="restore(data.qs['+i+'])">恢复</button></div>').join('')
modal(sub.name+' · 回收站','<p class="muted">恢复后可重新作答，原有题目、答案和解析都会保留。</p><div id="list">'+(rows||'<div class="empty">回收站为空</div>')+'</div>')
}
function bank(){
let n=data.qs.filter(q=>!q.bin).length
modal(sub.name+' · 题库管理','<div class="row item"><small>共 '+n+' 题</small><button onclick="recycleBin()">回收站</button><button class="primary" onclick="edit()">＋ 添加题目</button></div><div id="list">'+data.qs.map((q,i)=>q.bin?'':'<div class="row item"><span>'+esc(q.t)+'</span><button class="purple" onclick="edit('+i+')">编辑</button><button onclick="archive(data.qs['+i+']);bank()">回收</button></div>').join('')+'</div>')
}
function fields(){let k=$('#kind').value,f=k==='2';$('#choices').hidden=f||k==='5';$('#hint').textContent=f?($('#kind').dataset.dbfill?'每空可接受答案用 | 分隔，不同空用 ; 分隔'+($('#kind').dataset.dbfill==='upper'?'，要求大写':'，忽略大小写'):$('#kind').dataset.org?'每空可接受答案用 | 分隔，两空用 ; 分隔，忽略大小写和空格':'正确答案（多个可接受答案用 | 分隔，区分大小写）'):k==='4'?'预设正确答案（如 ABC）':k==='5'?($('#kind').dataset.tf?'正确答案（T 对，F 错）':'正确答案（A 对，B 错）'):'预设正确答案（填写选项字母，如 A）'}
function edit(i){
let q=data.qs[i]||{t:'',o:[],a:'',e:''}
if(q.essay){
 modal('编辑主观题','<form>题干<textarea id="title" required>'+esc(q.t)+'</textarea>参考解答<textarea class="essayText" id="exp" required>'+esc(q.a)+'</textarea>满分<input type="number" id="pts" min="1" required value="'+q.points+'"><button class="primary">保存题目</button></form>')
 $('dialog form').onsubmit=e=>{e.preventDefault();q.t=$('#title').value.trim();q.a=$('#exp').value.trim();q.points=$('#pts').valueAsNumber;if(q.r){q.r.score=Math.min(q.points,q.r.score);q.r.ok=q.r.score===q.points;q.w=!q.r.ok}change(mode);bank()}
 return
}
if(q.practice){
 modal('编辑实操自检','<form>操作步骤<textarea id="title" rows="12" required>'+esc(q.t)+'</textarea>核对说明<textarea id="exp" required>'+esc(q.why[0])+'</textarea><button class="primary">保存</button></form>')
 $('form').onsubmit=e=>{e.preventDefault();q.t=$('#title').value.trim();q.why[0]=$('#exp').value.trim();change(mode);bank()}
 return
}
let multiline=q.o.some(x=>x.includes('\n'))
modal(i==null?'添加题目':'编辑题目','<form>题型<select id="kind" onchange="fields()"><option value="1">单选题</option><option value="4">多选题</option><option value="5">判断题</option><option value="2">填空题</option></select>题干<textarea required id="title">'+esc(q.t)+'</textarea><div id="choices">选项'+(multiline?'（每个选项之间单独一行写 ---，可保留代码换行）':'（每行一个，无需字母）')+'<textarea id="opts">'+esc(q.o.join(multiline?'\n---\n':'\n'))+'</textarea></div><span id="hint"></span><input id="key" required value="'+esc(q.pending?'':q.o.length?choiceLetter(q,q.a):q.a)+'">解析（选填）<input id="exp" value="'+esc(q.e)+'"><div class="row"><button type="button" onclick="bank()">返回题库</button><button class="primary">保存题目</button></div></form>')
if(q.pending)$('#exp').value=''
if(q.dbFill)$('#kind').dataset.dbfill=q.upper?'upper':'normal'
if(q.orgFill)$('#kind').dataset.org='1'
if(q.javaNo||q.tf||data.organizationSet1)$('#kind').dataset.tf='1'
$('#kind').value=i==null?[2,4,5].includes(mode)?mode:1:type(q);fields()
$('form').onsubmit=e=>{e.preventDefault()
let t=$('#title').value.trim(),k=$('#kind').value,o=k==='5'?['对','错']:k!=='2'?$('#opts').value.split(multiline?/\n[ \t]*---[ \t]*\n/:'\n').map(v=>v.trim()).filter(Boolean):[],a=$('#key').value.trim()
if(!t||!a)return alert('请填写题干和答案')
if(k==='5'&&$('#kind').dataset.tf)a=({T:'A',F:'B'})[a.toUpperCase()]||a
if(k!=='2'){
 const ids=[...new Set(a.toUpperCase().split('').map(c=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(c)))].sort((x,y)=>x-y)
 if(o.length<2||o.length>26||ids.some(x=>x<0||x>=o.length)||(k==='4'?ids.length<2:ids.length!==1))return alert('请检查选项和答案字母，多选题至少设两个正确答案。')
 a=k==='4'?ids:ids[0]
}
if(k==='2'&&(q.orgFill||q.dbFill)&&(a.split(';').length!==q.a.split(';').length||a.split(';').some(x=>!x.trim())))return alert('请保留原题的填空数量，不同空之间用英文分号隔开')
data.qs[i??data.qs.length]={figure:q.figure,dbFill:k==='2'&&q.dbFill,upper:q.upper,swap:q.swap,orgFill:k==='2'&&q.orgFill,id:q.id??++data.uid,tf:k==='5'&&(q.tf||!!data.organizationSet1),javaChoice:q.javaChoice,javaNo:k==='5'?q.javaNo:undefined,source:q.source?.split(' · 参考判分')[0].split(' · 待核对')[0],why:q.t===t&&JSON.stringify(q.o)===JSON.stringify(o)&&JSON.stringify(q.a)===JSON.stringify(a)?q.why:undefined,note:q.note,ref:q.ref,judge:k==='5',t,o,a,e:$('#exp').value.trim()};change(mode);bank()}
}

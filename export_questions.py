import ast,pathlib,re,json,sqlite3,base64,zipfile,collections
P=pathlib.Path
from 题库.bank import api,setup
setup()
courses={x['name']:api('read',x['id'])['data']['qs'] for x in api('subjects')}
out=P('题库导出')
out.mkdir(exist_ok=True)
(out/'registers.png').write_bytes(P('题库/前端/registers.png').read_bytes())
terms="""马克思主义哲学 科学社会主义 政治经济学 历史唯物主义 辩证唯物主义 唯物辩证法 马克思主义中国化 习近平新时代中国特色社会主义思想 中国特色社会主义 中国式现代化 社会主义核心价值观 新民主主义革命 旧民主主义革命 社会主义改造 社会主义初级阶段 社会主义市场经济 毛泽东思想 邓小平理论 科学发展观 三个代表 五四运动 辛亥革命 十月革命 鸦片战争 抗日战争 解放战争 土地革命 统一战线 中国共产党 人类命运共同体 共同富裕 改革开放 新发展理念 全面深化改革 依法治国 党的建设 一带一路 生态文明 国家安全 经济全球化 剩余价值 劳动力 生产关系 生产力 资本主义 民族复兴 新时代 现代化 民主 革命 社会主义 实践 真理 矛盾 认识 物质 意识 哲学 发展 文化 经济 政治 毛泽东 习近平 马克思 恩格斯 列宁 中国
数据库设计 数据字典 数据模型 数据结构 三级模式 模式 外键 主键 主码 候选键 关系模式 完整性 范式 函数依赖 规范化 事务 触发器 存储过程 变量 视图 索引 日志 备份 并发 子查询 连接 约束 排序 聚集函数 空值 查询 关系 SQL Server SQL SELECT WHERE CHECK NULL DELETE INSERT UPDATE
基本数据类型 多态 重载 重写 覆盖 构造方法 构造函数 继承 子类 父类 抽象类 接口 异常 线程 数组 字符串 包装类 集合 封装 访问权限 修饰符 静态 编译 运行 输出 方法 成员 对象 变量 类 String static final public JDK JVM
寄存器堆 寄存器 直接映射 组相联 Cache MIPS 补码 存储器 中断 汇编 指令 CPU 二进制 十进制 位数 局部性 溢出 运算器 字节 导数 积分 极限 级数 切线 矩阵 行列式 函数""".split()
def dump(name,obj):
 (out/(name+'.json')).write_text(json.dumps(obj,ensure_ascii=False,indent=2),'utf-8')
rows=[];extra={}
for name,qs in courses.items():
 part=[]
 for q in qs:
  i=f'{len(rows)+1:03d}'
  t,o,a=q['t'],q['o'],q['a']
  kind='主观题' if q.get('essay') else '实操自检' if q.get('practice') else '判断题' if q.get('judge') else '多选题' if isinstance(a,list) else '单选题' if o else '填空题'
  opts=dict(zip('TF' if q.get('tf') or q.get('javaNo') else 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',o))
  assert len(opts)==len(o)
  if a is None:ans=txt=None
  elif o:
   ids=a if isinstance(a,list) else [a]
   ans=''.join(list(opts)[j] for j in ids)
   txt='；'.join(o[j] for j in ids)
  elif kind=='填空题':
   ans=txt='；'.join(x.split('|')[0] for x in a.split(';'))
  else:ans=txt=a
  kw=[name]
  for token in terms:
   if token.lower() in t.lower() and not any(token.lower() in z.lower() for z in kw):kw.append(token)
   if len(kw)==4:break
  if len(kw)==1:kw.append('英语练习' if name=='大学英语' else kind)
  row=dict(id=i,type=kind,question=t,options=opts,answer=ans,answer_text=txt,keywords=kw)
  part.append(row);rows.append(row)
  extra[i]={k:q[k] for k in ['e','why','note','source','pending','suggested','upper','swap','points'] if q.get(k)!=None}
  if kind=='填空题':extra[i]['accepted_answers']=[x.split('|') for x in a.split(';')]
  if q.get('figure'):extra[i]['image']='registers.png'
 dump(re.sub(r'[<>:"/\\|?*]', '_', name),part)
 print(name,len(part))
dump('全部题目',rows)
dump('解析与补充信息',extra)
assert len(json.loads((out/'全部题目.json').read_text('utf-8')))==len(extra)==len(rows)
print(len(rows),collections.Counter(x['type'] for x in rows),[x['id'] for x in rows if x['answer']==None])
with zipfile.ZipFile('全部题库.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in out.iterdir():z.write(f,f.name)
assert zipfile.ZipFile('全部题库.zip').testzip()==None
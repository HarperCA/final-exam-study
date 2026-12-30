from pathlib import Path
import json,sqlite3,re,uuid,unicodedata,os
from contextlib import contextmanager
root=Path(__file__).resolve().parent
folder=Path(os.environ.get('STUDY_DATA',root/'数据'))
folder.mkdir(exist_ok=True)
seeds=json.loads((root/'初始题库.json').read_text('utf8'))
flags={'organization':'organizationSet1','database':'dbCourse1','java':'javaCourse1','marxism':'marxSet1'}
def encode(x):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
def check(ok,msg='请求参数无效'):
    if not ok: raise ValueError(msg)
@contextmanager
def workspace(user):
    path=folder if user==1 else folder/'users'/str(user)
    path.mkdir(parents=True,exist_ok=True)
    token=current.set(path)
    try:yield
    finally:current.reset(token)

from contextvars import ContextVar
current=ContextVar('workspace',default=folder)
@contextmanager
def connect(key):
    check(re.fullmatch(r'(?:organization|java|database|marxism|course[0-3]|s[0-9a-f]{1,40}|catalog)',key))
    db=sqlite3.connect(current.get()/(key+'.sqlite3'),timeout=10)
    try:
        with db:
            db.execute('BEGIN IMMEDIATE')
            yield db
    finally:db.close()
def init_course(k,d):
    with connect(k) as db:
        db.execute('CREATE TABLE IF NOT EXISTS state(rev INTEGER, body TEXT)')
        db.execute('CREATE TABLE IF NOT EXISTS questions(id INTEGER PRIMARY KEY, body TEXT)')
        db.execute('CREATE TABLE IF NOT EXISTS history(rev INTEGER, action TEXT, detail TEXT, time DEFAULT CURRENT_TIMESTAMP)')
        if db.execute('SELECT 1 FROM state').fetchone():return
        qs=d.pop('qs')
        for i,q in enumerate(qs,1):
            q.setdefault('id',i)
            db.execute('INSERT INTO questions VALUES(?,?)',(q['id'],encode(q)))
        d.update(uid=max([q['id'] for q in qs]+[0]),courseId=k,organizationSet1=k=='organization')
        db.execute('INSERT INTO state VALUES(0,?)',(encode(d),))
def setup():
    with connect('catalog') as c:
        c.execute('CREATE TABLE IF NOT EXISTS subjects(id TEXT PRIMARY KEY,name TEXT,deleted INTEGER DEFAULT 0)')
        for k,(name,qs) in seeds.items():
            d=dict(qs=[q.copy() for q in qs],mode=0,c=[0]*8,tabs=[{} for _ in range(8)])
            legacy=root.parent/'database-progress.sqlite3'
            if k=='database' and current.get()==folder and legacy.exists():
                old=sqlite3.connect(legacy)
                row=old.execute('SELECT rev,body FROM history ORDER BY id DESC LIMIT 1').fetchone()
                old.close()
                if row:
                    d=json.loads(row[1]);d['legacyRev']=row[0]
            init_course(k,d)
            c.execute('INSERT OR IGNORE INTO subjects(id,name) VALUES(?,?)',(k,name))
def catalog(c):
    return [dict(id=k,name=n) for k,n in c.execute('SELECT id,name FROM subjects WHERE deleted=0 ORDER BY rowid')]
def subject(c,k):
    check(any(x['id']==k for x in catalog(c)),'科目不存在或已移除')
def manage(c,k,p):
    action=p['action']
    if action=='delete':
        subject(c,k)
        check(len(catalog(c))>1,'至少保留一门课程')
        c.execute('UPDATE subjects SET deleted=1 WHERE id=?',(k,))
        return catalog(c)
    name=p['name'].strip()
    check(0<len(name)<=24 and all(x['name']!=name or x['id']==k for x in catalog(c)),'科目名称为空、过长或重复')
    if action=='create':
        k='s'+uuid.uuid4().hex
        init_course(k,dict(qs=[],mode=0,c=[0]*8,tabs=[{} for _ in range(8)]))
        c.execute('INSERT INTO subjects(id,name) VALUES(?,?)',(k,name))
    else:
        check(action=='rename');subject(c,k)
        c.execute('UPDATE subjects SET name=? WHERE id=?',(name,k))
    return dict(id=k,name=name)
def norm(v):return unicodedata.normalize('NFKC',str(v)).strip().replace('−','-')
def grade(q,v):
    check(not any(q.get(x) for x in ('essay','practice','pending')),'此题不能自动判分')
    if q['o']:return dict(ok=v==q['a'])
    if not (q.get('orgFill') or q.get('dbFill')):
        return dict(ok=norm(v) in map(norm,q['a'].split('|')))
    def clean(a):
        t=norm(a)
        if q.get('orgFill'):return ''.join(t.split()).lower()
        t=re.sub(r'\s*([()])\s*',r'\1',' '.join(t.split()))
        return t if q.get('upper') else t.lower()
    keys=[a.split('|') for a in q['a'].split(';')]
    check(isinstance(v,list) and len(v)==len(keys) and all(x and clean(x) for x in v),'请填完所有空')
    def score(keys):return [clean(x) in map(clean,a) for x,a in zip(v,keys)]
    j=q.get('swap')
    if isinstance(j,int):
        alt=keys.copy();alt[j:j+2]=reversed(alt[j:j+2])
        if sum(score(alt))>sum(score(keys)):keys=alt
    parts=score(keys)
    return dict(ok=all(parts),parts=parts,keys=keys)
def validate(q):
    check(type(q['id']) is int and q['id']>0 and isinstance(q['t'],str) and q['t'].strip() and isinstance(q['o'],list))
    if q.get('pending'):return
    a=q['a']
    if q['o']:
        ids=a if isinstance(a,list) else [a]
        check(ids and all(type(i)==int and 0<=i<len(q['o']) for i in ids),'答案与选项不匹配')
    else:check(isinstance(a,str) and a.strip())
def migrate(db,k,d,p,rev):
    src=p['data']
    if k=='database' and d.get('legacyRev') and src.get('syncRev')==d['legacyRev']:
        return
    check(k!='database' or not d.get('legacyRev') or src.get('syncBase')==d['legacyRev'] or src.get('syncRev')==d['legacyRev'],'数据库版本存在冲突，原记录保留')
    check(not rev,'后端已有新版记录，保留原浏览器副本')
    check(not any(src.get(f) for key,f in flags.items() if key!=k),'旧题库科目标记冲突')
    old=src['qs']
    if k in seeds:
        original={q['t'] for q in seeds[k][1]}
        foreign={q['t'] for key,(_,qs) in seeds.items() if key!=k for q in qs}-original
        check(not any(q['t'] in foreign for q in old),'旧记录含其他课程的题目，暂停导入')
    check(len(old)>=db.execute('SELECT count(*) FROM questions').fetchone()[0],'旧题库不完整，保留原浏览器副本')
    check(len(set(q['id'] for q in old))==len(old))
    for q in old:validate(q)
    db.execute('DELETE FROM questions')
    db.executemany('INSERT INTO questions VALUES(?,?)',[(q['id'],encode(q)) for q in old])
    d.update({a:src[a] for a in ['tabs','mode','c','uid'] if a in src})
    d['uid']=max([d['uid']]+[q['id'] for q in old])
def api(action,k='',p=None):
    p=p or {}
    with connect('catalog') as c:
        if action=='subjects':return catalog(c)
        if action=='manage':return manage(c,k,p)
        if action=='migrate' and re.fullmatch('s[0-9]{13}',k) and not c.execute('SELECT 1 FROM subjects WHERE id=?',(k,)).fetchone():
            name=p['name'][:24]
            if any(x['name']==name for x in catalog(c)):name=name[:16]+'（旧版）'
            init_course(k,dict(qs=[],mode=0,c=[0]*8,tabs=[{} for _ in range(8)]))
            c.execute('INSERT INTO subjects(id,name) VALUES(?,?)',(k,name))
        subject(c,k)
        with connect(k) as db:
            rev,raw=db.execute('SELECT rev,body FROM state').fetchone()
            d=json.loads(raw)
            check(d['courseId']==k,'科目不匹配')
            if action=='read':
                d['qs']=[json.loads(x[0]) for x in db.execute('SELECT body FROM questions ORDER BY id')]
                return dict(rev=rev,data=d)
            if action=='version':return rev
            if action=='migrate':
                migrate(db,k,d,p,rev)
                detail='旧版导入'
            else:
                check(p['rev']==rev,'进度冲突，请刷新后重试')
                if action=='grade':
                    row=db.execute('SELECT body FROM questions WHERE id=?',(p['id'],)).fetchone()
                    check(row,'题目不存在')
                    q=json.loads(row[0])
                    if q.get('essay'):
                        score=p.get('score')
                        check(type(score) in (int,float) and 0<=score<=q['points'] and score*2%1==0,'自评分无效')
                        check((p['answer'] or '').strip() or any(v.strip() for v in q.get('cells',{}).values()),'请先作答')
                        result=dict(score=score,ok=score==q['points'])
                    else:
                        result=grade(q,p['answer'])
                    q.update(d=p['answer'],r={a:b for a,b in result.items() if a!='keys'},w=not result['ok'])
                    if result['ok']:q['bin']=True
                    db.execute('UPDATE questions SET body=? WHERE id=?',(encode(q),q['id']))
                    detail=encode(p)
                else:
                    check(action=='save')
                    for a in ('tabs','mode','c'):
                        if a in p:d[a]=p[a]
                    check(type(d['mode']) is int and 0<=d['mode']<8 and len(d['tabs'])>=8 and len(d['c'])>=8)
                    for q in p.get('questions',[]):
                        validate(q)
                        check(q['id']<=d['uid']+1,'题号无效')
                        d['uid']=max(q['id'],d['uid'])
                        db.execute('INSERT OR REPLACE INTO questions VALUES(?,?)',(q['id'],encode(q)))
                    detail=encode([q['id'] for q in p.get('questions',[])])
            db.execute('UPDATE state SET rev=?,body=?',(rev+1,encode(d)))
            db.execute('INSERT INTO history(rev,action,detail) VALUES(?,?,?)',(rev+1,action,detail))
            return dict(rev=rev+1,result=result if action=='grade' else None)


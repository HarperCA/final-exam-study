import hashlib, time, secrets, sqlite3, re
from contextlib import closing
from bank import folder, workspace, setup, api, check

class Unauthorized(Exception): pass

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

def password(value, salt=None):
    if salt is None:
        check(isinstance(value,str) and 6<=len(value)<=12,'密码长度应为 6 至 12 位')
    salt=salt or secrets.token_hex(16)
    return salt+':'+hashlib.scrypt(value.encode(),salt=salt.encode(),n=32768,r=8,p=3,maxmem=67108864).hex()

def valid(value,stored):
    return isinstance(value,str) and 6<=len(value)<=128 and secrets.compare_digest(password(value,stored.split(':')[0]),stored)

def database():
    return sqlite3.connect(folder/'accounts.sqlite3',timeout=15)

def initialize():
    with closing(database()) as db, db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT UNIQUE COLLATE NOCASE,pw TEXT,disabled INTEGER DEFAULT 0);
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
        CREATE TABLE IF NOT EXISTS attempts(ip TEXT,ts INTEGER);
        """)
        db.execute('BEGIN IMMEDIATE')
        if not db.execute('SELECT 1 FROM users').fetchone():
            pw=secrets.token_urlsafe(9)
            with (folder/'管理员初始密码.txt').open('x',encoding='utf8') as f:
                f.write('admin\n'+pw+'\n')
            db.execute('INSERT INTO users(id,name,pw) VALUES(1,"admin",?)',(password(pw),))
    setup()

def progress(uid):
    with workspace(uid):
        rows=[]
        for item in api('subjects'):
            qs=api('read',item['id'])['data']['qs']
            rows.append(dict(name=item['name'],total=len(qs),done=sum(bool(q.get('r')) for q in qs),wrong=sum(bool(q.get('w')) for q in qs)))
        return rows

def create_user(db,p):
    n=p['name'].strip()
    check(re.fullmatch(r'[\w.-]{2,32}',n),'用户名需为 2 至 32 位文字、数字、点、横线或下划线')
    try:i=db.execute('INSERT INTO users(name,pw) VALUES(?,?)',(n,password(p['password']))).lastrowid
    except sqlite3.IntegrityError:raise ValueError('用户名已存在')
    with workspace(i):setup()
    return i

def dispatch(obj,token,ip):
    action=obj['action']
    p=obj.get('params') or {}
    now=int(time.time())
    with closing(database()) as db, db:
        if action=='register':
            key='signup:'+ip
            db.execute('DELETE FROM attempts WHERE ts<?',(now-3600,))
            check(db.execute('SELECT count(*) FROM attempts WHERE ip=?',(key,)).fetchone()[0]<10,'注册次数过多，请一小时后重试')
            db.execute('INSERT INTO attempts VALUES(?,?)',(key,now))
            db.commit()
            create_user(db,p)
            return True
        if action=='login':
            db.execute('DELETE FROM attempts WHERE ip=? AND ts<?',(ip,now-300))
            check(db.execute('SELECT count(*) FROM attempts WHERE ip=?',(ip,)).fetchone()[0]<12,'尝试过多，请稍后再试')
            db.execute('INSERT INTO attempts VALUES(?,?)',(ip,now))
            db.commit()
            row=db.execute('SELECT id,name,pw FROM users WHERE name=? AND disabled=0',(p['name'].strip(),)).fetchone()
            check(row and valid(p['password'],row[2]),'账号或密码错误，或账号已停用')
            token=secrets.token_urlsafe(32)
            db.execute('DELETE FROM sessions WHERE expires<=?',(now,))
            db.execute('INSERT INTO sessions SELECT ?,id,? FROM users WHERE id=? AND pw=? AND disabled=0',(digest(token),now+604800,row[0],row[2]))
            db.execute('DELETE FROM attempts WHERE ip=?',(ip,))
            return dict(token=token)
        row=db.execute('SELECT id,name,pw FROM users JOIN sessions ON uid=id WHERE token=? AND expires>? AND disabled=0',(digest(token),now)).fetchone()
        if not row:raise Unauthorized()
        uid,name,pw=row
        if action=='me':return dict(name=name,admin=uid==1)
        if action=='logout':
            db.execute('DELETE FROM sessions WHERE token=?',(digest(token),))
            return True
        if action=='change':
            check(valid(p['old'],pw),'原密码错误')
            check(db.execute('UPDATE users SET pw=? WHERE id=? AND pw=?',(password(p['password']),uid,pw)).rowcount,'请重新登录')
            db.execute('DELETE FROM sessions WHERE uid=?',(uid,))
            return True
        if action in ('subjects','manage','grade','read','version','save'):
            with workspace(uid):return api(action,obj.get('course',''),p)
        check(uid==1,'需要管理员权限')
        if action=='users':
            return [dict(id=i,name=n,disabled=d) for i,n,d in db.execute('SELECT id,name,disabled FROM users')]
        if action=='createUser':return create_user(db,p)
        i=p['id']
        check(type(i)==int and db.execute('SELECT 1 FROM users WHERE id=?',(i,)).fetchone(),'账号不存在')
        if action=='progress':return progress(i)
        check(i!=1,'请通过修改密码管理本人账号')
        if action=='disable':
            check(type(p['disabled']) is bool)
            db.execute('UPDATE users SET disabled=? WHERE id=?',(p['disabled'],i))
        elif action=='reset':
            db.execute('UPDATE users SET pw=? WHERE id=?',(password(p['password']),i))
        else:raise ValueError('未知操作')
        db.execute('DELETE FROM sessions WHERE uid=?',(i,))
        return True

import secrets
password=secrets.token_urlsafe(8)
import os,tempfile,subprocess,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as tmp:
 os.environ.update(STUDY_DATA=tmp,STUDY_PORT='18769')
 proc=subprocess.Popen([sys.executable,'server.py'])
 try:
  with sync_playwright() as w:
   b=w.chromium.launch(channel='msedge')
   def login(name,pw):
    page=b.new_page()
    page.set_default_timeout(4500)
    page.on('pageerror',lambda e:print(e))
    page.goto('http://127.0.0.1:18769/')
    page.fill('[name=name]',name)
    page.fill('[name=password]',pw)
    page.click('#signIn button')
    page.wait_for_selector('main')
    return page
   reg=b.new_page()
   reg.set_default_timeout(5000)
   reg.goto('http://127.0.0.1:18769/')
   reg.click('text=忘记密码')
   reg.wait_for_selector('text=请联系管理员重置密码')
   reg.click('text=注册账号')
   reg.fill('[name=name]','student')
   reg.fill('[name=password]',password)
   reg.fill('[name=confirm]',password+'x')
   reg.click('text=立即注册')
   reg.wait_for_selector('text=两次输入的密码不一致')
   reg.fill('[name=confirm]',password)
   reg.click('text=立即注册')
   reg.wait_for_selector('text=注册成功')
   student=login('student',password)
   assert student.evaluate("()=>callBank('me').then(m=>!m.admin)")
   assert student.evaluate("password=>callBank('register','',{name:'student',password}).then(()=>false,e=>e.message==='用户名已存在')",password)
   a=login('admin',Path(tmp,'管理员初始密码.txt').read_text().splitlines()[1])
   a.click('text=用户管理')
   for n in ['alice','bob']:
    a.fill('dialog [name=name]',n)
    a.fill('dialog [name=password]',password)
    a.click('text=创建账号')
    a.wait_for_selector('.accountLine:has-text("'+n+'")')
   x,y=[login(n,password) for n in ['alice','bob']]
   def call(page,act,p={}):return page.evaluate("([a,p])=>callBank(a,'java',p)",[act,p])
   assert call(x,'version')==call(y,'version')==0
   call(x,'grade',dict(id=1,answer=0,rev=0))
   call(y,'save',dict(mode=3,rev=0))
   assert call(x,'read')['data']['mode']==0 and not call(y,'read')['data']['qs'][0].get('r')
   assert x.evaluate("()=>callBank('users').then(()=>false,()=>true)")
   a.locator('.accountLine').nth(2).locator('button').first.click()
   a.wait_for_selector('text=已判 1 / 262')
   call(a,'disable',dict(id=3,disabled=True))
   assert x.evaluate("()=>callBank('subjects').then(()=>false,()=>true)")
   x.wait_for_selector('#signIn')
   y.click('text=退出登录')
   y.wait_for_selector('#signIn')
   print('PASS')
   b.close()
 finally:
  proc.terminate()
  proc.wait()

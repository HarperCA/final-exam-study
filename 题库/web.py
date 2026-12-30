from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from bank import api,setup,root,encode
import os,json,secrets,mimetypes,traceback
port=int(os.environ.get('STUDY_PORT',18761))
origin='http://127.0.0.1:'+str(port)
from accounts import dispatch,initialize,Unauthorized
origin=os.environ.get('STUDY_ORIGIN',origin)
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def reply(self,n,x,mime='application/json'):
        raw=x if isinstance(x,bytes) else encode(x).encode()
        self.send_response(n)
        self.send_header('Content-Type',mime)
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Content-Length',str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)
    def do_OPTIONS(self):self.reply(200,{})
    def do_GET(self):
        if self.headers.get('Host')!=origin.split('//')[1]:return self.reply(403,{})
        name=self.path.split('?')[0][1:] or 'index.html'
        if name not in ('index.html','app.js','api.js','style.css','registers.png','account.js'):return self.reply(404,{})
        mime={'js':'text/javascript','css':'text/css','html':'text/html','png':'image/png'}[name.split('.')[-1]]
        self.reply(200,(root/'前端'/name).read_bytes(),mime)
    def do_POST(self):
        if self.headers.get('Host')!=origin.split('//')[1]:return self.reply(403,{})
        if self.path!='/api' or self.headers.get('Origin')!=origin or self.headers.get('X-Study')!='1':return self.reply(403,{})
        try:
            n=int(self.headers.get('Content-Length',0))
            if not 0<n<16000000:raise ValueError('请求大小不合法')
            obj=json.loads(self.rfile.read(n))
            result=dispatch(obj,self.headers.get('X-Session',''),self.headers.get('X-Real-IP',self.client_address[0]))
        except Unauthorized:return self.reply(401,{'error':'请重新登录'})
        except (ValueError,KeyError,TypeError,IndexError) as e:return self.reply(400,{'error':str(e)})
        except Exception:
            traceback.print_exc()
            return self.reply(500,{'error':'数据库操作失败'})
        self.reply(200,result)
def start():
    initialize()
    ThreadingHTTPServer(('127.0.0.1',port),Handler).serve_forever()


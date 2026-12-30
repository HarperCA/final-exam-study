from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent/'题库'))
from web import start
if __name__=='__main__':start()

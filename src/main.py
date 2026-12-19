'''
main script to generate secret santa pool, send emails to participant, flush the sent emails

can't cheat ! hehe

Credentials: set SANTA_GMAIL and SANTA_GMAIL_PASSWORD in the environment
or in a .env file at the repo root (see .env.example) to prefill the form.

example : python src/main.py
'''

import sys
from os import path
sys.path.append( path.dirname( path.dirname( path.abspath(__file__) ) ) )

if __name__ == '__main__':
    from lib.qtgui import MyWidget
    

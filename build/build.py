# Builds the public site (index.html) from the artifact version of the game.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'src', 'mandate-of-the-sages.html')
OUT = os.path.join(HERE, '..', 'index.html')
s = open(SRC).read()
shim = open(os.path.join(HERE, 'shim.js')).read()

def rep(a, b, n=1):
    global s
    c = s.count(a)
    if c != n:
        sys.exit(f'expected {n} of {a[:70]!r}, found {c}')
    s = s.replace(a, b)

head = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
        '<meta name="description" content="Mandate of the Sages: a live class game for Classical Chinese Philosophy.">\n'
        '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 32 32%27%3E%3Crect width=%2732%27 height=%2732%27 rx=%277%27 fill=%27%23d9432a%27/%3E%3C/svg%3E">\n')
rep('<meta name="claude:viewport-fit-sides" content="cover">\n', '')
s = head + s
rep('</style>', 'body{margin:0}\n</style>\n</head>\n<body>')
rep('<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"></script>',
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"></script>\n'
    '<script src="https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js"></script>\n<script>\n' + shim + '</script>')
rep("const JOIN_URL='https://claude.ai/artifact/15v7Ddkh1n3JysQ6vM5xuj';", "const JOIN_URL=MQ.joinUrl();")
# lobby: show the code instead of the Claude sign-in note
rep("""<div class="url">${esc(JOIN_URL.replace('https://',''))}</div><p class="mute" style="font-size:14px;margin-top:4px">Sign in to Claude on your phone first.</p>""",
    """<div class="url">${esc(MQ.shortUrl())}</div><p class="mute" style="font-size:15px;margin-top:6px">No QR? Open the link and enter game code <b style="color:var(--text);font-size:20px;letter-spacing:.08em">${esc(MQ.code)}</b></p>""")
# join screen: code entry when no game code, connection message otherwise
rep(""":`<div class="pcard"><b>The live game isn't available here.</b><p class="mute" style="margin-top:6px;font-size:15px">Everyone needs to be signed in to Claude and invited to this page. You can still practice on your own.</p></div>`}""",
    """:MQ.code?`<div class="pcard"><b>Connecting to game ${esc(MQ.code)}…</b><p class="mute" style="margin-top:6px;font-size:15px">${roomState==='off'?'Couldn\\'t reach the game server. Check your Wi‑Fi and reload, or practice on your own.':'One moment.'}</p></div>`
   :`<form id="cf" class="pcard" style="display:grid;gap:14px"><div class="field"><label for="gcode">Game code</label><input id="gcode" maxlength="8" autocomplete="off" autocapitalize="characters" placeholder="On the big screen" style="text-transform:uppercase;letter-spacing:.12em;font-weight:700"></div><button class="btn acc wide" type="submit">Find the game</button></form>`}""")
rep("""<button class="link" id="host">Host on this screen</button>""", """<button class="link" id="host">${MQ.code?'Host a new game':'Host a game'}</button>""")
rep("""  app.querySelector('#host').onclick=()=>{role='host';newHost();send();renderHost();hostLoop()};""",
    """  app.querySelector('#host').onclick=()=>{if(MQ.host&&room){role='host';newHost();send();renderHost();hostLoop()}else MQ.newHost()};
  const cf=app.querySelector('#cf');if(cf)cf.onsubmit=e=>{e.preventDefault();if(!MQ.goCode(app.querySelector('#gcode').value))app.querySelector('#gcode').focus()};""")
rep("""app.querySelector('#back').onclick=()=>{role=null;""", """app.querySelector('#back').onclick=()=>{MQ.leaveHost();role=null;""")
# boot: hosts come back straight into host mode
rep("""    },()=>{});
    if(!role)renderJoin();""", """    },()=>{});
    if(MQ.host&&!role){role='host';newHost();send();renderHost();hostLoop()}else if(!role)renderJoin();""")
rep("""  claude.use('room').then(r=>{clearTimeout(watchdog);""", """  if(MQ.host)app.innerHTML='<div class="phone"><div class="pbody"><div class="pcard">Starting game '+MQ.code+'…</div></div></div>';
  claude.use('room').then(r=>{clearTimeout(watchdog);""")
s = s.rstrip() + '\n</body>\n</html>\n'
open(OUT, 'w').write(s)
print('wrote', OUT, len(s), 'bytes')

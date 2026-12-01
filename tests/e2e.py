# 端到端测试：教程、三种模式、今日星图与挑战码、幽灵、各弹层、逆行季。
# 用法：python3 -m http.server 8765 &  然后  python3 tests/e2e.py（需要 pip install playwright && playwright install chromium）
import asyncio,json,os
from playwright.async_api import async_playwright
URL=os.environ.get('ORBITA_URL','http://localhost:8765/')
OUT=os.path.join(os.path.dirname(__file__),'shots')+'/'
async def main():
    os.makedirs(OUT,exist_ok=True)
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox'])
        pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
        errs=[];pg.on('pageerror',lambda e:errs.append('PE '+str(e)));pg.on('console',lambda m:m.type=='error' and errs.append('CE '+m.text))
        ev=pg.evaluate; shot=lambda n:pg.screenshot(path=OUT+n+'.png')
        await pg.goto(URL+'#debug');await pg.wait_for_timeout(1000)
        await pg.click('#s1');await pg.wait_for_timeout(300)
        # A tutorial
        await pg.click('#playBtn');t=0;last=-1
        while t<70000:
            st=await ev("({b:__o.G.bullet,i:__o.G.tutI,k:__o.G.kind})")
            if st['k']!='tut':break
            if st['b']: await pg.keyboard.press('Space')
            if st['i']!=last:
                last=st['i']
                if st['i']==7: await pg.wait_for_timeout(1500);await shot('a_tutfinal');await pg.click('#tutGo');break
            await pg.wait_for_timeout(40);t+=40
        print('A tut ->',await ev("__o.G.kind"),'S.tut',await ev("__o.S.tut"))
        await ev("__o.S.tour=true")  # 主页导览另有专项测试
        # B classic autopilot
        await ev("__o.G.auto=true");await pg.wait_for_timeout(20000);await shot('b_classic')
        print('B score',await ev("__o.G.score"),'mode',await ev("__o.G.mode"),'ev',await ev("JSON.stringify(__o.G.ev)"))
        await ev("__o.G.auto=false;__o.G.inv=0;__o.G.shield=false;__o.G.fever=0")
        for i in range(80):
            if await pg.locator('#again').count() or await pg.locator('#rvNo').count(): break
            await pg.wait_for_timeout(250)
        await pg.wait_for_timeout(600);await shot('b_after')
        if await pg.locator('#rvNo').count(): await pg.click('#rvNo');await pg.wait_for_timeout(500)
        await shot('b_result')
        await pg.click('#hm');await pg.wait_for_timeout(300)
        # C daily
        await pg.click('#dailyBtn');await pg.wait_for_timeout(300);await shot('c_dailysheet')
        await pg.click('#go');await ev("__o.G.auto=true");await pg.wait_for_timeout(15000)
        await ev("__o.G.auto=false;__o.G.inv=0;__o.G.shield=false;__o.G.fever=0")
        for i in range(80):
            if await pg.locator('#again').count() or await pg.locator('#rvNo').count(): break
            await pg.wait_for_timeout(250)
        await pg.wait_for_timeout(500)
        if await pg.locator('#rvNo').count(): await shot('c_revive');await pg.click('#rvNo');await pg.wait_for_timeout(500)
        code=await ev("__o.G.code");print('C code len',len(code),code[:60], 'score',await ev("__o.G.score"))
        await pg.click('#shr');await pg.wait_for_timeout(400);await shot('c_share')
        # D challenge via link
        await pg.goto(URL+'#'+code+'');await pg.wait_for_timeout(300)
        await pg.goto(URL+'?x=1#'+code);await pg.wait_for_timeout(1200);await shot('d_challenge')
        await ev("window.__o||0")
        await pg.click('#acc');await pg.wait_for_timeout(200)
        await pg.goto(URL+'?x=2#debug');await pg.wait_for_timeout(900)
        dec=await ev(f"import('./src/ghost.js').then(m=>{{const c=m.decode('{code}');__o.start('challenge',{{seed:c.seed,diff:c.diff,date:c.date,ghost:c}});return c.sw.length}})")
        print('D ghost switches',dec)
        await ev("__o.G.auto=true");await pg.wait_for_timeout(6000);await shot('d_ghost')
        await pg.wait_for_timeout(9000);await shot('d_ghost2')
        print('D beat',await ev("__o.G.beatGhost"),'alive',await ev("JSON.stringify(__o.G.gs)"))
        await ev("__o.G.auto=false;__o.G.inv=0;__o.G.shield=false;__o.G.fever=0")
        for i in range(80):
            if await pg.locator('#again').count() or await pg.locator('#rvNo').count(): break
            await pg.wait_for_timeout(250)
        if await pg.locator('#rvNo').count(): await pg.click('#rvNo');await pg.wait_for_timeout(500)
        await shot('d_result');await pg.click('#hm')
        # E rush
        await pg.click('[data-m=rush]');await pg.click('#playBtn');await ev("__o.G.auto=true");await pg.wait_for_timeout(5000)
        await ev("__o.G.timeLeft=.2");await pg.wait_for_timeout(800)
        print('E rush ad modal?',await pg.locator('#rxAd').count(),'result?',await pg.locator('#again').count())
        await shot('e_rush_result');await pg.click('#hm')
        # F zen
        await pg.click('[data-m=zen]');await pg.click('#playBtn');await ev("__o.G.auto=true");await pg.wait_for_timeout(5000);await shot('f_zen')
        await pg.click('#pauseBtn');await pg.click('#qt');await pg.wait_for_timeout(500);await shot('f_zen_result');await pg.click('#hm')
        # G sheets
        await pg.click('#passBtn');await pg.wait_for_timeout(300);await shot('g_pass');await pg.click('#cl')
        await pg.click('#taskBtn');await pg.wait_for_timeout(300);await shot('g_task');await pg.click('#cl')
        await pg.click('#colBtn');await pg.wait_for_timeout(300);await shot('g_col_skin')
        await pg.click('[data-tab=trail]');await pg.wait_for_timeout(200);await shot('g_col_trail')
        await pg.click('[data-tab=ach]');await pg.wait_for_timeout(200);await shot('g_col_ach');await pg.click('#cl')
        await pg.click('#menuBtn');await pg.wait_for_timeout(200);await shot('g_menu');await pg.click('#mMon');await pg.wait_for_timeout(200);await shot('g_mon')
        await pg.click('#cl');await pg.click('#mInfo');await pg.wait_for_timeout(200);await shot('g_info');await pg.click('#cl');await pg.click('#cl')
        # I difficulty
        await pg.click('[data-m=classic]');await pg.click('[data-d=hard]');await pg.click('#playBtn');await pg.wait_for_timeout(500)
        print('I hard omega',await ev("__o.G.omega.toFixed(2)"),'dd',await ev("__o.G.dd.id"))
        await pg.click('#pauseBtn');await pg.click('#qt');await pg.wait_for_timeout(300);await pg.click('#hm')
        await shot('i_home')
        # H mirror season
        await pg.goto(URL+'?m=1#season-1-debug');await pg.wait_for_timeout(900)
        await ev("__o.start('classic',{auto:true})");await pg.wait_for_timeout(8000);await shot('h_mirror')
        print('S',await ev("JSON.stringify({dust:__o.S.dust,pass:__o.S.pass,ach:Object.keys(__o.S.ach),games:__o.S.games,mon:__o.S.mon&&__o.S.mon.log.length})"))
        print('errors',errs)
        await b.close()
asyncio.run(main())

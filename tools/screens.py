import asyncio, re, sys
from playwright.async_api import async_playwright
from PIL import Image
theme = sys.argv[1] if len(sys.argv)>1 else 'light'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        ctx = await b.new_context(viewport={"width":360,"height":752}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block")
        await ctx.add_init_script(f"localStorage.setItem('dartpro-theme','{theme}')")
        pg = await ctx.new_page(); errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        shots=[]
        async def shot(n):
            await pg.wait_for_timeout(900); f=f"/tmp/dartpro-L-{theme}-{n}.png"; await pg.screenshot(path=f); shots.append(f)
        await pg.goto("http://localhost:47321/#/play"); await shot("setup")
        # Substanz injizieren: Profil, Freunde, Testspiele (damit Stats/Online/Profil gefuellte Screens zeigen)
        await pg.evaluate("""()=>{const S=window.__DARTPRO.state; S.profiles=[{name:'Raiserhead', accountId: 1}]; S.activeProfile='Raiserhead'; S.friends=[{name:'Marcelincio', userId: 3},{name:'Basti', userId: 7}]; S.statsPlayer='Spieler 1';
        const mk=(d,pts,dts,c180,dblH,dblA)=>({kind:'x01', date:d, players:['Spieler 1','Spieler 2'], results:[{player:'Spieler 1', darts:dts, points:pts, bestVisit:140, counts:{c180:c180, c140:2, c100:5}, first9:{points:150,darts:9}, checkouts:{hits:1,attempts:3}, doubles:{hits:dblH,attempts:dblA}, legsWon:1, legsPlayed:2, visits:12, won:true},{player:'Spieler 2', darts:dts, points:Math.round(pts*0.9), legsWon:1, legsPlayed:2, visits:12}], boardThrows:[{p:'Spieler 1',c:'x',k:'double',n:20,v:40},{p:'Spieler 1',c:'x',k:'double',n:20,v:40},{p:'Spieler 1',c:'x',k:'double',n:16,v:32},{p:'Spieler 1',c:'x',k:'triple',n:20,v:60},{p:'Spieler 1',c:'x',k:'single',n:20,v:20}]});
        const now=Date.now(); S.games.push(mk(new Date(now-2*864e5).toISOString(),401,30,1,2,5), mk(new Date(now-6*864e5).toISOString(),415,32,0,1,4), mk(new Date(now-12*864e5).toISOString(),380,29,0,3,6), mk(new Date(now-30*864e5).toISOString(),360,28,1,2,5));
        window.__DARTPRO.save();}""")
        await pg.wait_for_timeout(300)
        await pg.locator(".setup-card .chip.num").filter(has_text=re.compile("^2$")).first.click()
        await pg.get_by_text("Spiel starten").click(); await pg.wait_for_timeout(800)
        for k in ["20","20","19"]:
            await pg.locator("#pad .padgrid7 .padkey").filter(has_text=re.compile("^"+k+"$")).first.click(); await pg.wait_for_timeout(150)
        await pg.locator(".padact .dbl").click(); await shot("game")
        for r in ["training","stats","online","profile"]:
            await pg.goto("http://localhost:47321/#/"+r); await shot(r)
        print(theme, errs)
        ims=[Image.open(f).resize((360,752)) for f in shots]
        o=Image.new("RGB",(len(ims)*370,752),(90,90,90))
        for i,im in enumerate(ims): o.paste(im,(i*370,0))
        o.save(f"/tmp/dartpro-L-{theme}-alle.png")
        await b.close()
asyncio.run(main())

import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        for theme in ["dark","light"]:
            ctx = await b.new_context(viewport={"width":360,"height":752}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block")
            await ctx.add_init_script("localStorage.setItem('dartpro-theme','" + theme + "')")
            pg = await ctx.new_page(); errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto("http://localhost:47321/#/home"); await pg.wait_for_timeout(600)
            await pg.evaluate("""()=>{window.__DARTPRO.state.games.push({kind:'x01', date:new Date().toISOString(), players:['Raiserhead'], results:[{player:'Raiserhead', darts:30, points:400, bestVisit:140, counts:{c180:1}, first9:{points:150,darts:9}, checkouts:{hits:1,attempts:3}, doubles:{hits:1,attempts:3}, legsWon:1, legsPlayed:1, visits:10}]}); window.__DARTPRO.save(); location.reload();}""")
            await pg.wait_for_timeout(1200)
            m = await pg.evaluate("()=>({sh:document.documentElement.scrollHeight, kpis:[...document.querySelectorAll('.kpi b')].map(e=>e.textContent), empty:!!document.querySelector('.home-empty'), tiles:document.querySelectorAll('.tile').length})")
            print(theme, m, errs)
            await pg.screenshot(path="/tmp/dartpro-home-" + theme + ".png"); await ctx.close()
        await b.close()
asyncio.run(main())

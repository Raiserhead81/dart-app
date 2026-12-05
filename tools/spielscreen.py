import asyncio, re, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        for n in [1,2,4]:
            ctx = await b.new_context(viewport={"width":360,"height":752}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block")
            pg = await ctx.new_page(); errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto("http://localhost:47321/#/play"); await pg.wait_for_timeout(1200)
            await pg.locator(".setup-card .chip.num").filter(has_text=re.compile("^"+str(n)+"$")).first.click()
            await pg.get_by_text("Spiel starten").click(); await pg.wait_for_timeout(1000)
            for k in ["20","20","20"]:
                await pg.locator("#pad .padgrid7 .padkey").filter(has_text=re.compile("^"+k+"$")).first.click(); await pg.wait_for_timeout(150)
            await pg.locator(".padact .trp").click()
            await pg.locator("#pad .padgrid7 .padkey").filter(has_text=re.compile("^19$")).first.click(); await pg.wait_for_timeout(900)
            m = await pg.evaluate("""()=>{const g=document.querySelector('.view-game');const r=e=>e.getBoundingClientRect();return {cls:g.className,kh:g.style.getPropertyValue('--kh'),tf:g.style.transform,padBottom:Math.round(r(document.querySelector('#pad')).bottom),railTop:Math.round(r(document.querySelector('.rail')).top),sh:document.documentElement.scrollHeight,status:document.querySelector('#statusline').textContent, rests:[...document.querySelectorAll('.sb-circle-num')].map(e=>e.textContent)}}""")
            print(n, m, errs)
            await pg.screenshot(path=f"/tmp/dartpro-spiel-{n}.png"); await ctx.close()
        await b.close()
asyncio.run(main())

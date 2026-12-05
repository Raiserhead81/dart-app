import asyncio, re, sys
from playwright.async_api import async_playwright
from PIL import Image
theme = sys.argv[1] if len(sys.argv)>1 else 'light'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        ctx = await b.new_context(viewport={"width":360,"height":752}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block")
        await ctx.add_init_script(f"localStorage.setItem('dartpro-theme','{theme}')")
        pg = await ctx.new_page(); errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        shots=[]
        async def shot(n):
            await pg.wait_for_timeout(900); f=f"/tmp/dartpro-L-{theme}-{n}.png"; await pg.screenshot(path=f); shots.append(f)
        await pg.goto("http://localhost:47321/#/play"); await shot("setup")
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

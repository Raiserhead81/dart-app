import asyncio, re, json
from playwright.async_api import async_playwright
JS = r"""()=>{
const lum=c=>{const m=c.match(/[\d.]+/g);if(!m)return null;const [r,g,b]=m.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return {L:.2126*r+.7152*g+.0722*b,a:m[3]!=null?+m[3]:1}};
const bgOf=e=>{let n=e;while(n){const cs=getComputedStyle(n);const b=cs.backgroundColor;const l=lum(b);if(l&&l.a>.6)return b;if(cs.backgroundImage&&cs.backgroundImage.includes('gradient')){const m=cs.backgroundImage.match(/rgba?\([^)]*\)/);if(m){const q=lum(m[0]);if(q&&q.a>.6)return m[0]}}n=n.parentElement}return getComputedStyle(document.documentElement).backgroundColor};
const out=[];
document.querySelectorAll('#view *, .rail *').forEach(e=>{
 const t=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join('').trim();
 if(!t)return; const r=e.getBoundingClientRect(); if(r.width<2||r.height<2)return;
 const cs=getComputedStyle(e); if(cs.visibility==='hidden'||+cs.opacity<.5)return;
 let o=1,n=e;while(n){o*=+getComputedStyle(n).opacity;n=n.parentElement}
 const f=lum(cs.color),b=lum(bgOf(e)); if(!f||!b)return;
 const cr=(Math.max(f.L,b.L)+.05)/(Math.min(f.L,b.L)+.05);
 const size=parseFloat(cs.fontSize), bold=+cs.fontWeight>=700, large=size>=24||(bold&&size>=18.66);
 const need=large?3:4.5;
 if(cr<need && o>.7) out.push({t:t.slice(0,24),cr:+cr.toFixed(2),need,fg:cs.color,bg:bgOf(e),cls:e.className&&e.className.baseVal===undefined?String(e.className).slice(0,40):''});
});
return out}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        for theme in ['dark','light']:
            ctx = await b.new_context(viewport={"width":360,"height":752}, is_mobile=True, has_touch=True, service_workers="block")
            await ctx.add_init_script(f"localStorage.setItem('dartpro-theme','{theme}')")
            pg = await ctx.new_page()
            async def scan(name):
                await pg.wait_for_timeout(900); r=await pg.evaluate(JS)
                print(f"\n[{theme}/{name}] {len(r)} Befunde")
                for x in r[:14]: print("  ",x)
            await pg.goto("http://localhost:47321/#/play"); await scan("setup")
            await pg.locator(".setup-card .chip.num").filter(has_text=re.compile("^2$")).first.click()
            await pg.get_by_text("Spiel starten").click(); await pg.wait_for_timeout(600)
            await pg.locator("#pad .padgrid7 .padkey").first.click(); await scan("game")
            await pg.locator(".padact .dbl").click(); await scan("game-double")
            for r in ["training","stats","online","profile"]:
                await pg.goto("http://localhost:47321/#/"+r); await scan(r)
            await ctx.close()
        await b.close()
asyncio.run(main())

import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    poses = sys.argv[1].split(',') if len(sys.argv) > 1 else ['landing']
    w, h = (int(x) for x in (sys.argv[2] if len(sys.argv) > 2 else '1280x720').split('x'))
    wait = int(sys.argv[3]) if len(sys.argv) > 3 else 9000
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for pose in poses:
            pg = await b.new_page(viewport={'width': w, 'height': h})
            msgs = []
            pg.on('console', lambda m: msgs.append(f'{m.type}: {m.text}'))
            pg.on('pageerror', lambda e: msgs.append(f'PAGEERROR: {e}'))
            await pg.goto(f'http://localhost:8765/index.html?pose={pose}')
            await pg.wait_for_timeout(wait)
            name = pose.replace(' ', '_')
            await pg.screenshot(path=f'shots/{name}_{w}.png')
            for m in msgs[:15]:
                if 'error' in m.lower() or 'warn' in m.lower(): print(pose, m[:300])
            await pg.close()
        await b.close()
asyncio.run(main())

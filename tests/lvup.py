import asyncio, subprocess, sys, time
from playwright.async_api import async_playwright
import os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Repo-Wurzel
srv = subprocess.Popen([sys.executable,'-m','http.server','8788','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8788/'); await pg.wait_for_timeout(400)
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('lift.v1')); const now=Date.now();
          const id = s.exercises.find(e=>e.name==='Kniebeuge').id; s.workouts=[];
          for (let i=0;i<60;i++) s.workouts.push({id:'x'+i,start:now-i*864e5*2,end:now-i*864e5*2+3600e3,entries:[{exId:id,sets:Array.from({length:6},()=>({kg:100,reps:8}))}]});
          s.game = {level: 9, xp: 4000, ach: []}; localStorage.setItem('lift.v1', JSON.stringify(s)); }""")
        await pg.reload(); await pg.wait_for_timeout(1500); await pg.screenshot(path='lv_up.png'); print('ERR', errs); await b.close()
asyncio.run(main()); srv.terminate()

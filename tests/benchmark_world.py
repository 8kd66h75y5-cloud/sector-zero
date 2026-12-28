"""Optional WebKit/Chromium render probe. Run with the same environment as test_hotfix.py.

This measures a rotating view of 12 animated actors, without advancing combat.
It is a local comparison, not a threshold for real phone hardware.
"""
from test_hotfix import Hotfix


def measure():
    page = Hotfix.page
    print(page.title())
    page.evaluate("""() => {
        profile.quality='auto';
        engine.quality();
        app.start('endless');
        run.wave=5;
        beginWave(run);
        for(let i=0;i<12;i++){
            const angle=i/12*Math.PI*2;
            run.enemies.push({
                id:i+1,kind:['heavy','runner','walker'][i%3],
                x:Math.cos(angle)*7,z:Math.sin(angle)*7,hp:3,
                walk:0,offset:0,slow:0,hit:0,face:i
            });
        }
        window.bench=(duration,adapt)=>new Promise(resolve=>{
            const renderer=engine.renderer;
            let last=0,start=0,n=0,calls=0,triangles=0,max=0;
            function frame(now){
                if(!start)last=start=now;
                const dt=(now-last)/1000;
                last=now;
                if(now-start>=duration)return resolve({
                    n, fps: (1000*n/(now-start)).toFixed(2), calls: Math.round(calls/n),
                    triangles: Math.round(triangles/n), geometry: renderer.info.memory.geometries,
                    ratio: renderer.getPixelRatio(), shadows: renderer.shadowMap.enabled,
                    maxMs: Math.round(max)
                });
                max=Math.max(max,dt*1000);
                run.yaw=2*Math.PI*(now-start)/duration;
                for(const e of run.enemies)e.walk+=dt;
                if(adapt)engine.adapt?.(dt);
                engine.render(run,now/1000,Math.min(dt,.06));
                calls+=renderer.info.render.calls;
                triangles+=renderer.info.render.triangles;
                n++;
                paint(frame);
            }
            paint(frame);
        });
    }""")
    print('warmup', page.evaluate('bench(2000,false)'))
    print('initial', page.evaluate('bench(6000,false)'))
    print('adapt', page.evaluate('bench(5000,true)'))
    print('settled', page.evaluate('bench(6000,true)'))
    if Hotfix.errors:
        raise RuntimeError(Hotfix.errors)


if __name__ == '__main__':
    try:
        Hotfix.setUpClass()
        measure()
    finally:
        Hotfix.doClassCleanups()

"""Run with python tests/test_hotfix.py -v (Python Playwright + Chromium).
Set THREE_MODULE to the path to three@0.160.1/build/three.module.js for offline use.
"""
import os
from pathlib import Path
import shutil
import unittest

from playwright.sync_api import sync_playwright


class Hotfix(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.webkit = os.getenv("BROWSER") == "webkit"
        browser = pw.webkit.launch(executable_path=os.getenv("WEBKIT_EXECUTABLE")) if cls.webkit else pw.chromium.launch(
            executable_path=shutil.which("chromium"),
            args=["--enable-unsafe-swiftshader"],
        )
        cls.addClassCleanup(browser.close)
        page = cls.page = browser.new_page(
            viewport={"width": 844, "height": 390}, has_touch=True, is_mobile=True
        )
        cls.errors = []
        page.on("pageerror", lambda exc: cls.errors.append(str(exc)))
        page.on("console", lambda msg: cls.errors.append(msg.text) if msg.type == "error" else None)
        # Match GitHub Pages project URLs, including their non-root base path.
        base = "https://game.test/sector-zero/"
        root = Path(__file__).resolve().parents[1]

        def serve(route):
            path = route.request.url.removeprefix(base) or "index.html"
            asset = (root / path).resolve()
            if not asset.is_relative_to(root) or not asset.is_file():
                return route.abort()
            route.fulfill(path=asset)

        page.route(base + "**", serve)
        if "THREE_MODULE" in os.environ:
            page.route("**/three@0.160.1/build/three.module.js", lambda r: r.fulfill(
                path=os.environ["THREE_MODULE"], content_type="application/javascript",
                headers={"Access-Control-Allow-Origin": "*"},
            ))
        # Deliver frames explicitly to reproduce two taps between updates.
        page.add_init_script("window.paint = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => { window.tick = cb; return 1 }")
        page.goto(base)
        cls.bind_modules()

    @classmethod
    def bind_modules(cls):
        page = cls.page
        # Import helpers in the test page only. Production modules have no globals.
        page.evaluate("""async () => {
            const {app} = await import('./src/main.js');
            window.app = app;
            for(const path of ['game/self-test','game/run','game/physics','game/enemies','game/data','math','ui/dom']){
                Object.assign(window, await import('./src/'+path+'.js'));
            }
            Object.defineProperties(window,{
                run:{get:()=>app.run},engine:{get:()=>app.engine},
                input:{get:()=>app.controls.state},joyId:{get:()=>app.controls.joyId},
                lookId:{get:()=>app.controls.lookId}
            });
            window.profile=app.profile;
        }""")
        page.wait_for_function("() => !!engine", polling=50)
        cls.ev = staticmethod(page.evaluate)

    def setUp(self):
        self.page.set_viewport_size({"width": 844, "height": 390})
        self.ev("() => { profile.sound=false; app.home(); app.start('mission'); }")

    def tearDown(self):
        errors = self.errors.copy()
        self.errors.clear()
        self.assertEqual(errors, [])

    def test_combat_signals(self):
        self.addCleanup(self.bind_modules)
        self.addCleanup(self.page.reload)
        result=self.ev("""async()=>{
          const {updateSupport,prepareRun}=await import('./src/game/support.js');
          const {effect}=await import('./src/game/combat.js');
          const renderer=engine.renderer, draw=renderer.render;
          const ids=new Set(), counts={};
          let row;
          profile.quality='auto';profile.effects=true;profile.weather=true;profile.reducedEffects=false;engine.quality();
          renderer.render=scene=>{
            row=['ring','facet','box'].map(shape=>{
              const m=scene.getObjectByName('signals-'+shape);
              if(shape==='ring' && run.fx.length===32 && !profile.reducedEffects)
                counts.rain=scene.getObjectByName('sector07-rain').geometry.drawRange.count/2;
              ids.add(m.id);
              if(m.visible!==(m.count>0)||!m.instanceMatrix.array.every(Number.isFinite))throw Error(shape);
              return m.count;
            });
          };
          try{
            for(const op of operators){
              const r=makeRun('mission',operators.indexOf(op));
              prepareRun(r,profile);
              r.cells.push({x:1,y:.3,z:5,id:100});
              r.hp-=5;r.energy-=5;
              updateSupport(r,.016,true);
              r.fx=[];r.droneTime=0;
              engine.render(r,0,.016);counts[op.id]=row;
            }
            run.cells=[{x:1,y:.3,z:5,id:101}];run.scan=4;run.droneTime=2;
            for(const id of ['scout','bastion','medic','harvester']){
              run.droneLook={...run.droneLook,id};
              engine.render(run,0,.016);counts[id]=row;
            }
            run.droneTime=0;
            for(let i=0;i<32;i++)effect(run,0,4,.5,'#ffb788');
            engine.render(run,0,.016);counts.full=row;
            profile.reducedEffects=true;engine.render(run,0,.016);counts.reduced=row;
            run.fx=[];engine.render(run,0,.016);counts.clear=row;
            counts.ids=ids.size;
            return counts;
          }finally{renderer.render=draw}
        }""")
        self.assertEqual(result.pop('rain'),20)
        self.assertEqual(result.pop('ids'),3)
        self.assertEqual(result.pop('full'),[32,128,0])
        self.assertEqual(result.pop('reduced'),[32,0,0])
        self.assertEqual(result.pop('clear'),[0,0,0])
        self.assertEqual(len(result),13)
        for key,row in result.items():
            self.assertGreater(sum(row),0,key)

    def test_sector_lighting_and_particle_reuse(self):
        self.addCleanup(self.bind_modules)
        self.addCleanup(self.page.reload)
        result=self.ev("""()=>{
            for(const s of ['07','12','19','03'])profile.progress['chapter'+s]=3;
            profile.quality='auto';engine.quality();
            const renderer=engine.renderer,draw=renderer.render,rows=[];
            renderer.render=s=>{
                const rain=s.getObjectByName('sector07-rain');
                const motes=s.getObjectByName('sector-motes');
                rows.push([run.sector,!!rain?.visible,!!motes?.visible,
                    motes?.geometry.id,s.fog.color.getHexString(),s.background.getHexString()]);
            };
            try{
                for(const sector of ['03','00','19','12','07','03']){
                    app.start(sector==='07'?'expedition':'expedition-'+sector);
                    run.time=300;engine.render(run,0,.016);
                }
                profile.quality='low';engine.quality();engine.render(run,0,.016);
                return rows;
            }finally{renderer.render=draw}
        }""")
        self.assertEqual([x[:3] for x in result],[
            ['03',False,True],['00',False,True],['19',True,False],
            ['12',False,False],['07',True,False],['03',False,True],['03',False,False]])
        self.assertEqual(len(set(x[3] for x in result)),1)
        self.assertEqual(len(set(x[4] for x in result)),5)
        self.assertEqual(result[0][4:],result[5][4:])
    def test_atmosphere_clock_and_settings(self):
        old=self.ev("localStorage.getItem('sector-zero-reborn')")
        try:
            self.ev("""()=>{profile.quality='auto';engine.quality();app.start('endless');
                run.time=900;tick(100);app.pause()}""")
            def scene():
                return self.ev("""()=>{
                    const renderer=engine.renderer,draw=renderer.render;
                    let result;
                    renderer.render=s=>{
                        const rain=s.getObjectByName('sector07-rain');
                        result=[s.background.getHexString(),s.fog.density,rain?.visible,
                            rain?.geometry.drawRange.count,rain?.geometry.attributes.position.array[1],run.time];
                    };
                    try{engine.render(run,Date.now(),.016);return result}finally{renderer.render=draw}
                }""")
            night=scene()
            self.assertTrue(night[2])
            self.assertEqual(night[3],272)
            self.ev("tick(40000)")
            self.assertEqual(scene(),night)
            self.ev("run.time=300")
            self.assertNotEqual(scene()[0],night[0])
            self.ev("app.home();app.menu.go('settings')")
            self.page.locator('[data-weather]').tap()
            self.ev("app.start('endless')")
            self.assertFalse(scene()[2])
            self.ev("app.home();app.menu.go('settings')")
            self.page.locator('[data-weather]').tap()
            self.page.locator('[data-reducedeffects]').tap()
            self.ev("app.start('endless')")
            self.assertFalse(scene()[2])
            self.page.reload()
            self.bind_modules()
            self.assertEqual(self.ev("[profile.weather,profile.reducedEffects]"),[True,True])
        finally:
            self.ev("v=>v===null?localStorage.removeItem('sector-zero-reborn'):localStorage.setItem('sector-zero-reborn',v)",old)
            self.page.reload()
            self.bind_modules()

    def test_audio_lifecycle(self):
        old=self.ev("localStorage.getItem('sector-zero-reborn')")
        try:
            self.ev("""()=>{app.home();profile.sound=true;app.menu.go('settings');
                window.starts=[];window.mixers=new Set();window.buses=[];
                const C=window.AudioContext||window.webkitAudioContext;
                const create=C.prototype.createGain;
                C.prototype.createGain=function(){
                    mixers.add(this);
                    const g=create.call(this);if(buses.length<4)buses.push(g);return g;
                };
                const start=AudioBufferSourceNode.prototype.start;
                AudioBufferSourceNode.prototype.start=function(...args){
                    starts.push([this.loop,this.buffer.duration]);
                    return start.apply(this,args);
                };
            }""")
            self.assertEqual(self.ev('mixers.size'),0)
            self.page.locator('[data-volume=music]').tap()
            self.page.wait_for_function('starts.some(([loop,d])=>loop&&d>40)',polling=80,timeout=15000)
            self.ev("""()=>{const el=document.querySelector('[data-volume=music]');
                el.value=18;el.dispatchEvent(new Event('input',{bubbles:true}));
                el.dispatchEvent(new Event('change',{bubbles:true}));
                app.start('mission');tick(100);
            }""")
            self.page.wait_for_function('starts.filter(s=>s[0]).length===3',polling=80,timeout=12000)
            self.assertEqual(self.ev("mixers.size"),1)
            self.page.wait_for_function("Math.abs(buses[1].gain.value-.18)<.01",polling=50,timeout=5000)
            self.ev("app.pause()")
            self.page.wait_for_function("[...mixers][0].state==='suspended'",polling=50,timeout=5000)
            self.page.locator('[data-action=resume]').tap()
            self.page.wait_for_function("[...mixers][0].state==='running'",polling=50,timeout=5000)
            self.assertEqual(self.ev('starts.filter(s=>s[0]).length'),3)
            self.ev("app.home();app.menu.go('settings')")
            self.page.locator('[data-sound]').tap()
            self.page.wait_for_function("[...mixers][0].state==='suspended'",polling=50,timeout=5000)
            self.page.reload()
            self.bind_modules()
            self.assertEqual(self.ev("[profile.volume.music,profile.sound]"),[18,False])
        finally:
            self.ev("v=>v===null?localStorage.removeItem('sector-zero-reborn'):localStorage.setItem('sector-zero-reborn',v)",old)
            self.page.reload()
            self.bind_modules()

    def test_existing_self_test(self):
        self.assertTrue(self.ev("selfTest()"))

    def test_camera_wall_and_orbit(self):
        # Inspect the actual camera at the renderer boundary, without drawing each probe.
        failure = self.ev("""() => {
            const renderer=engine.renderer, draw=renderer.render;
            let camera;
            renderer.render=(_,c)=>camera=c;
            try {
                for (const [x,z] of [[-15,-15.43],[-10.57,-15.1],[27.55,3],[8,-7.48],[41.55,18],[-29,-22.43],[23.55,16],[31,8],[6.04,21]]) {
                    engine.render(null,0,.016);
                    run.x=x; run.z=z;
                    for(let i=0;i<80;i++){
                        run.yaw=i*.17;
                        engine.render(run,i/60,1/60);
                        const p=camera.position;
                        for(let j=1;j<=100;j++){
                            const a=x+(p.x-x)*j/100,b=z+(p.z-z)*j/100;
                            if(blocked(a,b,.12)) return {x,z,i,a,b};
                        }
                    }
                }
            } finally {renderer.render=draw}
        }""")
        self.assertIsNone(failure)

    def test_reactor_does_not_trap_enemies(self):
        failure = self.ev("""() => {
            for(const kind of Object.keys(variants)){
                const r=makeRun();
                r.z=2.2;
                const e={x:0,z:-23,kind,slow:0,walk:0,hit:0};
                r.enemies=[e];
                for(let i=0;i<60*45 && r.core===100 && r.hp===r.maxhp;i++)
                    stepEnemy(r,e,1/60);
                if(r.core===100) return {kind,z:e.z};
            }
        }""")
        self.assertIsNone(failure)

    def test_spawn_routes(self):
        failure = self.ev("""() => {
            for(const kind of Object.keys(variants)){
                for(const radius of [23,25.8]) for(let i=0;i<72;i++){
                    const r=makeRun(),a=i*TAU/72;
                    r.z=27;
                    const e={x:radius*Math.sin(a),z:radius*Math.cos(a),kind,slow:0,walk:0,hit:0};
                    if(blocked(e.x,e.z,variants[kind].scale*.43)||dist(r,e)<=8) continue;
                    r.enemies=[e];
                    for(let j=0;j<30*60 && r.core===100 && r.hp===r.maxhp;j++)
                        stepEnemy(r,e,1/30);
                    if(r.core===100 && r.hp===r.maxhp) return {kind,radius,i,x:e.x,z:e.z};
                }
            }
        }""")
        self.assertIsNone(failure)


    def test_pulse_multiple_pointers(self):
        self.ev("""() => {
            window.sendPulse=(type,id)=>$('pulse').dispatchEvent(new PointerEvent(type,{pointerId:id}));
            sendPulse('pointerdown',1);sendPulse('pointerdown',2);
            sendPulse('pointerup',2);sendPulse('lostpointercapture',2);
        }""")
        self.assertTrue(self.ev("input.fire && $('pulse').classList.contains('active')"))
        self.ev("sendPulse('pointercancel',1)")
        self.assertFalse(self.ev("input.fire || $('pulse').classList.contains('active')"))

        # Finger 2 completed a valid tap even though finger 1 was canceled.
        self.ev("run.enemies=[{id:12,kind:'walker',x:0,z:10,hp:4,walk:0,offset:0,slow:0,hit:0}]")
        self.ev("tick(100)")
        self.assertEqual(self.ev("run.bolts.length"), 1)

    def test_tap_between_frames(self):
        self.ev("run.enemies=[{id:12,kind:'walker',x:0,z:10,hp:4,walk:0,offset:0,slow:0,hit:0}]")
        self.page.touchscreen.tap(730, 330)
        self.ev("tick(100)")
        self.assertEqual(self.ev("[run.bolts.length,run.energy,input.fire]"), [1, 92, False])

    def test_simultaneous_move_look_fire_and_cancel(self):
        if self.webkit:
            # WebKit has no CDP endpoint. Use distinct PointerEvents for this sequence.
            self.ev("""() => {
                window.finger=(id,type,pointerId,clientX,clientY)=>$(id).dispatchEvent(
                    new PointerEvent(type,{pointerId,clientX,clientY,pointerType:'touch'}));
                finger('joystick','pointerdown',1,88,316);
                finger('look','pointerdown',2,550,200);
                finger('pulse','pointerdown',3,730,330);
                finger('look','pointermove',2,510,205);
            }""")
            self.assertTrue(self.ev("input.x>0 && run.yaw>0 && input.fire"))
            self.ev("""() => ['joystick','look','pulse'].forEach(
                (id,i)=>finger(id,'pointercancel',i+1,0,0))""")
            self.assertTrue(self.ev("!input.x && !input.fire && joyId===null && lookId===null"))
            return
        cdp = self.page.context.new_cdp_session(self.page)
        try:
            def touch(event, points):
                cdp.send("Input.dispatchTouchEvent", {
                    "type": event,
                    "touchPoints": [dict(x=x,y=y,id=i) for i,(x,y) in enumerate(points)],
                })
            fingers = [(88,316), (550,200), (730,330)]
            for count in range(1,4):
                touch("touchStart", fingers[:count])
            touch("touchMove", [(95,316), (510,205), (730,330)])
            self.assertTrue(self.ev("input.x>0 && run.yaw>0 && input.fire"))
            touch("touchCancel", [])
            self.assertTrue(self.ev("!input.x && !input.fire && joyId===null && lookId===null"))
        finally:
            cdp.detach()

    def test_hud_bounds(self):
        for w,h in [(844,390),(667,375),(568,320),(390,844),(375,667),(320,568)]:
            with self.subTest(w=w,h=h):
                self.page.set_viewport_size({"width":w,"height":h})
                self.page.wait_for_function(
                    "([w,h]) => innerWidth === w && innerHeight === h",
                    arg=[w,h], polling=25, timeout=3000,
                )
                # WebKit can apply visual viewport and CSS media changes on separate paints.
                self.ev("new Promise(done=>paint(()=>paint(()=>done(true))))")
                problems = self.ev("""() => {
                    const m=document.querySelector('.meterbox').getBoundingClientRect();
                    const issues=[];
                    for(const id of ['joystick','pulse','jump','boost','ability','pause']){
                        const b=$(id).getBoundingClientRect();
                        if(b.left<m.right&&b.right>m.left&&b.top<m.bottom&&b.bottom>m.top)
                            issues.push(id+' overlaps meters');
                        if(b.width<44||b.height<44||b.left<0||b.right>innerWidth||b.bottom>innerHeight)
                            issues.push(id+' size');
                        if(!$(id).contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))
                            issues.push(id+' inaccessible');
                    }
                    if(m.bottom>innerHeight||m.left<0||m.right>innerWidth)issues.push('meters');
                    return issues;
                }""")
                self.assertEqual(problems, [])

    def test_hud_wave_and_boot(self):
        self.assertFalse(self.page.locator("#boot").is_visible())
        self.ev("""() => {
            run.phase='upgrade';tick(100);
            document.querySelector('[data-perk]').click();
        }""")
        self.assertEqual(self.ev("[$('wave').textContent,$('goal').textContent]"),
                         ["ВОЛНА 2", "0 / 9 ОЧИЩЕНО"])

    def test_blur_pauses_and_releases(self):
        self.ev("""() => {
            $('pulse').dispatchEvent(new PointerEvent('pointerdown',{pointerId:5}));
            window.dispatchEvent(new Event('blur'));
        }""")
        self.assertEqual(self.ev("[app.status,input.fire]"), ["pause",False])


    def lose_context(self):
        if not self.ev("!!engine.renderer.getContext().getExtension('WEBGL_lose_context')"):
            self.skipTest("WEBGL_lose_context extension unavailable")
        self.ev("""() => {
            const canvas=engine.renderer.domElement;
            window.loss=engine.renderer.getContext().getExtension('WEBGL_lose_context');
            return new Promise(resolve=>{
                canvas.addEventListener('webglcontextlost',()=>resolve(true),{once:true});
                loss.loseContext();
            });
        }""")

    def restore_context(self):
        self.ev("loss.restoreContext()")
        self.page.wait_for_function(
            "() => !engine.renderer.getContext().isContextLost()", polling=50, timeout=5000
        )
        self.ev("tick(400)")

    def test_loss_freezes_play_and_input(self):
        self.ev("tick(100)")
        before = self.ev("run.time")
        self.lose_context()
        try:
            self.page.keyboard.press("Escape")
            self.ev("tick(200)")
            self.assertEqual(self.ev("[app.status,run.time,input.fire]"), ["pause",before,False])
        finally:
            self.restore_context()

    def test_gl_recovery_repeat(self):
        self.ev("run.hp=73;run.credits=12;tick(100)")
        for _ in range(2):
            self.lose_context()
            self.restore_context()
            self.assertFalse(self.ev("$('boot').classList.contains('error')"))
            self.assertEqual(self.ev("[app.status,run.hp,run.credits]"), ["pause",73,12])
            self.assertGreater(self.ev("engine.renderer.info.render.calls"), 0)
            self.ev("""() => {
                document.querySelector('[data-action=resume]').click();
                tick(500);
            }""")
            self.assertEqual(self.ev("app.status"), "game")

    def test_loss_during_upgrade(self):
        self.ev("() => {run.phase='upgrade';tick(100)}")
        options = self.ev("$('overlay').textContent")
        self.lose_context()
        try:
            self.ev("document.querySelector('[data-perk]').click()")
            self.assertEqual(self.ev("app.status"), "upgrade")
        finally:
            self.restore_context()
        self.assertEqual(self.ev("$('overlay').textContent"), options)
        self.ev("document.querySelector('[data-perk]').click()")
        self.assertEqual(self.ev("[app.status,run.wave]"), ["game",2])

    def test_menu_recovery(self):
        self.ev("() => {app.home();app.menu.go('play')}")
        self.lose_context()
        try:
            self.ev("document.querySelector('[data-start=mission]').click()")
            self.assertEqual(self.ev("app.status"), "menu")
        finally:
            self.restore_context()
        self.ev("document.querySelector('[data-start=mission]').click()")
        self.assertEqual(self.ev("app.status"), "game")

    def test_challenge_selection(self):
        old=self.ev("localStorage.getItem('sector-zero-reborn')")
        try:
            self.ev("""()=>{app.home();delete profile.progress.challenges;
                profile.history=[];profile.progress.chapter07=0;app.menu.go('play')}""")
            self.page.locator('[data-page=trials]').tap()
            choose=self.page.locator('[data-hq=trial][data-value=signal]')
            self.assertTrue(choose.is_disabled())
            self.ev("profile.progress.chapter07=1;app.menu.go('trials')")
            before=self.ev('profile.materials.crystal')
            explorer_button=self.page.locator('[data-hq=trial][data-value=explorer]')
            explorer_button.tap()
            choose.tap()
            self.assertEqual(self.ev('profile.progress.challenges.active'),'signal')
            self.page.locator('[data-start=signal]').tap()
            self.ev("tick(100);run.x=-29;run.z=-25;tick(200)")
            self.assertEqual(self.ev('app.status'),'result')
            self.assertIn('Стабильный сигнал',self.page.locator('#overlay').inner_text())
            self.page.reload()
            self.bind_modules()
            self.assertEqual(self.ev('[profile.progress.challenges.active,profile.progress.challenges.signal,profile.materials.crystal]'),[None,1,before+1])
        finally:
            self.ev("v=>v===null?localStorage.removeItem('sector-zero-reborn'):localStorage.setItem('sector-zero-reborn',v)",old)
            self.page.reload()
            self.bind_modules()

    def test_map_expeditions(self):
        old=self.ev("localStorage.getItem('sector-zero-reborn')")
        try:
            self.ev("""()=>{app.home();for(const n of ['07','12','19','03','00'])profile.progress['chapter'+n]=0;
                app.start('expedition-12')}""")
            self.assertEqual(self.ev('app.status'),'menu')
            previous='07'
            for sector in ['12','19','03','00']:
                self.ev("s=>{app.home();profile.progress['chapter'+s]=3;app.menu.go('play')}",previous)
                self.page.locator('[data-start="expedition-'+sector+'"]').tap()
                self.assertEqual(self.ev("""async()=>{
                    const {routes}=await import('./src/game/expedition.js');
                    const route=routes[run.sector];tick(100);
                    for(const [i,p] of [route.terminal,route.sites[0],{x:0,z:5}].entries()){
                        run.x=p.x;run.z=p.z;tick(200+i*100);
                    }
                    return [app.status,profile.history[0].sector,run.surveyed];
                }"""),['result',sector,1])
                self.assertIn('Экспедиция '+sector,self.page.locator('#overlay').text_content())
                self.page.locator('[data-action=retry]').tap()
                self.assertEqual(self.ev('[run.sector,run.surveyed,run.stage]'),[sector,0,0])
                previous=sector
        finally:
            self.ev("v=>v===null?localStorage.removeItem('sector-zero-reborn'):localStorage.setItem('sector-zero-reborn',v)",old)
            self.page.reload()
            self.bind_modules()

    def test_expedition(self):
        old=self.ev("localStorage.getItem('sector-zero-reborn')")
        try:
            self.ev("app.home();app.menu.go('play')")
            before=self.ev('profile.materials.circuits')
            self.page.locator('[data-action=brief]').tap()
            self.page.locator('[data-action=deploy]').tap()
            self.assertEqual(self.ev('run.mode'),'expedition')
            self.ev("""async()=>{
                const {sites}=await import('./src/game/sector.js');
                tick(100);run.z=-16;tick(180);
                run.x=sites[1].x;run.z=sites[1].z;tick(260);tick(340);app.pause()
            }""")
            self.assertEqual(self.ev('[run.stage,run.surveyed,profile.materials.circuits]'),[1,2,before])
            self.page.locator('[data-action=resume]').tap()
            self.ev('run.x=0;run.z=5;tick(420);tick(500)')
            self.assertEqual(self.ev('[app.status,profile.materials.circuits]'),['result',before+4])
            self.page.locator('[data-action=retry]').tap()
            self.assertEqual(self.ev('run.surveyed'),0)
            self.ev("tick(600);run.x=23;run.z=-17;tick(700);app.pause()")
            self.page.locator('[data-action=finish]').tap()
            self.page.reload()
            self.bind_modules()
            self.assertEqual(self.ev('[profile.materials.circuits,...profile.history.slice(0,2).map(h=>h.win)]'),[before+4,False,True])
        finally:
            self.ev("v=>v===null?localStorage.removeItem('sector-zero-reborn'):localStorage.setItem('sector-zero-reborn',v)",old)
            self.page.reload()
            self.bind_modules()

    def test_nexus_endings(self):
        old=self.ev("localStorage.getItem('sector-zero-reborn')")
        try:
            self.ev("""()=>{app.home();for(const n of ['07','12','19','03'])profile.progress['chapter'+n]=3;
                profile.progress.chapter00=2;app.menu.go('campaign')}""")
            self.page.locator('[data-start=dawn]').tap()
            for choice in ['isolate','restore']:
                self.ev("""async()=>{
                    const {spawnEnemy}=await import('./src/game/arrivals.js');
                    tick(100);spawnEnemy(run);spawnEnemy(run);tick(180);
                    run.stage=3;run.encounters.zero_core=1;tick(250)
                }""")
                self.assertEqual(self.ev('app.status'),'choice')
                self.page.locator('[data-action='+choice+']').tap()
                self.assertEqual(self.ev('profile.campaign.ending'),choice)
                if choice=='isolate':
                    self.page.locator('[data-action=retry]').tap()
            self.page.reload()
            self.bind_modules()
            self.assertEqual(self.ev("profile.history.slice(0,2).map(h=>h.ending)"),['restore','isolate'])
            for sector in ['07','12','19','03','00']:
                self.ev("s=>{app.start('free-'+s);tick(100);tick(200)}",sector)
                self.assertEqual(self.ev("[run.sector,run.enemies.length,app.status]"),[sector,0,'game'])
        finally:
            self.ev("v=>v===null?localStorage.removeItem('sector-zero-reborn'):localStorage.setItem('sector-zero-reborn',v)",old)
            self.page.reload()
            self.bind_modules()

    def test_observatory(self):
        try:
            self.ev("app.home();app.start('above')")
            self.assertEqual(self.ev('app.status'),'menu')
            self.ev("profile.progress.chapter07=3;profile.progress.chapter12=3;profile.progress.chapter19=3;app.menu.go('play')")
            self.page.locator('[data-start=above]').tap()
            self.assertEqual(self.ev("""async()=>{
                const {routes}=await import('./src/game/observatory.js');
                const {spawnEnemy}=await import('./src/game/arrivals.js');
                tick(100);Object.assign(run,routes.above[0]);
                spawnEnemy(run);spawnEnemy(run);tick(180);tick(240);
                return [run.sector,run.stage,...run.enemies.map(e=>e.kind)];
            }"""),['03',1,'pulsar','frost'])
            self.assertEqual(self.ev("""async()=>{
                const {spawnEnemy}=await import('./src/game/arrivals.js');
                profile.progress.chapter03=2;app.start('zero');tick(300);
                spawnEnemy(run);tick(380);
                return run.enemies[0].kind;
            }"""),'orbital_resonance')
        finally:
            self.page.reload()
            self.bind_modules()

    def test_forest(self):
        try:
            self.ev("app.home();app.start('horizon')")
            self.assertEqual(self.ev('app.status'),'menu')
            self.ev("profile.progress.chapter07=3;profile.progress.chapter12=3;app.menu.go('play')")
            self.page.locator('[data-start=horizon]').tap()
            self.assertEqual(self.ev("""async()=>{
                const {routes}=await import('./src/game/forest.js');
                const {spawnEnemy}=await import('./src/game/arrivals.js');
                tick(100);Object.assign(run,routes.horizon[0]);
                spawnEnemy(run);spawnEnemy(run);tick(180);tick(240);
                return [run.sector,run.stage,...run.enemies.map(e=>e.kind)];
            }"""),['19',1,'crystal','conductor'])
            self.assertEqual(self.ev("""async()=>{
                const {spawnEnemy}=await import('./src/game/arrivals.js');
                profile.progress.chapter19=2;app.start('circuit');tick(300);
                spawnEnemy(run);tick(380);
                return run.enemies[0].kind;
            }"""),'crystal_keeper')
        finally:
            self.page.reload()
            self.bind_modules()

    def test_underground(self):
        self.ev("""()=>{app.home();app.start('tunnels')}""")
        self.assertEqual(self.ev('app.status'),'menu')
        self.ev("""()=>{profile.progress.chapter07=3;app.menu.go('play')}""")
        self.page.locator('[data-start=tunnels]').tap()
        self.assertEqual(self.ev("""async()=>{
            const {panel}=await import('./src/game/underground.js');
            tick(100);run.x=panel.x;run.z=panel.z;tick(180);
            const {spawnEnemy}=await import('./src/game/arrivals.js');
            spawnEnemy(run);spawnEnemy(run);tick(240);
            return [run.sector,run.stage,...run.enemies.map(e=>e.kind)];
        }"""),['12',1,'phantom','rift'])
        self.assertEqual(self.ev("""async()=>{
            const {lab,node}=await import('./src/game/underground.js');
            const {spawnEnemy}=await import('./src/game/arrivals.js');
            profile.progress.chapter12=2;
            app.start('transmitter');tick(300);
            run.x=lab.x;run.z=lab.z;tick(380);tick(460);
            const scanning=run.labRange>0 && run.labRange<42;
            app.start('depth');tick(500);
            run.x=node.x;run.z=node.z;spawnEnemy(run);tick(580);tick(660);
            return [scanning,run.stage,run.enemies[0].kind];
        }"""),[True,1,'resonator'])
        self.page.reload()
        self.bind_modules()

    def test_chapter07(self):
        old=self.ev("localStorage.getItem('sector-zero-reborn')")
        try:
            self.ev("""()=>{app.home();app.menu.go('play');app.start('frontier')}""")
            self.assertEqual(self.ev('app.status'),'menu')
            self.page.locator('[data-start=signal]').tap()
            self.ev("""async()=>{const {sites}=await import('./src/game/sector.js');
                tick(100);run.x=sites[0].x;run.z=sites[0].z;tick(180)}""")
            self.assertEqual(self.ev('profile.progress.chapter07'),1)
            self.page.reload()
            self.bind_modules()
            self.ev("app.menu.go('play')")
            self.assertFalse(self.page.locator('[data-start=power]').is_disabled())
            self.assertTrue(self.page.locator('[data-start=frontier]').is_disabled())
        finally:
            self.ev("v=>v===null?localStorage.removeItem('sector-zero-reborn'):localStorage.setItem('sector-zero-reborn',v)",old)
            self.page.reload()
            self.bind_modules()

    def test_mission_rewards_and_retry(self):
        games = self.ev("profile.games")
        self.ev("""() => {
            run.wave=5;beginWave(run);run.spawned=run.quota;
            tick(100);tick(120);
        }""")
        self.assertEqual(self.ev("[app.status,run.result,profile.games]"), ["result",True,games+1])
        self.assertEqual(self.ev("JSON.parse(localStorage['sector-zero-reborn']).games"), games+1)
        self.ev("document.querySelector('[data-action=retry]').click()")
        self.assertEqual(self.ev("[app.status,run.wave,run.mode]"), ["game",1,"mission"])

    def test_endless_upgrade_and_defeat(self):
        self.ev("""() => {
            app.start('endless');run.wave=5;beginWave(run);run.spawned=run.quota;tick(100);
        }""")
        self.assertEqual(self.ev("app.status"), "upgrade")
        self.ev("""() => {
            document.querySelector('[data-perk]').click();run.core=0;tick(200);
        }""")
        self.assertEqual(self.ev("[run.wave,app.status,run.result]"), [6,"result",False])

    def hq(self, action, value=None):
        selector = f'[data-hq="{action}"]'
        if value is not None:
            selector += f'[data-value="{value}"]'
        self.ev("s=>document.querySelector(s).click()", selector)

    def test_progression_milestones_and_deployment(self):
        old = self.ev("JSON.stringify(profile)")
        try:
            # Exercise the first clear even if another scenario previously completed the mission.
            self.ev("localStorage.removeItem('sector-zero-reborn')")
            self.page.reload()
            self.bind_modules()
            self.ev("""() => {
                app.start('mission');
                run.wave=5;beginWave(run);run.spawned=run.quota;tick(100);
                document.querySelector('[data-action=home]').click();
                document.querySelector('[data-page=hq]').click();
            }""")
            self.assertEqual(self.ev("profile.credits"),160)
            self.hq("slot", "pack")
            self.hq("part", "scout-pack")
            self.hq("cancel")
            self.assertEqual(self.ev("profile.units.operator.vanguard.loadout"), {})
            self.hq("part", "scout-pack")
            self.hq("apply")
            self.hq("kind", "drone")
            self.hq("part", "bastion-frame")
            self.assertTrue(self.ev("document.querySelector('[data-hq=buy]').disabled"))
            self.ev("""() => {
                $('hqUnit').value='bastion';
                $('hqUnit').dispatchEvent(new Event('change',{bubbles:true}));
            }""")
            self.hq("activate")
            self.hq("part", "bastion-frame")
            self.hq("buy")
            self.hq("apply")
            self.page.reload()
            self.bind_modules()
            self.ev("app.start('mission');tick(100)")
            self.assertEqual(self.ev("""[run.op.id,run.stats.capacity,run.operatorLook.loadout.pack,
                run.droneLook.id,run.droneLook.loadout.frame,run.droneStats.defense,profile.credits]"""),
                ["vanguard",106,"scout-pack","bastion","bastion-frame",187.5,60])
            self.assertEqual(self.ev("""() => {
                const renderer=engine.renderer, draw=renderer.render, ids=[];
                renderer.render=scene=>scene.traverseVisible(o=>{
                    if(o.name==='frame'||o.name==='pack')ids.push(o.userData.visualId);
                });
                try {tick(140);return ids.sort()} finally {renderer.render=draw}
            }"""), ["bastion-frame","scout-pack"])
        finally:
            self.ev("value=>localStorage.setItem('sector-zero-reborn',value)", old)
            self.page.reload()
            self.bind_modules()

    def test_preview_profile_isolation(self):
        for version in ('0.6a', '0.7a', '0.7b', '0.8a', '0.6b', '0.8b', '0.9'):
            with self.subTest(version=version):
                self.check_preview(version)

    def check_preview(self, version):
        live=self.ev("localStorage.getItem('sector-zero-reborn')")
        try:
            self.ev("""key => {
                localStorage.setItem('sector-zero-reborn','{"xp":800,"operator":2,"module":3}');
                localStorage.removeItem(key);
            }""", "sector-zero-reborn-preview-"+version.replace(".", ""))
            self.page.goto(f"https://game.test/sector-zero/preview-{version}/index.html")
            self.bind_modules()
            self.assertEqual(self.ev("[profile.xp,profile.operatorId,profile.moduleId]"),[800,"warden","echo"])
            self.ev("app.menu.go('hq')")
            self.hq("part","field-mk2")
            self.hq("apply")
            self.page.reload()
            self.bind_modules()
            self.assertEqual(self.ev("profile.units.operator.warden.loadout.helmet"),"field-mk2")
            self.assertEqual(self.ev("localStorage.getItem('sector-zero-reborn')"),'{"xp":800,"operator":2,"module":3}')
        finally:
            self.ev("""live=>{
                if(live===null)localStorage.removeItem('sector-zero-reborn');
                else localStorage.setItem('sector-zero-reborn',live);
            }""",live)
            self.page.goto("https://game.test/sector-zero/")
            self.bind_modules()

    def test_progression_preview_and_frame_budget(self):
        self.ev("app.home();app.menu.go('hq');tick(100)")
        self.hq("zoom", 1)
        self.assertGreater(self.ev("app.menu.getPreview().zoom"),1)
        self.ev("""() => {
            const t=document.querySelector('.turntable');
            for(const [type,x] of [['pointerdown',400],['pointermove',430],['pointerup',430]])
                t.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:5,clientX:x}));
        }""")
        self.assertGreater(self.ev("app.menu.getPreview().orbit"),0)
        self.hq("zoom", 0)
        self.assertEqual(self.ev("app.menu.getPreview().orbit"),0)
        self.hq("slot","helmet")
        self.hq("part","field-mk2")
        self.ev("tick(200)")
        self.lose_context()
        self.restore_context()
        self.assertEqual(self.ev("app.menu.getPreview().operatorLook.loadout.helmet"),"field-mk2")
        self.assertNotIn("helmet",self.ev("profile.units.operator.vanguard.loadout"))
        self.assertEqual(self.ev("""() => {
            const render=engine.render;
            let frames=0;
            try {
                engine.render=()=>frames++;
                app.menu.go('rewards');
                for(let i=1;i<=120;i++)tick(400+i*1000/120);
                const lists=frames;
                app.home();
                for(let i=1;i<=120;i++)tick(1400+i*1000/120);
                return [lists,frames];
            } finally {engine.render=render}
        }"""),[0,30])

    def test_workshop_lifecycle(self):
        old = self.ev("JSON.stringify(profile)")
        try:
            self.ev("localStorage.removeItem('sector-zero-reborn')")
            self.page.reload()
            self.bind_modules()
            self.ev("""() => {
                profile.credits=5000;
                Object.assign(profile.materials,{scrap:500,circuits:500,polymer:500,crystal:50});
                app.menu.go('hq');
            }""")
            self.hq('section','techTree')
            self.hq('tech','battery')
            self.hq('work','research')
            self.hq('recipe','cell-a2')
            self.hq('work','craft')
            self.hq('mode','upgrade')
            for rank in range(1,4):
                self.hq('work','upgrade')
                self.assertEqual(self.ev('profile.workshop.upgrade'),rank-1)
                self.hq('confirmWork')
            self.assertEqual(self.ev('profile.credits'),4650)
            self.hq('section','hq')
            self.hq('kind','drone')
            self.hq('slot','battery')
            self.hq('part','cell-a2')
            self.hq('apply')
            visual = """inCombat => {
                const renderer=engine.renderer, draw=renderer.render, ids={};
                renderer.render=scene=>scene.traverseVisible(o=>{
                    if(o.name==='battery'||o.name==='battery-rank')ids[o.name]=o.userData.visualId;
                });
                try {engine.render(inCombat ? run : null,0,1/60);return ids} finally {renderer.render=draw}
            }"""
            expected = {'battery':'cell-a2','battery-rank':3}
            self.assertEqual(self.ev(visual,False),expected)
            self.page.reload()
            self.bind_modules()
            self.ev("app.start('mission');tick(100)")
            self.assertEqual(self.ev('run.droneStats.autonomy'),118)
            self.assertEqual(self.ev(visual,True),expected)
            self.ev("app.home();app.menu.go('hq')")
            self.hq('kind','drone')
            self.hq('slot','battery')
            self.hq('part','')
            self.hq('apply')
            self.hq('section','workshop')
            self.hq('mode','recycle')
            self.hq('recipe','cell-a2')
            self.hq('lock')
            self.assertIsNone(self.ev("document.querySelector('[data-hq=work]')"))
            self.hq('lock')
            self.hq('work','recycle')
            self.hq('cancelWork')
            self.assertEqual(self.ev('profile.workshop.recycle'),0)
            self.hq('work','recycle')
            self.hq('confirmWork')
            self.page.reload()
            self.bind_modules()
            self.assertEqual(self.ev("[profile.workshop.recycle,profile.inventory.length,profile.blueprints,profile.credits]"),
                             [1,2,['cell-a2'],4650])
        finally:
            self.ev("value=>localStorage.setItem('sector-zero-reborn',value)", old)
            self.page.reload()
            self.bind_modules()

    def test_progression_layout(self):
        self.ev("app.home()")
        for w,h in [(844,390),(568,320),(390,844),(320,568)]:
            self.page.set_viewport_size(dict(width=w,height=h))
            self.ev("new Promise(done=>paint(()=>paint(()=>done(true))))")
            for name in ['hq','rewards','techTree','workshop','inventory','shop','archive','skills','mutations','tasks']:
                with self.subTest(w=w,h=h,page=name):
                    self.ev("name=>app.menu.go(name)",name)
                    self.assertEqual(self.ev("""() => {
                        const issues=[];
                        for(const el of document.querySelectorAll('#sub button,#sub select')){
                            const rect=el.getBoundingClientRect();
                            if(rect.width<44||rect.height<44)issues.push(el.textContent);
                        }
                        for(const panel of document.querySelectorAll('#sub .panel')){
                            if(panel.clientHeight<60||panel.getBoundingClientRect().bottom>innerHeight+1)
                                issues.push('panel');
                        }
                        return issues;
                    }"""),[])

    def test_repeated_fittings_reuse_webgl_resources(self):
        self.ev("""() => {
            app.home();
            app.menu.go('hq');
            window.fit = part => {
                document.querySelector('[data-hq=part][data-value="'+part+'"]').click();
                engine.render(null,0,1/60);
            };
            fit("field-mk2");fit("scout-helm");fit("");
        }""")
        before = self.ev("({...engine.renderer.info.memory})")
        for _ in range(3):
            self.ev('fit("field-mk2");fit("scout-helm");fit("")')
        self.assertEqual(self.ev("({...engine.renderer.info.memory})"),before)
        self.assertNotIn("helmet",self.ev("profile.units.operator.vanguard.loadout"))

    def test_equipment_render_parity(self):
        counts=self.ev("""async()=>{
            const THREE=await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js');
            const {createPrimitives}=await import('./src/graphics/primitives.js');
            const {proceduralModels}=await import('./src/graphics/models.js');
            const {roster,slots,parts}=await import('./src/progression/catalog.js');
            const {modules}=await import('./src/game/data.js');
            const models=proceduralModels(THREE,createPrimitives(THREE));
            const counts=[];
            for(const kind of ['operator','drone']){
                const inspected=new Set();
                for(const unit of roster[kind]){
                    const definition=kind==='operator'?unit:modules[0];
                    const create=look=>models[kind]({definition,look});
                    const look={id:unit.id,loadout:{}};
                    const fitting=create(look);
                    function snapshot(model,preview){
                        model.animate({look,preview,workshop:kind,orbit:0,face:0,speed:0,time:0,dt:1,effects:false});
                        model.root.updateMatrixWorld(true);
                        const parts=[];
                        model.root.traverse(p=>{
                            if(!p.isMesh)return;
                            if(!p.matrixWorld.elements.every(Number.isFinite))throw Error('invalid matrix');
                            parts.push([p.geometry.id,p.material.id,...p.matrixWorld.elements]);
                        });
                        return JSON.stringify(parts.sort());
                    }
                    const stock=snapshot(fitting,true);
                    for(const [key,part] of Object.entries(parts)){
                        if(!(part.slot in slots[kind])||part.only&&unit.id!==part.only)continue;
                        look.loadout={[part.slot]:key};
                        const current=snapshot(fitting,true);
                        if(current===stock)throw Error('invisible '+key+' '+unit.id);
                        if(current!==snapshot(create(look),false))throw Error('mismatch '+key+' '+unit.id);
                        inspected.add(key);
                    }
                }
                counts.push(inspected.size);
            }
            return counts;
        }""")
        self.assertEqual(counts,[41,42])

    def test_resonant_models(self):
        report=self.ev("""async()=>{
            const THREE=await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js');
            const {createPrimitives}=await import('./src/graphics/primitives.js');
            const {resonantFactory}=await import('./src/graphics/resonants.js');
            const {createCrowd}=await import('./src/graphics/crowd.js');
            const create=resonantFactory(THREE,createPrimitives(THREE));
            const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera();
            camera.position.z=6;
            const update=createCrowd(THREE,scene,1);
            const counts=[];
            for(const id of ['walker','runner','heavy','boss']){
                const signatures=new Set();
                for(let cosmeticSeed=0;cosmeticSeed<36;cosmeticSeed++){
                    const {root,animate}=create({definition:{id,cosmeticSeed}});
                    const colors=[];
                    root.traverse(p=>{if(p.isMesh)colors.push(p.material.color.getHex())});
                    signatures.add(colors.join());
                    for(const time of [0,.45,1.3,2.5]){
                        animate({time,speed:time?1:0,face:.6});
                        update([root],camera,false);
                        const soles=[];
                        root.traverse(p=>{
                            if(!p.matrixWorld.elements.every(Number.isFinite))throw Error('invalid pose');
                            if(p.name==='sole')soles.push(p.matrixWorld.elements[13]-p.scale.y/2);
                        });
                        if(soles.length!==2||Math.abs(Math.min(...soles))>1e-6)throw Error('foot contact');
                        const batches=scene.children;
                        if(batches.some(b=>b.count>b.instanceMatrix.count)||
                           batches.reduce((n,b)=>n+b.count,0)!==colors.length)throw Error('missing mesh');
                    }
                }
                counts.push(signatures.size);
            }
            return counts;
        }""")
        self.assertEqual(report,[36]*4)

    def test_adaptive_world_and_crowd_budget(self):
        report=self.ev("""()=>{
            const old=profile.quality, renderer=engine.renderer;
            try {
                profile.quality='auto';engine.quality();
                const high=renderer.getPixelRatio();
                for(let i=0;i<100;i++)engine.adapt(.05);
                const low=renderer.getPixelRatio();
                const shadows=renderer.shadowMap.enabled;
                run.enemies=Array.from({length:12},(_,i)=>({
                    id:i+1,kind:['heavy','boss','walker','runner'][i%4],x:i%4-2,z:-1-Math.floor(i/4),
                    hp:4,walk:0,offset:0,slow:0,hit:0,face:0
                }));
                engine.render(run,0,.016);
                const calls=renderer.info.render.calls;
                const visible=renderer.info.render.triangles;
                const memory=JSON.stringify(renderer.info.memory);
                for(let wave=1;wave<6;wave++){
                    for(const e of run.enemies)e.id+=12;
                    engine.render(run,0,.016);
                    if(JSON.stringify(renderer.info.memory)!==memory)throw Error('crowd resource growth');
                }
                for(const e of run.enemies)e.z=32;
                engine.render(run,0,.016);
                const culled=renderer.info.render.triangles;
                for(let i=0;i<900;i++)engine.adapt(1/60);
                return {high,low,shadows,calls,visible,culled,recovered:renderer.getPixelRatio()};
            } finally {profile.quality=old;engine.quality()}
        }""")
        self.assertLess(report['low'],report['high'])
        self.assertFalse(report['shadows'])
        self.assertEqual(report['recovered'],report['high'])
        self.assertLess(report['calls'],190)
        self.assertLess(report['culled'],report['visible']-10000)

    def test_comfort_navigation(self):
        self.ev("app.home()")
        try:
            for w,h in [(844,390),(568,320),(390,844),(320,568)]:
                self.page.set_viewport_size(dict(width=w,height=h))
                with self.subTest(w=w,h=h):
                    self.assertTrue(self.ev("""() => [...document.querySelectorAll('#home button')].every(b=>{
                        const r=b.getBoundingClientRect();
                        return r.height>=44 && b.scrollWidth<=b.clientWidth && r.bottom<=innerHeight &&
                            document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b;
                    })"""))
                    self.ev("document.querySelector('#home [data-page=profile]').click()")
                    self.assertTrue(self.ev("""() => document.querySelector('.dossier').innerText.includes(profile.xp+' XP')
                        && $('sub').scrollWidth <= $('sub').clientWidth
                        && document.querySelector('.dossier progress').value === (profile.xp>=9900?100:profile.xp%100)"""))
                    self.ev("document.querySelector('#sub [data-page=home]').click()")
            for page in ['play','gear','hq','techTree','workshop','settings']:
                self.ev("p=>document.querySelector('#home [data-page='+p+']').click()",page)
                self.assertTrue(self.ev("!$('sub').classList.contains('hidden') && $('sub').innerText.length>0"))
                self.ev("app.menu.go('home')")
        finally:
            self.page.set_viewport_size(dict(width=844,height=390))

    def test_evolution_guide(self):
        before = self.ev("JSON.stringify(profile)")
        self.ev("app.home();app.menu.go('skills')")
        self.assertEqual(self.ev("document.querySelectorAll('[data-hq=skill]').length"),15)
        self.hq('skill','endurance.survivor')
        self.assertIn("Адаптация",self.ev("document.querySelector('.workDetail').innerText"))
        self.hq('kind','drone')
        self.hq('skill','flight.vector')
        self.assertIn("Вектор",self.ev("document.querySelector('.workDetail').innerText"))
        self.hq('section','mutations')
        self.hq('mutation','echo')
        self.assertIn("Точный отклик",self.ev("document.querySelector('.workDetail').innerText"))
        self.assertEqual(self.ev("JSON.stringify(profile)"),before)

    def test_supply_and_archive(self):
        old = self.ev("localStorage.getItem('sector-zero-reborn')")
        try:
            self.ev("localStorage.removeItem('sector-zero-reborn')")
            self.page.reload()
            self.bind_modules()
            self.ev("profile.credits=120;app.home();app.menu.go('shop');tick(100)")
            self.hq('filter','helmet')
            self.hq('inspect','scout-helm')
            self.assertTrue(self.ev("!!document.querySelector('.reading.gain')"))
            self.assertEqual(self.ev("app.menu.getPreview().operatorLook.loadout.helmet"),'scout-helm')
            self.hq('confirmBuy')
            self.hq('cancel')
            self.assertEqual(self.ev("profile.credits"),120)
            self.hq('confirmBuy')
            self.hq('buy')
            self.assertEqual(self.ev("profile.credits"),30)
            self.assertNotIn("helmet",self.ev("profile.units.operator.vanguard.loadout"))
            self.hq('section','inventory')
            self.hq('inspect','scout-helm')
            self.hq('apply')
            self.assertEqual(self.ev("profile.units.operator.vanguard.loadout.helmet"),'scout-helm')
            self.hq('kind','drone')
            self.ev("""() => {
                const t = document.querySelector('.turntable');
                for (const [type,id,x] of [['pointerdown',4,300],['pointerdown',5,400],
                  ['pointermove',5,440],['pointercancel',5,440],['pointermove',4,340],['pointerup',4,340]])
                    t.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:id,clientX:x}));
            }""")
            self.assertGreater(self.ev("app.menu.getPreview().zoom"),1)
            self.assertGreater(self.ev("app.menu.getPreview().orbit"),0)
            self.hq('section','archive')
            self.assertTrue(self.ev("!!document.querySelector('.silhouette')"))
            self.ev("""() => {
                app.start('mission');tick(150);run.encounters={walker:2,runner:0};
                app.pause();document.querySelector('[data-action=finish]').click();
            }""")
            self.assertTrue(self.ev("!!document.querySelector('.summary .loot')"))
            self.page.reload()
            self.bind_modules()
            self.ev("app.menu.go('archive');tick(250)")
            self.assertEqual(self.ev("profile.progress.archive"), {'walker':2,'runner':0})
            self.assertEqual(self.ev("app.menu.getPreview().record"),'walker')
            self.hq('record','runner')
            self.ev('tick(350)')
            self.assertEqual(self.ev("app.menu.getPreview().record"),'runner')
            self.hq('record','heavy')
            self.assertIsNone(self.ev("app.menu.getPreview().record"))
            self.ev("app.home();tick(450)")
        finally:
            self.ev("""value=>value===null?localStorage.removeItem('sector-zero-reborn'):
                localStorage.setItem('sector-zero-reborn',value)""",old)
            self.page.reload()
            self.bind_modules()

    def test_stage_d_end_to_end(self):
        old = self.ev("localStorage.getItem('sector-zero-reborn')")
        try:
            self.ev("localStorage.removeItem('sector-zero-reborn')")
            self.page.reload()
            self.bind_modules()
            self.ev("""() => {
                app.start('endless'); tick(100);
                Object.assign(run,{clearedWave:20,wave:21,cellsCollected:2,time:12,
                  encounters:{walker:2,runner:1,heavy:1,boss:1}});
                app.pause();document.querySelector('[data-action=finish]').click();
                document.querySelector('[data-action=home]').click();
                app.menu.go('tasks');
            }""")
            for name in ['atlas','echo','chimera']:
                self.hq('claim','unlock-'+name)
            self.hq('section','rewards')
            self.hq('claim','tactical-0')
            self.hq('claim','anomaly-0')
            self.assertTrue(self.ev("profile.inventory.some(i=>i.itemId==='void')"))
            self.ev("profile.units.operator.atlas.xp=2900")
            self.hq('section','mutations')
            self.hq('mutation','atlas')
            self.hq('activate')
            for n in range(4):
                self.hq('stage',n)
                self.ev('tick(200+performance.now())')
                self.hq('mutate',n)
            self.assertEqual(self.ev('profile.units.operator.atlas.mutationPath'),'B')
            self.hq('section','skills')
            self.hq('skill','energy.capacity')
            self.hq('learn','energy.capacity')
            self.assertTrue(self.ev("$('saveWarning').classList.contains('hidden')"))
            self.page.reload()
            self.bind_modules()
            self.ev("app.start('mission');tick(100)")
            self.assertEqual(self.ev("[run.op.id,run.maxenergy,run.operatorLook.mutationPath]"),['atlas',88,'B'])
            self.ev("""$('ability').dispatchEvent(new PointerEvent('pointerdown',{pointerId:8}));tick(150)""")
            self.assertGreater(self.ev('run.abilityTime'),5)
            self.ev("""app.pause();document.querySelector('[data-action=finish]').click();
                document.querySelector('[data-action=home]').click();app.menu.go('skills')""")
            self.hq('resetSkills')
            self.assertEqual(self.ev("profile.units.operator.atlas.unlockedSkillIds"),[])
            self.assertEqual(self.ev("profile.history[0].operator.unlockedSkillIds"),['energy.capacity'])
            self.assertEqual(self.ev("profile.history[0].operator.mutationPath"),'B')
        finally:
            self.ev("""value=>value===null?localStorage.removeItem('sector-zero-reborn'):
                localStorage.setItem('sector-zero-reborn',value)""",old)
            self.page.reload()
            self.bind_modules()

    def test_release_label(self):
        self.assertIn("0.9", self.page.title())
        self.assertIn("0.9", self.ev("$('boot').textContent"))


    def test_large_enemies_can_attack_near_wall(self):
        for kind in ("heavy", "boss"):
            self.assertTrue(self.ev("""kind=>{
                const r=makeRun();
                r.x=-15;r.z=-15.43;
                const e={kind,x:-15,z:-18,slow:0,walk:0,hit:0};
                r.enemies=[e];
                for(let i=0;i<180;i++)stepEnemy(r,e,1/60);
                return r.hp<r.maxhp;
            }""", kind), kind)

    def test_crowd_cannot_pin_boss_behind_attacker(self):
        self.assertTrue(self.ev("""()=>{
            const r=makeRun();r.z=15;
            const boss={kind:'boss',x:0,z:-4,slow:0,walk:0,hit:0};
            r.enemies=[boss,{kind:'walker',x:0,z:-2.36}];
            for(let i=0;i<360;i++)stepEnemy(r,boss,1/60);
            return r.core<100;
        }"""))

    def test_jump_at_roof_overhang(self):
        z=self.ev("""()=>{
            const renderer=engine.renderer,draw=renderer.render;
            let position;
            renderer.render=(_,c)=>position=c.position;
            try {
                engine.render(null,0,.016);
                run.x=-15;run.z=-15.43;run.pitch=1;run.y=.25;
                engine.render(run,0,.016);
                return position.z;
            } finally {renderer.render=draw}
        }""")
        self.assertLess(z,-15.225)


    def test_saved_profile_after_reload(self):
        old = self.ev("JSON.stringify(profile)")
        try:
            self.ev("""localStorage.setItem('sector-zero-reborn', JSON.stringify({
                xp:531,credits:217,games:10,best:7,history:[{wave:7,kills:60,time:183}],
                operator:2,module:3,quality:'low',sound:false
            }))""")
            self.page.reload()
            self.bind_modules()
            self.assertEqual(self.ev("[$('rank').textContent,$('credits').textContent,profile.games,profile.history[0].wave]"),
                             ["6","217",10,7])
            self.ev("app.start('mission')")
            self.assertEqual(self.ev("[run.op.id,run.mod.id,profile.quality,profile.sound]"),
                             ["warden","echo","low",False])
        finally:
            self.ev("value=>localStorage.setItem('sector-zero-reborn',value)", old)
            self.page.reload()
            self.bind_modules()

    def test_short_tap_survives_render_without_simulation(self):
        self.ev("""() => {
            tick(100);
            run.enemies=[{id:12,kind:'walker',x:0,z:10,hp:4,walk:0,offset:0,slow:0,hit:0}];
        }""")
        self.page.touchscreen.tap(730, 330)
        self.ev("tick(108)")
        self.assertEqual(self.ev("run.bolts.length"), 0)
        self.ev("tick(117)")
        self.assertEqual(self.ev("[run.bolts.length,run.energy]"), [1,92])

    def test_short_keypress_survives_render_without_simulation(self):
        self.ev("""() => {
            tick(100);
            run.enemies=[{id:12,kind:'walker',x:0,z:10,hp:4,walk:0,offset:0,slow:0,hit:0}];
        }""")
        self.page.keyboard.down("f")
        self.ev("tick(108)")
        self.assertEqual(self.ev("run.bolts.length"), 0)
        self.page.keyboard.up("f")
        self.ev("tick(117)")
        self.assertEqual(self.ev("[run.bolts.length,run.energy]"), [1,92])

    def test_pause_no_debt_and_low_frame_rate(self):
        self.ev("() => {tick(100);tick(200);app.pause()}")
        before = self.ev("run.time")
        self.assertAlmostEqual(before,7/60)
        self.ev("() => {tick(5000);app.resume();tick(10000)}")
        self.assertAlmostEqual(self.ev("run.time"), before + 1/60)

    def test_gear_preview_and_profile_persistence(self):
        # Later map tests reload the app. Restore persisted equipment as well as the live profile.
        old = self.ev("localStorage.getItem('sector-zero-reborn')")
        try:
            self.ev("""() => {
                app.home();
                document.querySelector('[data-page=gear]').click();
                document.querySelector('[data-select="3"]').click();tick(100);
                document.querySelector('[data-equip]').click();
                document.querySelector('[data-tab=module]').click();
                document.querySelector('[data-select="2"]').click();tick(120);
                document.querySelector('[data-equip]').click();
                app.menu.go('play');
                document.querySelector('[data-start=mission]').click();tick(150);
            }""")
            self.assertEqual(self.ev("[run.op.id,run.mod.id,run.maxenergy]"),["nomad","frost",125])
            self.assertEqual(self.ev("""async () => {
                const {readProfile}=await import('./src/profile.js');
                const loaded=readProfile();
                return [loaded.operator,loaded.module];
            }"""),[3,2])
        finally:
            self.ev("v=>v===null?localStorage.removeItem('sector-zero-reborn'):localStorage.setItem('sector-zero-reborn',v)",old)
            self.page.reload()
            self.bind_modules()

    def test_click_settings_profile_and_close(self):
        self.ev("""() => {
            app.home();
            app.menu.go('settings');
            profile.quality='ultra';
            document.querySelector('[data-quality]').click();tick(100);
            document.querySelector('[data-sound]').click();
        }""")
        self.assertEqual(self.ev("[profile.quality,profile.sound,engine.renderer.shadowMap.enabled]"),
                         ["low",True,False])
        self.ev("""() => {
            document.querySelector('[data-sound]').click();
            document.querySelector('[data-quality]').click();
            app.menu.go('profile');
            document.querySelector('[data-page=home]').click();
        }""")
        self.assertTrue(self.ev("app.menu.getPreview().home && engine.renderer.shadowMap.enabled"))


if __name__ == "__main__":
    unittest.main()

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
        browser = pw.chromium.launch(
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
        page.route("https://game.test/", lambda r: r.fulfill(
            path=Path(__file__).resolve().parents[1] / "index.html",
            content_type="text/html; charset=utf-8",
        ))
        if "THREE_MODULE" in os.environ:
            page.route("**/three@0.160.1/build/three.module.js", lambda r: r.fulfill(
                path=os.environ["THREE_MODULE"], content_type="application/javascript",
                headers={"Access-Control-Allow-Origin": "*"},
            ))
        # Deliver frames explicitly to reproduce two taps between updates.
        page.add_init_script("window.requestAnimationFrame = cb => { window.tick = cb; return 1 }")
        page.goto("https://game.test/")
        page.wait_for_function("() => !!engine", polling=50)
        cls.ev = staticmethod(page.evaluate)

    def setUp(self):
        self.page.set_viewport_size({"width": 844, "height": 390})
        self.ev("() => { profile.sound=false; home(); start('mission'); last=0; uiTime=0 }")

    def tearDown(self):
        errors = self.errors.copy()
        self.errors.clear()
        self.assertEqual(errors, [])

    def test_existing_self_test(self):
        self.assertTrue(self.ev("selfTest()"))

    def test_camera_wall_and_orbit(self):
        # Inspect the actual camera at the renderer boundary, without drawing each probe.
        failure = self.ev("""() => {
            const renderer=engine.renderer, draw=renderer.render;
            let camera;
            renderer.render=(_,c)=>camera=c;
            try {
                for (const [x,z] of [[-15,-15.43],[-10.57,-15.1],[27.55,3],[8,-7.48]]) {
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

    def test_tap_between_frames(self):
        self.ev("run.enemies=[{id:12,kind:'walker',x:0,z:10,hp:4,walk:0,offset:0,slow:0,hit:0}]")
        self.page.touchscreen.tap(730, 330)
        self.ev("tick(100)")
        self.assertEqual(self.ev("[run.bolts.length,run.energy,input.fire]"), [1, 92, False])

    def test_simultaneous_move_look_fire_and_cancel(self):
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
                problems = self.ev("""() => {
                    const m=document.querySelector('.meterbox').getBoundingClientRect();
                    const issues=[];
                    for(const id of ['joystick','pulse','jump','boost','pause']){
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
            run.phase='upgrade';upgrades();
            document.querySelector('[data-perk]').click();
        }""")
        self.assertEqual(self.ev("[$('wave').textContent,$('goal').textContent]"),
                         ["ВОЛНА 2", "0 / 9 ОЧИЩЕНО"])

    def test_blur_pauses_and_releases(self):
        self.ev("""() => {
            $('pulse').dispatchEvent(new PointerEvent('pointerdown',{pointerId:5}));
            window.dispatchEvent(new Event('blur'));
        }""")
        self.assertEqual(self.ev("[status,input.fire]"), ["pause",False])


if __name__ == "__main__":
    unittest.main()

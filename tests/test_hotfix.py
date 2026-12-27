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


if __name__ == "__main__":
    unittest.main()

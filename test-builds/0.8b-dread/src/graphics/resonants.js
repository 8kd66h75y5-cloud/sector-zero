// Sector 07 personnel. All measurements are local to the existing simulation scale.
const uniforms = {
  walker: ['#78574b', '#a99f88', '#925e42'],
  runner: ['#393d45', '#684b55', '#494856'],
  heavy: ['#62594e', '#3b4448', '#53616a'],
  boss: ['#353439', '#574438', '#4c4a43'],
};
const skinTones = ['#a6ac94', '#909b8c', '#b4ae95'];

export function costume(kind, seed = 0) {
  const n = Math.abs(Math.trunc(seed)) % 36;
  return {
    fabric: uniforms[kind][n % 3],
    skin: skinTones[Math.floor(n / 3) % 3],
    accessory: Math.floor(n / 9) % 2,
    wear: Math.floor(n / 18),
  };
}

// A single shared set of light geometries for the archive and all crowd members.
export function resonantFactory(THREE, { mat, mesh, box, geos }) {
  geos.round = new THREE.SphereGeometry(1, 18, 12);
  geos.limb = new THREE.CapsuleGeometry(0.5, 1, 4, 12);
  const rings = [
    [0, 0],
    [0.8, 0],
    [1, 0.27],
    [1, 0.68],
    [0.8, 0.91],
    [0, 1],
  ];
  geos.shell = new THREE.LatheGeometry(
    rings.map(([r, y]) => new THREE.Vector2(r, y)),
    18,
  );

  function joint(parent, x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  }
  const boot = mat('#252e31'),
    seam = mat('#1b2428'),
    steel = mat('#677477', 0.35),
    amber = mat('#d4a955'),
    light = mat('#ffd36a', 0, 0.45, true),
    dust = mat('#a99f88'),
    webbing = mat('#574a3b');
  const grime = mat('#393b35'), faded = mat('#827b64'), rubber = mat('#171e20'), thread = mat('#aea28b'), rust = mat('#73563b');
  const charcoal=mat('#202625'), canvas=mat('#55594b'), oxide=mat('#6a533b',.18), darkSteel=mat('#343e40',.42), crystal=mat('#394d50',.25,.42), glowCore=mat('#f3b550',0,.6,true);
  // Worn cloth, industrial protective gear and fictional mineral growths.
  // Irregular cloth edges, layered on intact underclothing.
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,.32,-.75,.02, -.5,0,0,.32,-.75,.02,-.05,-1,.03, -.5,0,0,-.05,-1,.03,-.39,-.62,.02],3));
  cloth.computeVertexNormals();
  geos.cloth = cloth;
  function flap(parent,x,y,z,w,h,m,tilt=0){const f=mesh(parent,'cloth',x,y,z,w,h,1,m);f.rotation.z=tilt;return f;}


  return ({ definition }) => {
    const { id, cosmeticSeed = 0 } = definition;
    const style = costume(id, cosmeticSeed);
    const runner = id === 'runner',
      heavy = id === 'heavy',
      boss = id === 'boss',
      broad = heavy || boss;
    const shirt = mat(style.fabric),
      skin = mat(style.skin),
      trousers = mat(runner ? '#354650' : '#414b52');
    const jacket = mat(runner ? '#684b55' : '#3b4448');
    const root = new THREE.Group();
    root.userData.cosmeticSeed = cosmeticSeed;
    const hips = joint(root, 0, 0.91, 0),
      body = joint(hips, 0, 0.04, 0);
    const width = boss ? 0.46 : heavy ? 0.42 : runner ? 0.235 : 0.285;
    const depth = broad ? 0.265 : 0.187;
    const chest = joint(body, 0, 0, 0);
    chest.scale.set(width, 0.61, depth);
    mesh(chest, 'shell', 0, 0, 0, 1, 1, 1, shirt);
    mesh(hips, 'round', 0, 0, 0, width * 0.91, 0.15, depth, trousers);
    mesh(body, 'cyl', 0, 0.025, 0, width * 0.94, 0.094, depth, boot);
    box(body, 0, 0.024, depth, 0.115, 0.07, 0.035, steel);
    // Layered utility clothing: fabric folds, loose hems, repairs and weathering.
    const panels= broad ? 4 : 3;
    for(let i=0;i<panels;i++){
      const side=i%2?1:-1;
      const x=side*width*(.28+(i%3)*.17);
      const y=.12+i*.103;
      mesh(body,'round',x,y,depth*.96,.058,.074,.018,grime).rotation.z=side*.37;
      box(body,x,y+.027,depth*1.04,.105,.006,.013,thread).rotation.z=side*.18;
    }
    for(const side of [-1,1]){
      const hem=flap(body,side*width*.61,.14,depth*.92,.17,.19,side===1?shirt:grime,side*.17);
      hem.material.side=THREE.DoubleSide;
      mesh(body,'round',side*width*.79,.42,-depth*.81,.095,.15,.035,faded).rotation.z=side*.18;
      box(body,side*width*.83,.26,-depth*.91,.06,.24,.025,webbing);
    }
    // Uneven layers, folded collars, worn straps and small surface patches.
    const collar=joint(body,0,.49,.005);
    mesh(collar,'round',0,.01,-.055,width*.67,.11,.17,charcoal);
    for(const side of [-1,1]){
      const lapel=mesh(body,'round',side*.12,.42,depth*.96,.065,.17,.035,canvas);
      lapel.rotation.z=side*.37;
      box(body,side*width*.8,.28,-depth*.96,.032,.32,.022,darkSteel).rotation.z=side*.14;
      for(let j=0;j<4;j++) box(body,side*(width*.55+j*.008),.09+j*.057,depth*.94,.048,.009,.012,oxide).rotation.z=side*(.35+j*.11);
    }
    const head = joint(body, 0, 0.55, runner ? .10 : .075);
    mesh(head, 'round', 0, 0, 0, 0.125, 0.15, 0.13, skin);
    mesh(head, 'shell', 0, 0.025, 0.02, 0.178, 0.393, 0.166, skin);
    mesh(head, 'round', 0, 0.126, 0.08, 0.134, 0.112, 0.128, skin);
    mesh(head, 'round', 0, 0.166, 0.192, 0.032, 0.048, 0.036, skin);
    for (const side of [-1, 1]) {
      mesh(head, 'round', 0.163 * side, 0.181, 0.022, 0.035, 0.057, 0.036, skin);
      mesh(head, 'round', 0.069 * side, 0.214, 0.168, 0.074, 0.052, 0.035, charcoal).rotation.z = side * 0.22;
      mesh(head, 'round', 0.069 * side, 0.212, 0.191, 0.026, 0.012, 0.014, glowCore);
    }
    mesh(head, 'round', 0, 0.084, 0.197, 0.052, 0.007, 0.01, seam);
    for(const side of [-1,1]){
      mesh(head,'round',side*.104,.246,.151,.079,.024,.035,skin).rotation.z=side*.19;
      mesh(head,'round',side*.108,.134,.133,.043,.039,.022,mat('#777f70')).rotation.z=side*.42;
    }
    mesh(head,'round',0,.073,.139,.108,.043,.073,skin);
    mesh(head,'round',-.049,.28,.145,.05,.023,.014,mat('#838d7c')).rotation.z=.3;
    // Heavy brow silhouette and shaded temples, with a closed mouth.
    for(const side of [-1,1]){
      mesh(head,'round',side*.075,.251,.17,.088,.034,.045,skin).rotation.z=side*.22;
      mesh(head,'round',side*.143,.193,.085,.043,.082,.041,charcoal).rotation.z=side*.16;
    }
    if (runner) {
      // Recessed face framed by a hood and a folded neck wrap.
      mesh(head, 'round', 0, 0.23, -0.047, 0.232, 0.26, 0.196, mat('#393d45'));
      for (const side of [-1, 1])
        mesh(head, 'limb', side * 0.172, 0.22, 0.07, 0.092, 0.17, 0.19, mat('#393d45')).rotation.z =
          side * 0.21;
      mesh(head, 'round', 0, 0.37, 0.09, 0.212, 0.104, 0.158, mat('#393d45'));
      mesh(head, 'round', 0, 0.035, 0.028, 0.245, 0.093, 0.233, jacket);
      box(body, -0.19, 0.33, -0.16, 0.11, 0.4, 0.06, jacket).rotation.z = 0.15;
      mesh(head,'round',0,.39,.13,.224,.103,.155,charcoal);
      for(const side of [-1,1]){
        mesh(head,'limb',side*.155,.24,.135,.09,.16,.12,charcoal).rotation.z=side*.16;
        flap(body,side*.16,.47,-.15,.16,.32,jacket,side*.2).material.side=THREE.DoubleSide;
      }
      mesh(head,'round',0,.084,.173,.139,.071,.061,canvas);
    } else if (boss) {
      for (let i = -2; i <= 2; i++)
        mesh(
          head,
          'facet',
          i * 0.077,
          0.402 - Math.abs(i) * 0.026,
          0,
          0.064,
          0.185 - Math.abs(i) * 0.03,
          0.095,
          amber,
        ).rotation.z = -i * 0.29;
    } else if (heavy || style.accessory) {
      mesh(head, 'round', 0, 0.334, 0.005, 0.21, 0.122, 0.207, heavy ? steel : shirt);
      mesh(head, 'cyl', 0, 0.302, 0.044, 0.225, 0.032, 0.24, heavy ? jacket : webbing);
      box(head, 0, 0.36, 0.2, 0.08, 0.045, 0.02, amber);
    } else {
      mesh(head, 'round', 0, 0.342, -0.018, 0.182, 0.095, 0.168, webbing);
    }
    if(heavy){
      // Scuffed helmet, offset visor, industrial filter and thick collar.
      mesh(head,'round',0,.264,.135,.209,.081,.09,darkSteel);
      box(head,0,.257,.206,.28,.044,.026,charcoal);
      mesh(head,'round',0,.089,.169,.138,.079,.086,darkSteel);
      for(const side of [-1,1]){
        mesh(head,'cyl',side*.112,.072,.197,.057,.085,.057,oxide).rotation.x=Math.PI/2;
        for(let j=0;j<3;j++) box(head,side*.112,.049+j*.022,.247,.067,.006,.008,charcoal);
      }
    }
    if(boss){
      // Angular, fictional mineral structures on the armor, not exposed anatomy.
      for(let j=0;j<6;j++){
        const side=j%2?1:-1;
        const x=side*(.14+.047*Math.floor(j/2));
        mesh(body,'facet',x,.52+.07*Math.floor(j/2),-.17,.13,.24+.045*j,.13,j%3===0?glowCore:crystal).rotation.z=-side*(.24+j*.05);
      }
      mesh(head,'facet',-.12,.36,-.055,.084,.24,.10,crystal).rotation.z=.28;
      mesh(head,'facet',.115,.35,-.055,.08,.19,.09,crystal).rotation.z=-.24;
    }
    if (id === 'walker') {
      // Contrasting shirt placket, work pockets and a stitched 07 patch.
      box(body, 0, 0.31, 0.189, 0.026, 0.46, 0.02, webbing);
      for (const side of [-1, 1]) {
        const pocket = joint(body, side * 0.132, 0.319, 0.169);
        pocket.rotation.y = side * 0.33;
        box(pocket, 0, 0, 0, 0.137, 0.132, 0.029, shirt);
        box(pocket, 0, 0.055, 0.017, 0.14, 0.026, 0.018, webbing);
      }
      for(let j=0;j<5;j++){
        const y=.08+j*.084;
        box(body,0,y,.19,.44,.009,.01,canvas);
        box(body,-.10+j*.049,.28,.19,.008,.38,.012,grime);
      }
      flap(body,-.21,.17,-.17,.23,.27,shirt,.24).material.side=THREE.DoubleSide;
      const tag = joint(body, -0.128, 0.33, 0.198);
      tag.rotation.y = -0.33;
      box(tag, 0, 0, 0, 0.11, 0.063, 0.01, seam);
      mesh(tag, 'ring', -0.021, 0, 0.007, 0.015, 0.022, 0.018, dust);
      box(tag, 0.02, 0.02, 0.007, 0.032, 0.005, 0.006, dust);
      box(tag, 0.022, 0, 0.007, 0.006, 0.045, 0.006, dust).rotation.z = -0.35;
    } else if (broad) {
      mesh(body, 'shell', 0, 0.078, 0.018, width * 1.04, 0.47, depth * 1.06, jacket);
      for (const side of [-1, 1]) {
        box(body, side * 0.205, 0.33, 0.237, 0.073, 0.437, 0.056, webbing);
        box(body, side * 0.205, 0.408, 0.27, 0.078, 0.055, 0.014, amber);
      }
      if (boss) {
        mesh(body, 'duct', 0, 0.32, 0.294, 0.162, 0.162, 0.082, steel);
        mesh(body, 'facet', 0, 0.32, 0.312, 0.126, 0.164, 0.125, light);
      } else {
        box(body, 0, 0.255, 0.288, 0.36, 0.064, 0.026, dust);
        box(body, 0, 0.165, 0.288, 0.36, 0.029, 0.026, steel);
        for(let j=0;j<3;j++){
          box(body,0,.34-j*.07,.305,.44-j*.035,.051,.035,darkSteel).rotation.z=.02*(j-1);
          box(body,-.19,.34-j*.07,.329,.04,.019,.012,oxide);
        }
      }
    }
    if (runner) box(body, 0, 0.312, depth + 0.019, 0.068, 0.603, 0.037, webbing).rotation.z = -0.72;
    if (style.accessory) {
      box(body, 0.239, 0.11, 0.16, 0.154, 0.174, 0.14, boot).rotation.z = 0.16;
      box(body, 0.239, 0.14, 0.231, 0.14, 0.037, 0.014, steel);
    }
    const legs = [],
      arms = [];
    for (const side of [-1, 1]) {
      const thigh = joint(hips, side * (broad ? 0.18 : 0.14), 0, 0);
      const calf = joint(thigh, 0, -0.4, 0);
      const foot = joint(calf, 0, -0.4, 0);
      const girth = broad ? 0.267 : runner ? 0.193 : 0.219;
      mesh(thigh, 'limb', 0, -0.19, 0, girth, 0.255, girth, trousers);
      mesh(calf, 'limb', 0, -0.187, 0, girth * 0.82, 0.24, girth * 0.86, trousers);
      mesh(calf, 'round', 0, -0.015, 0.057, girth * 0.42, 0.105, 0.068, style.wear ? webbing : boot);
      mesh(calf, 'cyl', 0, -0.305, 0, girth * 0.46, 0.129, girth * 0.48, boot);
      mesh(foot, 'round', 0, -0.009, 0.063, girth * 0.49, 0.092, 0.182, boot);
      mesh(foot, 'cyl', 0, -0.086, 0.066, girth * 0.49, 0.048, 0.179, seam).name = 'sole';
      for(let j=0;j<3;j++){
        mesh(thigh,'round',side*.035,-.11-j*.081,girth*.48,.065,.028,.012,grime).rotation.z=side*.22;
        box(foot,0,-.01+j*.011,.12+j*.026,girth*.73,.011,.014,thread);
      }
      box(calf,side*girth*.25,-.19,girth*.42,.071,.18,.021,webbing).rotation.z=side*.11;
      mesh(foot,'round',0,-.073,.07,girth*.54,.043,.181,rubber);
      flap(calf,side*.063,-.22,girth*.43,.08,.105,faded,side*.18).material.side=THREE.DoubleSide;
      legs.push({ thigh, calf, foot, side });
      const shoulder = joint(body, side * width, 0.477, 0);
      const elbow = joint(shoulder, 0, -0.332, 0);
      const sleeveWidth = broad ? 0.244 : 0.188;
      mesh(shoulder, 'limb', 0, -0.116, 0, sleeveWidth, 0.227, sleeveWidth, shirt);
      mesh(
        shoulder,
        'cyl',
        0,
        -0.266,
        0,
        sleeveWidth * 0.51,
        0.074,
        sleeveWidth * 0.51,
        style.wear ? webbing : dust,
      );
      mesh(elbow, 'limb', 0, -0.132, 0, 0.151, 0.194, 0.158, broad ? jacket : skin);
      mesh(elbow, 'round', 0, -0.328, 0.018, 0.082, 0.108, 0.096, broad ? boot : skin);
      mesh(elbow, 'cyl', 0, -0.196, 0, 0.077, 0.022, 0.082, amber);
      if (broad) {
        const plate = heavy && side === 1 ? 0.158 : 0.225;
        mesh(shoulder, 'round', side * 0.05, 0, 0, plate, 0.146, plate, steel);
        if (boss) {
          for (let i = 0; i < 3; i++)
            mesh(
              shoulder,
              'facet',
              side * (0.04 + i * 0.089),
              0.132,
              -0.068 + i * 0.075,
              0.106,
              0.363 - i * 0.04,
              0.12,
              i === 1 ? light : amber,
            ).rotation.z = -side * (0.28 + i * 0.38);
        } else if (side === -1) {
          mesh(shoulder, 'round', -0.067, -0.107, 0, 0.199, 0.116, 0.21, jacket);
          box(shoulder, 0, -0.103, 0.196, 0.16, 0.038, 0.025, amber);
        }
      }
      shoulder.rotation.z = side * (broad ? 0.245 : 0.145);
      flap(shoulder,side*.045,-.21,.08,.11,.14,grime,side*.22).material.side=THREE.DoubleSide;
      for(let j=0;j<3;j++) box(shoulder,side*.04,-.075-j*.041,.104,.082,.007,.012,thread).rotation.z=side*.1;
      if(side===-1){
        box(elbow,0,-.12,.09,.10,.12,.028,broad?rust:webbing).rotation.z=.18;
        box(elbow,0,-.14,.11,.09,.017,.013,faded);
      }
      if(heavy||boss){
        mesh(shoulder,'round',side*.12,-.07,-.04,.18,.17,.18,darkSteel);
        for(let j=0;j<3;j++) box(elbow,0,-.07-j*.075,.101,.14,.045,.035,darkSteel);
      }else if(runner){
        flap(shoulder,side*.08,-.18,-.045,.14,.22,charcoal,side*.22).material.side=THREE.DoubleSide;
      }
      arms.push({ shoulder, elbow, side });
    }
    // Explicit foot paths: local +Z is the direction the face points.
    // The stance foot travels back; the lifted foot returns forward.
    const cadence = runner ? 1.48 : boss ? 1.08 : heavy ? 1.22 : 1.38;
    function animate({ time, speed, face }) {
      root.rotation.y = face;
      const gait = Math.max(0,Math.min(speed,1)), phase=time*cadence;
      const asym = runner ? .045 : heavy ? .10 : boss ? .075 : .085;
      const stride = runner ? .29 : broad ? .205 : .24;
      const sway = Math.sin(phase), double = Math.cos(phase*2);
      const hipHeight = .835 + gait*(.014*double + .008*sway);
      hips.position.y = hipHeight;
      hips.rotation.z = .025 + gait*.035*sway;
      for(const {thigh,calf,foot,side} of legs){
        const u=((phase/(2*Math.PI)+(side===1?0:.5+asym))%1+1)%1;
        const stance = side===1?.60:.64;
        let z,lift;
        const length = stride*(side===1?1:.82);
        if(u<stance){z=length*(1-2*u/stance);lift=0;}
        else {const v=(u-stance)/(1-stance);z=length*(-1+2*v*v*(3-2*v));lift=(runner?.15:.083)*(side===1?1:.65)*Math.sin(Math.PI*v);}
        z*=gait;lift*=gait;
        const down=hipHeight-.11-lift;
        const dist=Math.min(.799,Math.hypot(down,z));
        const knee=2*Math.acos(dist/.8);
        const hip=Math.atan2(-z,down)-knee/2;
        thigh.rotation.x=hip;calf.rotation.x=knee;foot.rotation.x=-hip-knee;
      }
      body.rotation.x=(runner?.33:heavy?.18:boss?.11:.26)+gait*.045*Math.sin(phase*2+.6);
      body.rotation.y=gait*.105*Math.sin(phase+.3);
      body.rotation.z=(heavy?-.11:boss?.065:-.085)+gait*.08*Math.sin(phase-.4);
      head.rotation.x=-body.rotation.x*.53+gait*.065*Math.sin(phase*2+.8);
      head.rotation.z=(runner?-.055:heavy?.18:boss?-.11:.16)+gait*.12*Math.sin(phase+.9);
      head.rotation.y=gait*.13*Math.sin(phase*.5+.7);
      for(const {shoulder,elbow,side} of arms){
        shoulder.rotation.x=(runner?.15:broad?-.30:-.56)+gait*side*.30*Math.cos(phase+(side===1?0:.17));
        shoulder.rotation.z=side*(broad?.24:.13)+gait*.045*Math.sin(phase+.4*side);
        elbow.rotation.x=(runner?-1.07:broad?-.46:-.38)-.08*side+gait*.09*Math.sin(phase+.7*side);
      }
    }
    return { root, animate };
  };
}

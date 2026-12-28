// RECONSTRUCTED: independent character art prototype. Non-graphic sci-fi horror.
// Smooth profiled geometry; articulated limbs; intact layered clothing.
const designs={
walker:{height:1.02,shoulder:.235,waist:.18,depth:.136,leg:.46,arm:.35,cloth:['#71644d','#666a54','#8a7355'],pants:'#3f4540',head:.145,lean:.22,tilt:.10,stride:.20,pace:1.22},
runner:{height:.99,shoulder:.20,waist:.135,depth:.12,leg:.50,arm:.37,cloth:['#303c40','#3a4745','#464049'],pants:'#313b3d',head:.133,lean:.32,tilt:-.065,stride:.27,pace:1.42},
heavy:{height:1.10,shoulder:.32,waist:.245,depth:.19,leg:.44,arm:.37,cloth:['#565d52','#666250','#404e4c'],pants:'#3b4140',head:.159,lean:.10,tilt:-.095,stride:.18,pace:1.03},
boss:{height:1.23,shoulder:.36,waist:.245,depth:.21,leg:.49,arm:.42,cloth:['#303c3c','#4d5147','#454a51'],pants:'#303738',head:.17,lean:.08,tilt:.06,stride:.22,pace:.91}
};
export function costume(kind,seed=0){const n=((Math.trunc(seed)%36)+36)%36;return {fabric:designs[kind].cloth[n%3],skin:['#969b86','#8b9283','#aaa28c'][Math.floor(n/3)%3],accessory:Math.floor(n/9)%2,wear:Math.floor(n/18)};}
export function resonantFactory(THREE,{mat,mesh,box,geos}){
  geos.smooth=new THREE.SphereGeometry(1,20,14);
  const dark=mat('#202625'), boot=mat('#292e2d'), metal=mat('#505c5b',.42), canvas=mat('#797666'), rust=mat('#6a533b'), seam=mat('#a0987e'), crystal=mat('#40595b',.25,.48), glow=mat('#d7b75c',0,.6,true);
  function node(parent,x=0,y=0,z=0){const n=new THREE.Group();n.position.set(x,y,z);parent.add(n);return n;}
  function ell(p,x,y,z,w,h,d,m){return mesh(p,'smooth',x,y,z,w,h,d,m);}
  // Each cross section is elliptical; continuous silhouette instead of stacked spheres.
  function profile(points){const n=20,pos=[],idx=[];for(const [y,x,z] of points){for(let i=0;i<n;i++){const a=i*Math.PI*2/n;pos.push(Math.cos(a)*x,y,Math.sin(a)*z);}}for(let j=0;j<points.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;idx.push(a,a+n,b,b,a+n,b+n);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;}
  // Winding checked: outward normals for ascending y and increasing angle.
  function shape(p,points,m,x=0,y=0,z=0){const o=new THREE.Mesh(profile(points),m);o.position.set(x,y,z);p.add(o);return o;}
  function line(p,a,b,r,m){const v=new THREE.Vector3(...a),w=new THREE.Vector3(...b),d=w.clone().sub(v);const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),7),m);o.position.copy(v.add(w).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());p.add(o);return o;}
  function panel(p,x,y,z,w,h,d,m,tilt=0){const o=ell(p,x,y,z,w,h,d,m);o.rotation.z=tilt;return o;}
  function fabricEdge(p,x,y,z,w,h,m,tilt){const o=new THREE.Mesh(new THREE.BufferGeometry(),m);o.geometry.setAttribute('position',new THREE.Float32BufferAttribute([-w/2,0,0,w/2,0,0,w*.38,-h*.64,.012,-w/2,0,0,w*.38,-h*.64,.012,-w*.06,-h,.016,-w/2,0,0,-w*.06,-h,.016,-w*.43,-h*.71,.008],3));o.geometry.computeVertexNormals();o.material.side=THREE.DoubleSide;o.position.set(x,y,z);o.rotation.z=tilt;p.add(o);return o;}
  return ({definition})=>{
    const {id,cosmeticSeed=0}=definition,d=designs[id],s=costume(id,cosmeticSeed);
    const runner=id==='runner',heavy=id==='heavy',boss=id==='boss',walker=id==='walker';
    const cloth=mat(s.fabric),skin=mat(s.skin),pants=mat(d.pants),under=mat('#3a4039');
    const root=node(new THREE.Group());root.removeFromParent();root.scale.setScalar(d.height);
    const hips=node(root),torso=node(hips,0,.02,0);
    const W=d.shoulder,D=d.depth,L=d.leg,A=d.arm;
    shape(hips,[[-.12,.001,.001],[-.10,d.waist*.85,D*.8],[-.035,d.waist,D*.9],[.10,d.waist*.96,D*.83],[.13,.001,.001]],pants);
    shape(torso,[[0,.001,.001],[.025,d.waist,D*.87],[.15,d.waist*.95,D*.90],[.32,W*.89,D],[.46,W,D*.91],[.52,W*.83,D*.8],[.57,W*.46,D*.62],[.59,.001,.001]],cloth);
    // Cloth collar, fitted cuffs and layered garment front/back.
    shape(torso,[[.47,.001,.001],[.48,W*.7,D*.79],[.54,W*.54,D*.72],[.58,W*.40,D*.61],[.60,.001,.001]],under);
    panel(torso,0,.035,D*.85,d.waist*.99,.044,.031,dark);
    box(torso,0,.045,D*.95,.082,.062,.025,metal);
    if(walker){
      // Long asymmetrical field coat with a checked weave and satchel.
      for(const side of [-1,1]){
        panel(torso,side*.116,.29,D*.93,.12,.245,.031,cloth,side*.055);
        const flap=fabricEdge(torso,side*.12,.07,D*.78,.24,side===1?.26:.37,cloth,side*.14);
        flap.rotation.x=-.11;
        fabricEdge(torso,side*.12,.075,-D*.85,.24,.31,cloth,-side*.08);
        for(let i=0;i<5;i++){box(torso,side*.11,.15+i*.073,D*1.1,.20,.009,.009,under);box(torso,side*(.04+i*.038),.32,D*1.08,.007,.32,.008,canvas);}
      }
      panel(torso,.18,.16,.13,.105,.14,.065,under,-.12);
      line(torso,[-.17,.48,.12],[.19,.17,.19],.018,dark);
      for(let j=0;j<4;j++)ell(torso,-.008,.12+j*.087,D*1.03,.012,.013,.012,metal);
    }else if(runner){
      // Narrow hooded silhouette with offset zipper and long scarf.
      line(torso,[-.025,.50,D],[.045,.04,D*.91],.008,metal);
      for(const side of [-1,1]){panel(torso,side*.11,.24,D*.82,.095,.15,.036,under,side*.2);fabricEdge(torso,side*.14,.08,-D*.7,.17,.24,under,side*.13);}
      fabricEdge(torso,-.13,.48,-D*.83,.13,.42,canvas,.35);
    }else if(heavy){
      // Industrial suit, split shoulder guards and scuffed apron.
      panel(torso,0,.27,D*.95,.26,.215,.062,metal);
      for(let j=0;j<4;j++)panel(torso,0,.17+j*.077,D*1.15,.235,.034,.025,dark);
      panel(torso,-.16,.085,D*.92,.12,.17,.026,canvas,.08);
      for(const side of [-1,1]){line(torso,[side*.19,.48,D*.6],[side*.14,.10,D*.91],.028,dark);box(torso,side*.14,.39,D*1.03,.075,.05,.024,rust);}
    }else{
      // Mineral-coated armor over a broad intact suit.
      panel(torso,0,.31,D,.26,.24,.067,dark);
      ell(torso,0,.30,D*1.30,.115,.15,.035,crystal);
      ell(torso,0,.30,D*1.46,.06,.085,.014,glow);
      for(let i=0;i<7;i++){const side=i%2?1:-1;const o=mesh(torso,'facet',side*(.18+.04*(i%3)),.35+i*.035,-D*.6,.105,.19+.035*(i%3),.12,i%3===0?glow:crystal);o.rotation.z=-side*(.4+i*.04);}
      for(const side of [-1,1])panel(torso,side*.22,.19,D*.85,.105,.18,.065,metal,side*.24);
    }
    const neck=node(torso,runner?-.015:.018,.56,runner?.062:.04);
    ell(neck,0,.02,0,.073,.105,.071,under);
    const head=node(neck,0,.075,.025),R=d.head;
    // Sculpted closed head: jaw to forehead, distinct brows, nose and ears.
    shape(head,[[-.04,.001,.001],[-.026,R*.50,R*.58],[.008,R*.78,R*.76],[.065,R*.90,R*.82],[.12,R,R*.88],[.19,R*.97,R*.91],[.255,R*.74,R*.74],[.29,.001,.001]],skin);
    ell(head,0,.09,R*.65,R*.19,.043,R*.30,skin);
    for(const side of [-1,1]){
      panel(head,side*R*.46,.137,R*.74,R*.37,.033,.020,dark,side*.19);
      ell(head,side*R*.44,.137,R*.88,R*.125,.009,.010,glow);
      panel(head,side*R*.44,.164,R*.73,R*.40,.020,.026,skin,-side*.19);
      ell(head,side*R*.95,.10,0,.029,.045,.027,skin);
    }
    ell(head,0,.018,R*.70,.044,.006,.009,dark);
    if(runner){
      // Hood is open at the front; visible narrow face and glowing eyes.
      ell(head,0,.14,-.045,R*1.28,.19,R*1.08,under);
      for(const side of [-1,1])panel(head,side*R*1.02,.13,.035,R*.40,.17,.085,under,side*.12);
      ell(head,0,.258,.025,R*1.12,.064,.125,under);
      ell(head,0,-.013,.058,R*1.02,.055,.098,canvas);
    }else if(heavy){
      ell(head,0,.221,-.018,R*1.27,.102,.164,metal);
      panel(head,0,.178,.105,R*1.30,.026,.067,dark);
      ell(head,0,.025,.113,R*.96,.061,.065,dark);
      for(const side of [-1,1]){const f=mesh(head,'cyl',side*.10,.025,.135,.045,.054,.045,metal);f.rotation.x=Math.PI/2;}
    }else if(boss){
      for(const side of [-1,1]){const p=mesh(head,'facet',side*.095,.23,-.025,.068,.14,.075,crystal);p.rotation.z=-side*.31;}
      ell(head,0,.238,-.04,R*.96,.066,.12,dark);
    }else{
      ell(head,0,.225,-.033,R*.99,.074,.13,under);
      if(s.accessory)panel(head,0,.20,.10,R*1.1,.03,.072,canvas);
    }
    const legs=[],arms=[];
    for(const side of [-1,1]){
      const thigh=node(hips,side*d.waist*.60,-.045,0),calf=node(thigh,0,-L,0),foot=node(calf,0,-L,0);
      const girth=heavy?.125:boss?.13:runner?.076:.088;
      shape(thigh,[[-L,.001,.001],[-L+.035,girth*.66,girth*.77],[-L*.63,girth*.85,girth*.86],[-L*.26,girth,girth],[.035,girth*.90,girth*.93],[.06,.001,.001]],pants);
      shape(calf,[[-L,.001,.001],[-L+.02,girth*.54,girth*.57],[-L*.62,girth*.73,girth*.75],[-L*.28,girth*.81,girth*.86],[.028,girth*.72,girth*.77],[.05,.001,.001]],pants);
      ell(calf,0,-.01,.035,girth*.68,.066,.05,heavy?metal:under);
      shape(calf,[[-L+.025,.001,.001],[-L+.04,girth*.77,girth*.73],[-L+.13,girth*.78,girth*.76],[-L+.17,girth*.67,girth*.69],[-L+.18,.001,.001]],boot);
      ell(foot,0,-.025,.065,girth*.81,.066,.135,boot);
      ell(foot,0,-.075,.062,girth*.84,.022,.136,dark);
      for(let j=0;j<3;j++)box(foot,0,.015,.04+j*.027,girth*1.08,.009,.012,seam);
      legs.push({thigh,calf,foot,side});
      const shoulder=node(torso,side*W*.95,.47,0),elbow=node(shoulder,0,-A,0);
      const ar=heavy?.105:boss?.115:runner?.067:.075;
      shape(shoulder,[[-A,.001,.001],[-A+.02,ar*.66,ar*.68],[-A*.5,ar*.86,ar*.88],[-.055,ar,ar],[.04,ar*.66,ar*.66],[.06,.001,.001]],cloth);
      shape(elbow,[[-A*.86,.001,.001],[-A*.82,ar*.55,ar*.59],[-A*.46,ar*.76,ar*.77],[.025,ar*.73,ar*.72],[.045,.001,.001]],under);
      const hand=node(elbow,0,-A*.87,0);ell(hand,0,-.024,.018,ar*.70,.077,.037,heavy||boss?boot:skin);
      for(let j=0;j<4;j++)ell(hand,(j-1.5)*ar*.31,-.082,.025,ar*.16,.040-(j===0||j===3?.008:0),.018,heavy||boss?boot:skin);
      ell(hand,-side*ar*.52,-.034,.039,.025,.041,.022,heavy||boss?boot:skin);
      if(heavy||boss){
        panel(shoulder,side*.035,-.025,0,ar*1.75,.125,.139,metal,side*.14);
        panel(elbow,0,-.14,.043,ar*.9,.12,.045,dark);
      }
      if(boss){for(let i=0;i<3;i++){const p=mesh(shoulder,'facet',side*(.07+i*.04),.025+i*.035,-.015,.076,.12+i*.045,.075,crystal);p.rotation.z=-side*.4;}}
      if(walker||runner)fabricEdge(shoulder,side*.045,-.20,.04,.12,.18,cloth,side*.16);
      arms.push({shoulder,elbow,side});
    }
    // Explicit swing/stance path. Both feet advance in the lifted phase.
    function animate({time,speed,face}){
      root.rotation.y=face;
      const gait=Math.max(0,Math.min(1,speed)),p=time*d.pace,sw=Math.sin(p),h=2*L-.08;
      hips.position.y=h+.045+.11+gait*.012*Math.cos(2*p);
      hips.rotation.z=gait*.028*sw;
      for(const {thigh,calf,foot,side} of legs){
        const u=((p/(Math.PI*2)+(side===1?0:.53))%1+1)%1;
        const stance=side===1?.61:.65,span=d.stride*(side===1?1:.81);
        let z,lift;
        if(u<stance){z=span*(1-2*u/stance);lift=0;}else{const v=(u-stance)/(1-stance);z=span*(-1+2*v*v*(3-2*v));lift=(runner?.15:.085)*Math.sin(Math.PI*v);}
        z*=gait;lift*=gait;
        const down=h+gait*.012*Math.cos(2*p)-lift,k=2*Math.acos(Math.min(.999,Math.hypot(down,z)/(2*L)));
        const hip=Math.atan2(-z,down)-k/2;
        thigh.rotation.x=hip;calf.rotation.x=k;foot.rotation.x=-hip-k;
      }
      torso.rotation.set(d.lean+gait*.03*Math.sin(p*2),gait*.09*sw,d.tilt+gait*.05*Math.sin(p+.4));
      neck.rotation.set(-d.lean*.42+gait*.035*Math.sin(p*2+.8),gait*.065*Math.sin(p*.5),-d.tilt*.4);
      head.rotation.set(gait*.025*Math.cos(p),gait*.055*Math.sin(p*.5+.7),d.tilt*.5+gait*.067*Math.sin(p+.7));
      for(const {shoulder,elbow,side} of arms){
        shoulder.rotation.set((runner?-.22:heavy?-.10:boss?-.17:-.32)+gait*side*(runner?.58:.28)*Math.cos(p),0,side*(heavy||boss?.22:.10)+gait*.025*Math.sin(p));
        elbow.rotation.x=(runner?-.83:heavy?-.30:boss?-.42:-.31)+gait*.075*Math.sin(p+side);
      }
    }
    animate({time:0,speed:0,face:0});return{root,animate};
  };
}

// RECONSTRUCTED: independent character art prototype. Non-graphic sci-fi horror.
// Smooth profiled geometry; articulated limbs; intact layered clothing.
const designs={
walker:{height:1.02,shoulder:.235,waist:.176,depth:.139,leg:.47,arm:.35,cloth:['#858274','#777b6d','#938773'],pants:'#363b33',head:.143,lean:.18,tilt:-.14,stride:.18,pace:1.08},
runner:{height:1.04,shoulder:.235,waist:.16,depth:.143,leg:.48,arm:.365,cloth:['#82766a','#716f65','#97877a'],pants:'#34434e',head:.139,lean:.26,tilt:.13,stride:.24,pace:1.35},
heavy:{height:1.10,shoulder:.32,waist:.245,depth:.19,leg:.44,arm:.37,cloth:['#565d52','#666250','#404e4c'],pants:'#3b4140',head:.159,lean:.10,tilt:-.095,stride:.18,pace:1.03},
boss:{height:1.23,shoulder:.36,waist:.245,depth:.21,leg:.49,arm:.42,cloth:['#303c3c','#4d5147','#454a51'],pants:'#303738',head:.17,lean:.08,tilt:.06,stride:.22,pace:.91}
};
export function costume(kind,seed=0){const n=((Math.trunc(seed)%36)+36)%36;return {fabric:designs[kind].cloth[n%3],skin:['#969b86','#8b9283','#aaa28c'][Math.floor(n/3)%3],accessory:Math.floor(n/9)%2,wear:Math.floor(n/18)};}
export function resonantFactory(THREE,{mat,mesh,box,geos}){
  geos.smooth=new THREE.SphereGeometry(1,20,14);
  const dark=mat('#202625'), boot=mat('#292e2d'), metal=mat('#505c5b',.42), canvas=mat('#797666'), rust=mat('#6a533b'), seam=mat('#a0987e'), crystal=mat('#40595b',.25,.48), glow=mat('#d7b75c',0,.6,true);
  const textiles=new Map();
  function textureMaterial(color,kind){
    const key=color+':'+kind;if(textiles.has(key))return textiles.get(key);
    const c=document.createElement('canvas');c.width=c.height=256;
    const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,256,256);
    if(kind==='plaid'){
      for(let x=0;x<256;x+=64){ctx.fillStyle='rgba(25,27,26,.76)';ctx.fillRect(x+4,0,25,256);ctx.fillStyle='rgba(210,205,186,.67)';ctx.fillRect(x+34,0,12,256);}
      for(let y=0;y<256;y+=64){ctx.fillStyle='rgba(28,27,25,.66)';ctx.fillRect(0,y+3,256,25);ctx.fillStyle='rgba(223,214,195,.57)';ctx.fillRect(0,y+34,256,12);}
    }
    let seed=8129;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
    for(let i=0;i<3200;i++){const n=rand();ctx.fillStyle=n>.5?'rgba(230,225,199,.065)':'rgba(15,18,16,.12)';ctx.fillRect(rand()*256,rand()*256,1+rand()*2,1+rand()*6);}
    for(let i=0;i<22;i++){const x=rand()*256,y=rand()*256,r=6+rand()*28;const grad=ctx.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,'rgba(24,25,21,.28)');grad.addColorStop(1,'rgba(24,25,21,0)');ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,r*2,r*2);}
    const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=4;
    const result=new THREE.MeshStandardMaterial({map:tex,roughness:.96,color:0xffffff});textiles.set(key,result);return result;
  }
  function node(parent,x=0,y=0,z=0){const n=new THREE.Group();n.position.set(x,y,z);parent.add(n);return n;}
  function ell(p,x,y,z,w,h,d,m){return mesh(p,'smooth',x,y,z,w,h,d,m);}
  // Each cross section is elliptical; continuous silhouette instead of stacked spheres.
  function profile(points){
    const n=28,pos=[],idx=[],uv=[],lo=points[0][0],hi=points[points.length-1][0];
    for(const [y,x,z] of points){for(let i=0;i<=n;i++){const a=i*Math.PI*2/n;pos.push(Math.cos(a)*x,y,Math.sin(a)*z);uv.push(i/n,(y-lo)/Math.max(.001,hi-lo));}}
    for(let j=0;j<points.length-1;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+1;idx.push(a,a+n+1,b,b,a+n+1,b+n+1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
  }
  // An open-front hood: one curved piece of fabric with an elliptical front rim.
  function hood(parent,r,m){
    const positions=[],uvs=[],indices=[],N=28,M=12;
    for(let j=0;j<=M;j++){const v=j/M,phi=v*Math.PI;for(let i=0;i<=N;i++){const u=i/N,a=Math.PI*.5+.52+u*(Math.PI*2-1.04);positions.push(Math.cos(a)*Math.sin(phi)*r*1.35,.13+Math.cos(phi)*.224,Math.sin(a)*Math.sin(phi)*r*1.29-.023);uvs.push(u,v);}}
    for(let j=0;j<M;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+1;indices.push(a,b,a+N+1,b,b+N+1,a+N+1);}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geo.setIndex(indices);geo.computeVertexNormals();
    const material=m.clone();material.side=THREE.DoubleSide;const o=new THREE.Mesh(geo,material);parent.add(o);
    for(const side of [-1,1]){const points=[];for(let i=0;i<=12;i++){const phi=i/12*Math.PI;points.push(new THREE.Vector3(side*Math.sin(.52)*Math.sin(phi)*r*1.35,.13+Math.cos(phi)*.224,Math.cos(.52)*Math.sin(phi)*r*1.29-.023));}const rim=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),16,.013,6,false),dark);parent.add(rim);}
  }
  // Winding checked: outward normals for ascending y and increasing angle.
  function shape(p,points,m,x=0,y=0,z=0){const o=new THREE.Mesh(profile(points),m);o.position.set(x,y,z);p.add(o);return o;}
  function line(p,a,b,r,m){const v=new THREE.Vector3(...a),w=new THREE.Vector3(...b),d=w.clone().sub(v);const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),7),m);o.position.copy(v.add(w).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());p.add(o);return o;}
  function panel(p,x,y,z,w,h,d,m,tilt=0){const o=ell(p,x,y,z,w,h,d,m);o.rotation.z=tilt;return o;}
  function fabricEdge(p,x,y,z,w,h,m,tilt){const o=new THREE.Mesh(new THREE.BufferGeometry(),m);o.geometry.setAttribute('position',new THREE.Float32BufferAttribute([-w/2,0,0,w/2,0,0,w*.38,-h*.64,.012,-w/2,0,0,w*.38,-h*.64,.012,-w*.06,-h,.016,-w/2,0,0,-w*.06,-h,.016,-w*.43,-h*.71,.008],3));o.geometry.computeVertexNormals();o.material.side=THREE.DoubleSide;o.position.set(x,y,z);o.rotation.z=tilt;p.add(o);return o;}
  return ({definition})=>{
    const {id,cosmeticSeed=0}=definition,d=designs[id],s=costume(id,cosmeticSeed);
    const runner=id==='runner',heavy=id==='heavy',boss=id==='boss',walker=id==='walker';
    const cloth=textureMaterial(s.fabric,runner?'plaid':'cotton'),skin=mat(s.skin),pants=textureMaterial(d.pants,'denim'),under=mat('#3a4039'),inner=textureMaterial(runner?'#683039':'#55584d','cotton');
    const root=new THREE.Group();root.scale.setScalar(d.height);
    const hips=node(root),torso=node(hips,0,.02,0);
    const W=d.shoulder,D=d.depth,L=d.leg,A=d.arm;
    shape(hips,[[-.12,.001,.001],[-.10,d.waist*.85,D*.8],[-.035,d.waist,D*.9],[.10,d.waist*.96,D*.83],[.13,.001,.001]],pants);
    shape(torso,[[0,.001,.001],[.025,d.waist,D*.87],[.15,d.waist*.95,D*.90],[.32,W*.89,D],[.46,W,D*.91],[.52,W*.83,D*.8],[.57,W*.46,D*.62],[.59,.001,.001]],runner?inner:cloth);
    // Cloth collar, fitted cuffs and layered garment front/back.
    shape(torso,[[.47,.001,.001],[.48,W*.7,D*.79],[.54,W*.54,D*.72],[.58,W*.40,D*.61],[.60,.001,.001]],under);
    panel(torso,0,.035,D*.85,d.waist*.99,.044,.031,dark);
    box(torso,0,.045,D*.95,.082,.062,.025,metal);
    if(walker){
      // Loose civilian work shirt: overlapping front, pointed collar, chest pocket.
      for(const side of [-1,1]){
        panel(torso,side*.098,.30,D*.89,.116,.25,.033,cloth,side*.07);
        const lap=fabricEdge(torso,side*.075,.53,D*.97,.13,.15,cloth,side*.30);lap.rotation.x=-.16;
        fabricEdge(torso,side*.105,.055,D*.74,.22,side===1?.18:.24,cloth,side*.13);
        fabricEdge(torso,side*.106,.055,-D*.78,.22,.20,cloth,-side*.1);
      }
      line(torso,[-.021,.43,D*1.04],[.022,.035,D*.98],.009,under);
      for(let j=0;j<5;j++)ell(torso,.01,.095+j*.078,D*1.08,.009,.009,.009,metal);
      panel(torso,-.135,.31,D*1.06,.067,.067,.023,cloth,-.08);
      box(torso,-.135,.355,D*1.22,.11,.008,.012,under);
    }else if(runner){
      // Open checked jacket over burgundy T-shirt. Volumetric open lapels.
      for(const side of [-1,1]){
        shape(torso,[[.015,.001,.001],[.055,.084,.057],[.19,.10,.060],[.34,.105,.067],[.48,.10,.057],[.53,.06,.025],[.55,.001,.001]],cloth,side*.13,0,D*.77);
        const front=fabricEdge(torso,side*.13,.09,D*.94,.22,side===1?.18:.27,cloth,side*.15);front.rotation.x=-.1;
        panel(torso,side*.18,.36,-D*.36,.08,.19,.085,cloth,side*.08);
        line(torso,[side*.056,.47,D*1.2],[side*.055,.07,D*1.2],.009,canvas);
        const cord=side===1?.11:.14;line(torso,[side*.09,.53,D*1.25],[side*.065,.53-cord,D*1.31],.005,seam);
      }
      panel(torso,0,.26,D*.89,.11,.23,.022,inner);
      line(torso,[-.12,.036,D],[.12,.038,D],.012,under);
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
    const neck=node(torso,runner?-.018:.026,.56,runner?.082:.057);
    ell(neck,0,.02,0,.073,.105,.071,under);
    const head=node(neck,0,.075,.025),R=d.head;
    // Sculpted closed head: jaw to forehead, distinct brows, nose and ears.
    shape(head,[[-.04,.001,.001],[-.026,R*.50,R*.58],[.008,R*.78,R*.76],[.065,R*.90,R*.82],[.12,R,R*.88],[.19,R*.97,R*.91],[.255,R*.74,R*.74],[.29,.001,.001]],skin);
    ell(head,0,.09,R*.65,R*.19,.043,R*.30,skin);
    for(const side of [-1,1]){
      panel(head,side*R*.46,.137,R*.74,R*.37,.033,.020,dark,side*.19);
      ell(head,side*R*.44,.137,R*.89,R*.14,.013,.012,mat('#c3c6b5'));
      ell(head,side*R*.44+.006,.137,R*.99,.006,.007,.004,dark);
      panel(head,side*R*.44,.164,R*.73,R*.40,.020,.026,skin,-side*.19);
      ell(head,side*R*.95,.10,0,.029,.045,.027,skin);
    }
    ell(head,0,.018,R*.70,.044,.006,.009,dark);
    // More angular cheek contour, nose bridge, uneven brows, closed lips.
    ell(head,0,.112,R*.78,.018,.048,.036,skin);
    for(const side of [-1,1]){panel(head,side*R*.62,.064,R*.61,.037,.056,.024,mat('#747d6d'),side*.32);}
    if(runner){
      hood(head,R,cloth);
      ell(head,0,-.018,.04,R*.97,.045,.089,inner);
      // Rounded fictional amber mineral nodules on the outside of the jacket.
      for(let j=0;j<4;j++){const q=.042+j*.004;ell(torso,-W*.83,.45+(j%2)*.066,-.025+Math.floor(j/2)*.072,q,q*.85,q,crystal);}
    }else if(heavy){
      ell(head,0,.221,-.018,R*1.27,.102,.164,metal);
      panel(head,0,.178,.105,R*1.30,.026,.067,dark);
      ell(head,0,.025,.113,R*.96,.061,.065,dark);
      for(const side of [-1,1]){const f=mesh(head,'cyl',side*.10,.025,.135,.045,.054,.045,metal);f.rotation.x=Math.PI/2;}
    }else if(boss){
      for(const side of [-1,1]){const p=mesh(head,'facet',side*.095,.23,-.025,.068,.14,.075,crystal);p.rotation.z=-side*.31;}
      ell(head,0,.238,-.04,R*.96,.066,.12,dark);
    }else{
      ell(head,0,.225,-.033,R*.99,.074,.13,mat('#4b4237'));
      for(let j=0;j<7;j++){const lock=ell(head,(j-3)*.035,.243+.009*Math.sin(j),.073,.033,.066,.055,mat(j%2?'#55493d':'#3e3830'));lock.rotation.z=.35;}
      if(s.accessory)panel(head,0,.20,.10,R*1.1,.03,.072,canvas);
    }
    const legs=[],arms=[];
    for(const side of [-1,1]){
      const thigh=node(hips,side*d.waist*.60,-.045,0),calf=node(thigh,0,-L,0),foot=node(calf,0,-L,0);
      const girth=heavy?.125:boss?.13:runner?.093:.092;
      shape(thigh,[[-L,.001,.001],[-L+.035,girth*.66,girth*.77],[-L*.63,girth*.85,girth*.86],[-L*.26,girth,girth],[.035,girth*.90,girth*.93],[.06,.001,.001]],pants);
      shape(calf,[[-L,.001,.001],[-L+.02,girth*.54,girth*.57],[-L*.62,girth*.73,girth*.75],[-L*.28,girth*.81,girth*.86],[.028,girth*.72,girth*.77],[.05,.001,.001]],pants);
      if(heavy||boss)ell(calf,0,-.01,.035,girth*.68,.066,.05,metal);
      else {for(let j=0;j<3;j++){panel(thigh,0,-L*.2-j*.07,girth*.79,girth*.68,.016,.018,pants,(j-1)*.12);panel(calf,0,-L*.55-j*.045,girth*.72,girth*.64,.012,.014,pants,.09);}}
      shape(calf,[[-L+.025,.001,.001],[-L+.04,girth*.77,girth*.73],[-L+.13,girth*.78,girth*.76],[-L+.17,girth*.67,girth*.69],[-L+.18,.001,.001]],boot);
      ell(foot,0,-.025,.065,girth*.81,.066,.135,boot);
      ell(foot,0,-.075,.062,girth*.84,.022,.136,dark);
      for(let j=0;j<3;j++)box(foot,0,.015,.04+j*.027,girth*1.08,.009,.012,seam);
      legs.push({thigh,calf,foot,side});
      const shoulder=node(torso,side*W*.95,.47+(walker||runner?side*.023:0),0),elbow=node(shoulder,0,-A,0);
      const ar=heavy?.105:boss?.115:runner?.087:.081;
      shape(shoulder,[[-A,.001,.001],[-A+.02,ar*.66,ar*.68],[-A*.5,ar*.86,ar*.88],[-.055,ar,ar],[.04,ar*.66,ar*.66],[.06,.001,.001]],cloth);
      shape(elbow,[[-A*.86,.001,.001],[-A*.82,ar*.67,ar*.65],[-A*.46,ar*.86,ar*.82],[.025,ar*.83,ar*.82],[.045,.001,.001]],walker||runner?cloth:under);
      const hand=node(elbow,0,-A*.87,0);ell(hand,0,-.024,.018,ar*.70,.077,.037,heavy||boss?boot:skin);
      for(let j=0;j<4;j++)ell(hand,(j-1.5)*ar*.31,-.082,.025,ar*.16,.040-(j===0||j===3?.008:0),.018,heavy||boss?boot:skin);
      ell(hand,-side*ar*.52,-.034,.039,.025,.041,.022,heavy||boss?boot:skin);
      if(heavy||boss){
        panel(shoulder,side*.035,-.025,0,ar*1.75,.125,.139,metal,side*.14);
        panel(elbow,0,-.14,.043,ar*.9,.12,.045,dark);
      }
      if(boss){for(let i=0;i<3;i++){const p=mesh(shoulder,'facet',side*(.07+i*.04),.025+i*.035,-.015,.076,.12+i*.045,.075,crystal);p.rotation.z=-side*.4;}}
      if(walker||runner){shape(elbow,[[-A*.85,.001,.001],[-A*.84,ar*.69,ar*.68],[-A*.75,ar*.72,ar*.70],[-A*.72,.001,.001]],under);for(let j=0;j<3;j++)panel(elbow,0,-A*.22-j*.06,ar*.73,ar*.7,.014,.017,cloth,side*.10);}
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
        const stance=side===1?.62:.68,span=d.stride*(side===1?1:.78);
        let z,lift;
        if(u<stance){z=span*(1-2*u/stance);lift=0;}else{const v=(u-stance)/(1-stance);z=span*(-1+2*v*v*(3-2*v));lift=(runner?.12:.07)*(side===1?1:.62)*Math.sin(Math.PI*v);}
        z*=gait;lift*=gait;
        const down=h+gait*.012*Math.cos(2*p)-lift,k=2*Math.acos(Math.min(.999,Math.hypot(down,z)/(2*L)));
        const hip=Math.atan2(-z,down)-k/2;
        thigh.rotation.x=hip;calf.rotation.x=k;foot.rotation.x=-hip-k;
      }
      torso.rotation.set(d.lean+gait*.03*Math.sin(p*2),gait*.09*sw,d.tilt+gait*.05*Math.sin(p+.4));
      neck.rotation.set(-d.lean*.42+gait*.035*Math.sin(p*2+.8),gait*.065*Math.sin(p*.5),-d.tilt*.4);
      head.rotation.set(gait*.025*Math.cos(p),gait*.055*Math.sin(p*.5+.7),d.tilt*.5+gait*.067*Math.sin(p+.7));
      for(const {shoulder,elbow,side} of arms){
        shoulder.rotation.set((runner?-.11:heavy?-.10:boss?-.17:-.16)+gait*side*(runner?.24:.16)*Math.cos(p),0,side*(heavy||boss?.22:.10)+gait*.025*Math.sin(p));
        elbow.rotation.x=(runner?-.28:heavy?-.30:boss?-.42:-.13)-.08*side+gait*.08*Math.sin(p+side);
      }
    }
    animate({time:0,speed:0,face:0});return{root,animate};
  };
}

import { sites, stroke, tip } from './propagation.ts';
import * as T from 'three';

const V=T.Vector3;
let seed=3361;
function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
export function line(p:T.Vector3[],color:number,opacity=1){
  return new T.Line(new T.BufferGeometry().setFromPoints(p), new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));
}
function texture(smoke=false){
  const size=128,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d')!,data=ctx.createImageData(size,size);
  const grid=Array.from({length:65536},rand);
  function noise(x:number,y:number){
    const i=Math.floor(x)+Math.floor(y)*256,u=x%1,v=y%1;
    return (grid[i]*(1-u)+grid[i+1]*u)*(1-v)+(grid[i+256]*(1-u)+grid[i+257]*u)*v;
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const r=Math.hypot(x-64,y-64)/64;
    let alpha=(1-r)**2;
    if(smoke)alpha=Math.max(0,noise(x/23,y/23)*.7+noise(x/9,y/9)*.4+noise(x/3,y/3)*.2-r*.75)*Math.min(1,3*(1-r));
    data.data.set([255,255,255,r<1?255*alpha:0],4*(x+y*size));
  }
  ctx.putImageData(data,0,0);return new T.CanvasTexture(canvas);
}
const star=texture(),cloud=texture(true);
export function glow(color:number,size:number,opacity=1){
  const sprite=new T.Sprite(new T.SpriteMaterial({map:star,color,opacity,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
  sprite.scale.setScalar(size);return sprite;
}
export function environment(scene:T.Scene){
  const sky=new T.Mesh(new T.SphereGeometry(390,60,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{height:{value:0}},
    vertexShader:`varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;uniform float height;
    void main(){
      vec3 d=normalize(dir),sun=normalize(vec3(.72,.045,-.7));
      float h=max(d.y,0.),s=max(0.,dot(d,sun));
      vec3 c=mix(vec3(.088,.21,.3),vec3(.008,.032,.087),1.-exp(-h*6.));
      c+=vec3(.75,.35,.18)*exp(-h*16.)*pow(s,5.);
      c+=vec3(1.,.7,.33)*(pow(s,220.)*.48+smoothstep(.99976,.99983,s));
      c=mix(c,vec3(.008,.021,.053),height*.85);
      gl_FragColor=vec4(c,1.);
    }`
  }));
  sky.renderOrder=-10;scene.add(sky);
  const stars=new T.BufferGeometry().setFromPoints(Array.from({length:5400},()=>new V(rand()*2-1,rand(),rand()*2-1).normalize().multiplyScalar(270)));
  const field=new T.Points(stars,new T.PointsMaterial({color:0xb4deff,size:.58,fog:false,transparent:true,opacity:.7}));
  scene.add(field);
  const fog=new T.FogExp2(0x48788f,.014);scene.fog=fog;
  const sun=new T.DirectionalLight(0xffdfbb,3.2);sun.position.set(6,4,-2);
  const rim=new T.DirectionalLight(0x8edcfe,2);rim.position.set(-5,3,4);
  scene.add(sun,rim,new T.HemisphereLight(0xc0d9ff,0x283248,1.35));
  const ground=new T.PlaneGeometry(340,260,480,360).rotateX(-Math.PI/2);
  const pos=ground.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),t=Math.min(1,Math.abs(z)/35);
    const n=Math.sin(x*.12+z*.07)+.7*Math.cos(x*.31-z*.17)+.4*Math.sin(z*.66+x*.42)+.15*rand();
    pos.setY(i,-7.1+(3+n*2.6+rand()*.48)*t + 1.2*n*(1-t));
  }
  ground.computeVertexNormals();
  const contours=new T.ShaderMaterial({
    vertexShader:`varying vec3 p; varying float light;
      void main(){p=position;light=dot(normal,normalize(vec3(1.,.65,-.5)));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p;varying float light;
      void main(){
        float level=p.y*2.4;
        float scale=max(fwidth(level),.002);
        float contour=1.-smoothstep(0.,.78,abs(fract(level+.5)-.5)/scale);
        float fog=smoothstep(18.,144.,length(p+vec3(44.,0.,0.)-cameraPosition));
        vec3 base=vec3(.012,.062,.098)+vec3(.036,.072,.082)*(.8+light);
        vec3 ink=base+vec3(.03,.13,.14)*contour*(1.-smoothstep(.05,.32,scale));
        gl_FragColor=vec4(mix(ink,vec3(.075,.18,.235),fog),1.);
      }`
  });
  const mountain=new T.Mesh(ground,contours);
  mountain.position.x=44;scene.add(mountain);
  const water=new T.Mesh(new T.PlaneGeometry(340,260).rotateX(-Math.PI/2),new T.MeshPhongMaterial({color:0x06182a,shininess:70,specular:0x05222c}));
  water.position.set(44,-6.8,0);scene.add(water);
  const weather=new T.Group();scene.add(weather);
  for(let i=0;i<410;i++){
    const inCell=i<83;
    const el=new T.Sprite(new T.SpriteMaterial({map:cloud,color:new T.Color().setHSL(.56,.32,.28+rand()*.24),opacity:inCell?.13:.31,depthWrite:false}));
    const scale=rand()*6+5;
    el.scale.set(scale*1.7,scale*.85,1);
    el.position.set(inCell?18+rand()*12:rand()*142-35,inCell?rand()*5-1:4+rand()*5,inCell?rand()*17-12:-(8+rand()*54));
    el.renderOrder=-2;weather.add(el);
  }
  const rain=new T.BufferGeometry();
  const drops=Array.from({length:4300},()=>new V(44+rand()*16,rand()*13-6,rand()*26-13));
  const dropsPos=new T.BufferAttribute(new Float32Array(drops.length*6),3);
  rain.setAttribute('position',dropsPos);
  const shower=new T.LineSegments(rain,new T.LineBasicMaterial({color:0xa8dcff,transparent:true,opacity:.45,depthWrite:false}));
  shower.frustumCulled=false;weather.add(shower);
  const ion=new T.Group();scene.add(ion);
  const mist=new T.Points(new T.BufferGeometry().setFromPoints(Array.from({length:14000},()=>new V(rand()*170-35,24+7*(rand()+rand()+rand()-1.5),rand()*100-55))),
    new T.PointsMaterial({color:0x71f7f8,size:.11,transparent:true,opacity:.56,blending:T.AdditiveBlending,depthWrite:false}));
  ion.add(mist);
  for(let i=0;i<80;i++){
    const t=i/79;
    const ring=line(Array.from({length:141},(_,j)=>new V(j*1.6-68,15+16*t, -6-2*Math.cos(j*.13)-10*t)),0x2ebdbf,.13*Math.sin(t*Math.PI));
    ion.add(ring);
  }
  return (camera:T.Camera,space:boolean,time:number,rainRate:number)=>{
    const h=space?Math.min(1,Math.max(0,camera.position.y/22)):0;
    sky.position.copy(camera.position);field.position.copy(camera.position);sky.material.uniforms.height.value=h;
    field.material.opacity=.46+.4*h;
    fog.density=(space?.006:.012)*(1-.6*h);
    fog.color.set(0x17384c).lerp(new T.Color(0x0b2149),h);
    weather.visible=!space;ion.visible=space;
    mountain.scale.y=space?.43:1;
    water.position.y=-6.8*mountain.scale.y;
    if(!space){
      const count=Math.floor(drops.length*rainRate/80);rain.setDrawRange(0,count*2);
      for(let i=0;i<count;i++){
        const p=drops[i],y=7-((time*8+p.y+9)%14);
        dropsPos.setXYZ(i*2,p.x,y,p.z);
        dropsPos.setXYZ(i*2+1,p.x-.06,y+.34,p.z);
      }
      dropsPos.needsUpdate=true;
    }
  }
}

// Machined cylindrical dipole. Reflections are evaluated in view space so
// narrow highlights remain readable when orbiting the antenna.
function metal() {
  return new T.ShaderMaterial({
    vertexShader:`varying vec3 n; varying vec3 v; varying float axial;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      v=-p.xyz; n=normalMatrix*normal; axial=position.y;
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:`varying vec3 n; varying vec3 v; varying float axial;
    void main(){
      vec3 N=normalize(n), V=normalize(v);
      vec3 R=reflect(-V,N);
      float edge=pow(1.-abs(dot(N,V)),2.);
      float key=pow(max(0.,dot(R,normalize(vec3(-.78,.24,.68)))),10.);
      float strip=exp(-pow(abs(R.x+.47)*13.,2.))*max(0.,R.z);
      float fine=.016*(fract(sin(floor(axial*480.)*19.19)*43758.)-.5);
      vec3 c=vec3(.16,.22,.28)+vec3(.18,.23,.27)*max(0.,N.y+.7*N.z)
             +vec3(.43,.49,.52)*key+.22*strip+vec3(.21,.35,.41)*edge+fine;
      gl_FragColor=vec4(c,1.);
    }`
  });
}

function surfaceCharge(arms:T.Group,r:number) {
  // Each track spans both extremes of one local oscillation. Its length
  // scales with the envelope, even when the instantaneous displacement is zero.
  // The cylinder is rotationally symmetric. Label only the meridian facing
  // the camera, so the far-side tracks never appear outside the silhouette.
  const count=2*sites.length;
  const overlay=new T.Group();
  arms.add(overlay);
  const localEye=new V();
  const particles=new T.InstancedMesh(new T.SphereGeometry(.041,20,14),
    new T.MeshBasicMaterial({color:0xf1ffff}),count);
  const rims=new T.InstancedMesh(new T.SphereGeometry(.053,20,14),
    new T.MeshBasicMaterial({color:0x008fa5,side:T.BackSide}),count);
  const paths=new T.InstancedMesh(new T.CylinderGeometry(.013,.013,2,8),
    new T.MeshBasicMaterial({color:0x55ffef}),count);
  for(const obj of [particles,rims,paths]){
    obj.instanceMatrix.setUsage(T.DynamicDrawUsage);
    obj.frustumCulled=false;
    overlay.add(obj);
  }
  const centers=sites.flatMap(site=>[-1,1].map(sign=>({y:sign*site,range:stroke(site)})));
  const matrix=new T.Matrix4();
  let previous=-1;
  return (phase:number, amplitude:number, eye:T.Vector3)=>{
    arms.worldToLocal(localEye.copy(eye));
    overlay.rotation.y=Math.atan2(localEye.x,localEye.z);
    const motion=-Math.sin(phase);
    const changed=amplitude!==previous;
    for(let i=0;i<count;i++){
      const {y,range}=centers[i];
      const a=amplitude*range;
      if(changed) paths.setMatrixAt(i,matrix.makeScale(1,Math.max(.00001,a),1).setPosition(0,y,r+.01));
      matrix.makeTranslation(0,y+motion*a,r+.012);
      particles.setMatrixAt(i,matrix);
      rims.setMatrixAt(i,matrix);
    }
    particles.instanceMatrix.needsUpdate=rims.instanceMatrix.needsUpdate=true;
    paths.visible=amplitude>.001;
    if(changed)paths.instanceMatrix.needsUpdate=true;
    previous=amplitude;
  };
}

export function aerial(scene:T.Scene,tx:boolean){
  const group=new T.Group(),arms=new T.Group();group.add(arms);scene.add(group);
  const alloy=metal();
  const copper=new T.MeshStandardMaterial({color:0xe4a161,metalness:.47,roughness:.28});
  const insulator=new T.MeshStandardMaterial({color:0x122232});
  function rod(parent:T.Group,r:number,y:number,h:number,m:T.Material){
    const mesh=new T.Mesh(new T.CylinderGeometry(r,r,h,48),m);mesh.position.y=y;parent.add(mesh);
    return mesh;
  }
  const radius=.147;
  const profile=[[0,.103],[.13,.103],[radius,.122],[radius,tip-.045],[.144,tip-.025],
    [.136,tip-.012],[.116,tip],[0,tip]].map(([x,y])=>new T.Vector2(x,y));
  const barrel=new T.LatheGeometry(profile,64);
  rod(arms,.155,0,.112,insulator);
  for(const sign of [-1,1]){
    const arm=new T.Mesh(barrel,alloy);
    if(sign<0)arm.rotation.z=Math.PI;
    arms.add(arm);
    rod(arms,.165,sign*.081,.069,copper);
    rod(arms,.15,sign*.137,.022,insulator);
    rod(arms,.148,sign*(tip-.077),.014,copper);
  }
  const oscillate=surfaceCharge(arms,radius);
  // A rear mounting stub supports both arms without crossing the rotating receiver.
  const pipe=new T.Group();
  const side=tx?1:-1;
  pipe.position.x=-.55*side;
  group.add(pipe);
  rod(pipe,.068,-6.4,12.8,insulator);
  const bracket=rod(pipe,.065,0,.55,insulator);
  bracket.rotation.z=Math.PI/2;bracket.position.x=.275*side;
  rod(pipe,.18,-3.7,1,alloy);
  for(let i=0;i<3;i++){
    const offset=new V(Math.sin(i*2*Math.PI/3),0,Math.cos(i*2*Math.PI/3));
    const other=new V(Math.sin((i+1)*2*Math.PI/3),0,Math.cos((i+1)*2*Math.PI/3));
    const pts=[];
    for(let j=0;j<12;j++){
      const v=offset.clone().multiplyScalar(.25+.064*j);v.y=-3.3-j*.74;
      pts.push(v);
      const v2=other.clone().multiplyScalar(.25+.064*j);v2.y=v.y;
      pipe.add(line([v,v2,v.clone().add(new V(0,-.74,0))],0x98bbc3));
    }pipe.add(line(pts,0xb6d8dc));
  }
  return {group,oscillate,arms};
}

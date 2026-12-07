/* 유니티 씬 뷰를 참고한 카메라.
   카메라 = 피벗(target) + 방향(yaw, pitch) + 거리(distance). 트랙볼 대신 좌우(yaw)·위아래(pitch) 각도만 쓴다.
   왼쪽 클릭: 선택(student.js) · Alt + 왼쪽 드래그: 화면 가운데 물체 중심으로 회전
   우클릭 드래그: 제자리에서 둘러보기 · WASD/QE: 이동 (Shift ×3, 우클릭 중 휠로 속도 조절)
   왼쪽/휠 버튼 드래그: 화면 잡고 끌기 · 휠: 줌 · Home: 전체 보기
   직교 뷰에서는 W/S = 확대/축소, A/D·Q/E = 화면 좌우/상하 */
window.InspectionControls = function(canvas) {
  const normalize=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);};
  const mul=(a,b)=>[
    a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],
    a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
    a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],
    a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
  const rotate=(q,v)=>mul(mul(q,[...v,0]),[-q[0],-q[1],-q[2],q[3]]).slice(0,3);
  const LIMIT=Math.PI/2;
  const state={target:[3,3,0],distance:30,yaw:.6,pitch:-.44,rotation:[0,0,0,1],fov:45,ortho:false,actions:0,mode:'',speed:10};
  function sync(){
    state.pitch=Math.max(-LIMIT,Math.min(LIMIT,state.pitch));
    state.rotation=normalize(mul([0,Math.sin(state.yaw/2),0,Math.cos(state.yaw/2)],[Math.sin(state.pitch/2),0,0,Math.cos(state.pitch/2)]));
  }
  const offset=()=>rotate(state.rotation,[0,0,state.distance]);
  const eyeOf=()=>{const o=offset();return state.target.map((v,i)=>v+o[i]);};
  const axes=()=>({right:rotate(state.rotation,[1,0,0]),up:rotate(state.rotation,[0,1,0]),forward:rotate(state.rotation,[0,0,-1])});

  // 회전 시작 시 피벗 = 화면 가운데에 보이는 물체 표면 (eye는 그대로 두고 target·distance만 바꾼다)
  // 눈에서 화면 가운데 방향으로 광선을 쏴서 상자(AABB)와 가장 먼저 만나는 점을 찾는다
  function pivotToCenter(){
    const model=window.InspectionModel,hid=window.InspectionViewer?.hidden;if(!model)return;
    const eye=eyeOf(),d=rotate(state.rotation,[0,0,-1]);let best=Infinity;
    for(const b of model.boxes){
      if(hid&&(hid.has(b.id)||hid.has(b.group))||b.group==='site')continue;
      let t0=-Infinity,t1=Infinity;
      for(let i=0;i<3;i++){
        const lo=b.position[i]-b.size[i]/2,hi=b.position[i]+b.size[i]/2;
        if(Math.abs(d[i])<1e-9){if(eye[i]<lo||eye[i]>hi){t0=Infinity;break;}continue;}
        let a=(lo-eye[i])/d[i],c=(hi-eye[i])/d[i];if(a>c)[a,c]=[c,a];t0=Math.max(t0,a);t1=Math.min(t1,c);
      }
      if(t0<=t1&&t0>.05&&t0<best)best=t0;
    }
    if(best<Infinity){state.distance=best;state.target=eye.map((v,i)=>v+d[i]*best);}
  }

  // 부드러운 이동 (유니티의 F 포커스처럼 0.4초)
  let anim=null;
  function setView(v,instant=false){
    const to={target:v.target??state.target,distance:v.distance??state.distance,yaw:v.yaw??state.yaw,pitch:v.pitch??state.pitch};
    let dy=(to.yaw-state.yaw)%(2*Math.PI);if(dy>Math.PI)dy-=2*Math.PI;if(dy<-Math.PI)dy+=2*Math.PI;to.yaw=state.yaw+dy;
    if('ortho' in v)state.ortho=v.ortho;
    if(instant){Object.assign(state,{target:[...to.target]},{distance:to.distance,yaw:to.yaw,pitch:to.pitch});sync();anim=null;return;}
    anim={t0:performance.now(),from:{target:[...state.target],distance:state.distance,yaw:state.yaw,pitch:state.pitch},to};
  }
  function home(){setView({target:[3,3,0],distance:30,yaw:.6,pitch:-.44,ortho:false},true);}
  home();

  const keys=new Set();let drag=null,last=performance.now();
  canvas.style.touchAction='none';
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
    if(drag)return;
    let mode=null;
    if(e.button===1||(e.button===0&&!e.altKey))mode='pan';   // 왼쪽 드래그 = 화면 잡고 끌기 (움직이지 않고 떼면 클릭 = 선택)
    else if(e.button===2)mode='look';
    else if(e.button===0&&e.altKey)mode='orbit';
    if(!mode)return;                               // Alt 없는 왼쪽 클릭은 선택(student.js)
    if(mode==='orbit')pivotToCenter();
    e.preventDefault();anim=null;canvas.focus();
    drag={id:e.pointerId,mode,x:e.clientX,y:e.clientY};state.mode=mode;state.actions++;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
    if(drag.mode==='orbit'||drag.mode==='look'){
      const eye=eyeOf();
      if(state.ortho)state.ortho=false;   // O1·O2 직교 뷰에서 돌리면 원근으로 돌아간다
      state.yaw-=dx*.005;state.pitch-=dy*.005;sync();
      if(drag.mode==='look'){const o=offset();state.target=eye.map((v,i)=>v-o[i]);}  // 눈 위치 고정
    }else if(drag.mode==='pan'){
      const r=canvas.getBoundingClientRect(),unit=2*state.distance*Math.tan(state.fov*Math.PI/360)/r.height,{right,up}=axes();
      state.target=state.target.map((v,i)=>v-dx*unit*right[i]+dy*unit*up[i]);
    }
  });
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{if(drag?.id===e.pointerId){drag=null;state.mode='';}});
  canvas.addEventListener('wheel',e=>{e.preventDefault();anim=null;
    if(drag?.mode==='look'){state.speed=Math.max(1,Math.min(80,state.speed*Math.exp(-e.deltaY*.002)));return;}  // 둘러보는 중 휠 = 이동 속도 (유니티와 같음)
   state.distance=Math.max(.12,Math.min(100,state.distance*Math.exp(e.deltaY*.001)));state.actions++;},{passive:false});
  addEventListener('keydown',e=>{
    const k=e.key.toLowerCase();
    // WASD/QE는 우클릭 없이도 이동 (입력창에 글자를 칠 때만 제외)
    if(k.length===1&&'wasdqe'.includes(k)&&!/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName||'')){e.preventDefault();if(!keys.has(k))state.actions++;keys.add(k);anim=null;return;}
    if(document.activeElement!==canvas)return;
    if(e.key==='Home'){e.preventDefault();state.actions++;home();}
  });
  addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  addEventListener('blur',()=>keys.clear());
  addEventListener('keydown',e=>{if(e.key==='Shift')keys.add('shift');});
  addEventListener('keyup',e=>{if(e.key==='Shift')keys.delete('shift');});

  // 매 프레임: 포커스 애니메이션 + 비행 이동
  (function tick(now){
    const dt=Math.min(.05,(now-last)/1000);last=now;
    if(anim){
      const k=Math.min(1,(now-anim.t0)/400),s=k*k*(3-2*k),a=anim.from,b=anim.to;
      state.target=a.target.map((v,i)=>v+(b.target[i]-v)*s);
      state.distance=a.distance*Math.pow(b.distance/a.distance,s);
      state.yaw=a.yaw+(b.yaw-a.yaw)*s;state.pitch=a.pitch+(b.pitch-a.pitch)*s;sync();
      if(k>=1)anim=null;
    }
    if([...keys].some(k=>k!=='shift')){
      const {right,up,forward}=axes(),boost=keys.has('shift')?3:1,mv=[0,0,0];
      const add=(v,s)=>v.forEach((x,i)=>mv[i]+=x*s);
      if(state.ortho){
        // 직교 뷰: 앞뒤로 가도 화면이 안 변하므로 W/S = 확대/축소, A/D·Q/E = 화면 좌우/상하.
        // 속도는 지금 화면 크기에 비례 (1초에 화면 세로의 절반만큼)
        const half=state.distance*Math.tan(state.fov*Math.PI/360),step=half*boost*dt;
        if(keys.has('w'))state.distance*=Math.exp(-.9*boost*dt);
        if(keys.has('s'))state.distance*=Math.exp(.9*boost*dt);
        state.distance=Math.max(.12,Math.min(100,state.distance));
        if(keys.has('d'))add(right,step);if(keys.has('a'))add(right,-step);
        if(keys.has('e'))add(up,step);if(keys.has('q'))add(up,-step);
        state.target=state.target.map((v,i)=>v+mv[i]);
      }else{
        const speed=state.speed*boost*dt;
        if(keys.has('w'))add(forward,1);if(keys.has('s'))add(forward,-1);
        if(keys.has('d'))add(right,1);if(keys.has('a'))add(right,-1);
        if(keys.has('e'))add([0,1,0],1);if(keys.has('q'))add([0,1,0],-1);
        state.target=state.target.map((v,i)=>v+mv[i]*speed);
      }
    }
    requestAnimationFrame(tick);
  })(performance.now());

  function camera(){
    const c={eye:eyeOf(),target:[...state.target],up:rotate(state.rotation,[0,1,0])};
    // 직교일 때 화면 세로 크기 = 원근에서 피벗 거리에 보이던 크기 (유니티와 같은 방식)
    if(state.ortho){c.orthographic=true;c.halfHeight=state.distance*Math.tan(state.fov*Math.PI/360);c.near=.02;c.far=200;
      const o=offset(),n=normalize(o);c.eye=state.target.map((v,i)=>v+n[i]*80);}
    return c;
  }
  return {state,home,camera,setView,axes,eyeOf,pivotToCenter};
};

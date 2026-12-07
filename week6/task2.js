/* 6주차 실습 1 시작 코드. TODO 1~5를 직접 작성하여 완성하세요.
 * 비교 예제 d06-materials.js는 정답을 확인하는 참고 자료입니다.
 * Copilot에 각 TODO와 week06.md 수식을 읽히고 코드를 제안받아도 됩니다.
 * 각 단계에서 무엇이 왜 달라졌는지 직접 화면으로 검증하세요.
 */
(() => {
'use strict';
const cv=document.querySelector('#cv'), gl=D.context(cv); if(!gl)return;
const VS=`#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
uniform mat4 uVP,uModel;
out vec3 vP,vN,vLocal; out vec2 vUV;
void main(){
 vec4 world=uModel*vec4(aPos,1.0);
 vP=world.xyz;
 vN=mat3(transpose(inverse(uModel)))*aNormal;
 vLocal=aPos;
 vUV=aUV;
 gl_Position=uVP*world;
}`;
const FS=`#version 300 es
precision highp float;
const float PI=3.14159265;
in vec3 vP,vN,vLocal; in vec2 vUV; out vec4 outColor;
uniform sampler2D uColor,uNormal,uARM,uEnv;
uniform vec3 uEye,uSunPos,uTint;
uniform bool uEmissive;
uniform float uRough,uMetal,uNormalStrength,uPower,uAmbient,uEnvPower;
uniform float uHeat,uMoss;   // 조건 1: 태양에 가까운 정도(0~1), 조건 2: 이끼 번식(0~1)
uniform int uView;           // 0 최종, 1 기본(마스크 끔), 2 마스크1, 3 마스크2

// 행성 표면에 붙는 불규칙 무늬 (vLocal 기준이라 자전해도 같이 돈다)
float hash(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){
 vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){float s=0.0,a=0.5;for(int k=0;k<4;k++){s+=a*noise(p);p*=2.0;a*=0.5;}return s;}

// 마스크 1: 태양을 정면으로 받는 쪽이 녹아 유리질이 된다. 가까울수록 넓어진다.
float glassMask(vec3 Ng,vec3 L){
 float facing=dot(Ng,L)+0.25*(fbm(vLocal*4.0)-0.5);   // 경계를 울퉁불퉁하게
 float edge=mix(1.05,-0.1,uHeat);                      // 멀면 1.05(없음) → 가까우면 -0.1(낮 쪽 대부분)
 return smoothstep(edge,edge+0.2,facing);
}
// 마스크 2: 이끼가 노이즈 무늬를 따라 번진다. 태양과 상관없이 표면에 붙어 있다.
float mossMask(){
 float n=fbm(vLocal*3.0+vec3(7.1,2.3,4.7));
 float th=mix(0.85,0.2,uMoss);                         // 번식이 클수록 문턱이 낮아져 넓게 퍼짐
 return smoothstep(th,th+0.08,n);
}

vec3 srgbToLinear(vec3 c){
 return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));
}
vec3 linearToSrgb(vec3 c){
 return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
}

// TODO 2: D(GGX), F(Schlick), G(Smith-Schlick)를 계산해
// 직접광 PBR 결과를 반환하세요. 6주차 3-2절을 참고하세요.
vec3 directPBR(vec3 N,vec3 V,vec3 L,vec3 base,float rough,float metal){
 vec3 H = normalize(V + L);
 float nl = max(dot(N,L),0.0), nv = max(dot(N,V),0.0);
 float nh = max(dot(N,H),0.0), vh = max(dot(V,H),0.0);
 float a = rough*rough, a2 = a*a;
 float den = nh*nh*(a2-1.0)+1.0;
 float D = a2 / max(PI*den*den, 1e-6);                 // D: 미세면 분포
 float k = (rough+1.0)*(rough+1.0)/8.0;
 float G = (nl/(nl*(1.0-k)+k)) * (nv/(nv*(1.0-k)+k));  // G: 가림
 vec3 F0 = mix(vec3(0.04), base, metal);
 vec3 F = F0 + (1.0-F0)*pow(1.0-vh,5.0);              // F: 프레넬
 vec3 kd = (1.0-F)*(1.0-metal);
 return (kd*base/PI + D*G*F/max(4.0*nl*nv,1e-4))*nl*uPower;
}

void main(){
 if(uEmissive){outColor=vec4(1.0,0.85,0.4,1.0);return;}
 vec3 N=normalize(vN),V=normalize(uEye-vP),L=normalize(uSunPos-vP);
 float glass=glassMask(N,L), moss=mossMask();
 if(uView==2){outColor=vec4(vec3(glass),1.0);return;}   // 마스크 1 흑백
 if(uView==3){outColor=vec4(vec3(moss),1.0);return;}    // 마스크 2 흑백
 if(uView==1){glass=0.0;moss=0.0;}                      // 기본 표면
 moss*=1.0-glass;                                       // 우선순위: 유리질이 이끼를 태운다
 vec3 base=uTint;
 base = srgbToLinear(texture(uColor, vUV).rgb) * uTint;
 // TODO 1: texture(uColor,vUV).rgb를 읽어 선형화하고 base에 사용하세요.
 // 수치 맵에는 sRGB 변환을 적용하지 마세요.
 base=mix(base,vec3(0.06,0.20,0.04),moss);             // 이끼: 짙은 초록
 base=mix(base,vec3(0.015,0.012,0.010),glass);         // 유리질: 흑요석처럼 검게

 float rough=uRough,metal=uMetal,ao=1.0;
 // TODO 3: uARM의 R(AO), G(roughness), B(metallic)를 읽으세요.
 // 슬라이더 uRough/uMetal은 맵 값에 곱하는 배율입니다.
 vec3 arm = texture(uARM, vUV).rgb;
 ao = arm.r;
 rough = max(arm.g*uRough, 0.045);
 metal = arm.b*uMetal;
 rough=mix(rough,0.95,moss);                           // 이끼: 아주 거칠다
 rough=mix(rough,0.06,glass);                          // 유리질: 매끈하다
 metal=mix(metal,0.0,glass);
 ao=mix(ao,1.0,glass);

 // TODO 4: uNormal에서 접선 공간 법선을 읽고 N을 바꾸세요.
 // vP와 vUV의 dFdx/dFdy로 TBN을 만들어도 됩니다.
 // uNormalStrength=0이면 기하 법선을 그대로 사용하세요.
 if (uNormalStrength > 0.0) {
   vec3 dp1=dFdx(vP), dp2=dFdy(vP);
   vec2 du1=dFdx(vUV), du2=dFdy(vUV);
   vec3 T=cross(dp2,N)*du1.x+cross(N,dp1)*du2.x;
   vec3 B=cross(dp2,N)*du1.y+cross(N,dp1)*du2.y;
   float inv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-8));
   vec3 mapN=texture(uNormal,vUV).xyz*2.0-1.0;
   mapN.xy *= uNormalStrength*(1.0-glass);              // 녹은 곳은 요철이 사라진다
   N=normalize(mat3(T*inv,B*inv,N)*normalize(mapN));
 }

 vec3 color = directPBR(N,V,L,base,rough,metal);
 vec3 F0 = mix(vec3(0.04),base,metal);
 color += uAmbient * ao * (base*(1.0-metal)*(1.0-F0)+F0);
 // TODO 2: 위의 Phong 두 줄을 directPBR(...) 호출과 ambient로 교체하세요.
 // 환경맵을 끄고 uAmbient=0일 때 직접광만 비교해 보세요.

 // TODO 5: 환경 파노라마를 reflect(-V,N) 방향으로 조회해 반사를 더하세요.
 // 금속에서 정반사색은 base, 유전체의 정면 반사율은 약 0.04입니다.
 // 이미지 밝기 uEnvPower와 상수 ambient uAmbient는 별개로 유지하세요.
 vec3 reflected = reflect(-V,N);
 vec2 envUV = vec2(atan(reflected.z,reflected.x)/(2.0*PI)+0.5,
                   asin(clamp(reflected.y,-1.0,1.0))/PI+0.5);
 vec3 envColor = srgbToLinear(textureLod(uEnv,envUV,rough*7.0).rgb);
 vec3 envF0 = mix(vec3(0.04),base,metal);
 color += uEnvPower * ao * envColor * envF0;
 color += glass*uHeat*uHeat*vec3(0.9,0.22,0.04);       // 아주 뜨거우면 녹은 부분이 붉게 빛난다

 color=max(color,vec3(0.0));
 color=color/(1.0+color); // HDR → 표시 범위
 outColor=vec4(linearToSrgb(color),1.0);
}`;
const prog=D.program(gl,VS,FS),U=D.uniforms(gl,prog,[
 'uVP','uModel','uEmissive','uHeat','uMoss','uView','uEye','uSunPos','uTint','uRough','uMetal','uNormalStrength','uPower','uAmbient','uEnvPower',
 'uColor','uNormal','uARM','uEnv'
]);
const mesh=D.upload(gl,D.revolution(D.profiles.sphere(1,48),96));
const assets={wood_planks:['Diffuse','nor_gl','arm'],rusty_metal_04:['Diffuse','nor_gl','arm'],rock_boulder_dry:['Diffuse','nor_gl','arm']};
const textures={},jobs=[];let failed=false;
function load(name){
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,255,255]));
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 jobs.push(new Promise(resolve=>{const img=new Image();img.onload=()=>{
  gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  resolve();
 };img.onerror=()=>{failed=true;resolve();};
 img.src='assets/week06/'+name+(name.endsWith('_arm')?'.png':'.jpg');}));
 return tex;
}
for(const [asset,kinds] of Object.entries(assets))textures[asset]=kinds.map(kind=>load(asset+'_'+kind));
const envTex=load('studio_small_09_tonemapped');
Promise.all(jobs).then(()=>{document.querySelector('#status').textContent=failed?'텍스처 로딩 실패: HTTP 서버와 파일 경로 확인':'텍스처 로딩 완료';});
document.querySelector('#ui').innerHTML='';
const S=D.UI('#ui',[
 {id:'material',type:'select',label:'재질 선택',value:'rock_boulder_dry',options:[
  {value:'rusty_metal_04',label:'녹슨 금속'},{value:'wood_planks',label:'나무'},{value:'rock_boulder_dry',label:'돌'}]},
 {id:'rough',label:'roughness 배율',min:.05,max:1,step:.01,value:1},
 {id:'metal',label:'metallic 배율',min:0,max:1,step:.01,value:1},
 {id:'normal',label:'normal 강도',min:0,max:10,step:.1,value:5},
 {id:'power',label:'직접광 세기',min:0,max:8,step:.1,value:4},
 {id:'ambient',label:'상수 ambient',min:0,max:1,step:.01,value:.15},
 {id:'env',label:'환경맵 반사 세기',min:0,max:3,step:.1,value:1.5},
 {id:'dist',label:'조건 1 · 태양과의 거리 (%)',min:0,max:100,step:1,value:50},
 {id:'moss',label:'조건 2 · 이끼 번식 (%)',min:0,max:100,step:1,value:50},
 {id:'view',type:'select',label:'보기',value:'0',options:[
  {value:'0',label:'최종'},{value:'1',label:'기본 표면 (마스크 끔)'},{value:'2',label:'마스크 1 · 유리질 (흑백)'},{value:'3',label:'마스크 2 · 이끼 (흑백)'}]},
 {id:'pause',type:'check',label:'공전·자전 멈춤',value:false},
]);

const cam=D.orbit(cv,{dist:15,pitch:.3});document.querySelector('#reset').onclick=()=>{cam.dist=15;cam.yaw=0;cam.pitch=.3;};
const model=D.M4.create();let simT=0,lastT=performance.now()/1000;
const view=D.M4.create(),proj=D.M4.create(),vp=D.M4.create();
document.querySelector('#note').textContent='거리가 가까울수록 태양 쪽 표면이 녹아 유리질이 되고, 이끼 번식을 올리면 이끼가 노이즈 무늬를 따라 퍼진다.';
let visible=true;new IntersectionObserver(e=>visible=e[0].isIntersecting).observe(cv);
D.loop(()=>{
 if(!visible||document.hidden)return;
 D.fit(cv);gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0.02,0.03,0.06,1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const eye=cam.eye([0,0,0]);D.M4.lookAt(view,eye,[0,0,0],[0,1,0]);D.M4.perspective(proj,Math.PI/4,cv.width/cv.height,.1,100);D.M4.multiply(vp,proj,view);
 gl.useProgram(prog);gl.uniformMatrix4fv(U.uVP,false,vp);gl.uniform3fv(U.uEye,eye);
 gl.uniform3fv(U.uSunPos,[0,0,0]);gl.uniform3fv(U.uTint,[.6,.6,.6]);
 for(const [key,value] of Object.entries({uRough:S.rough,uMetal:S.metal,uNormalStrength:S.normal,uPower:S.power,uAmbient:S.ambient,uEnvPower:S.env}))gl.uniform1f(U[key],value);
 [...textures[S.material],envTex].forEach((tex,i)=>{
  gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.uniform1i(U[['uColor','uNormal','uARM','uEnv'][i]],i);
 });
 const now=performance.now()/1000; if(!S.pause)simT+=now-lastT; lastT=now; const t=simT;
 const dist01=S.dist/100, r=3+4*dist01;               // 거리 0~100% → 공전 반지름 3~7
 gl.uniform1f(U.uHeat,1-dist01);gl.uniform1f(U.uMoss,S.moss/100);gl.uniform1i(U.uView,parseInt(S.view));
 // 행성: 태양 둘레를 공전하면서 자전
 D.M4.identity(model);
 D.M4.translate(model,model,[r*Math.cos(t*0.3-1.05),0,r*Math.sin(t*0.3-1.05)]);
 D.M4.rotateY(model,model,t*0.8);
 drawSphere(model,false);
 // 태양: 가운데에서 크게, 스스로 빛남
 D.M4.identity(model);
 D.M4.scale(model,model,[1.2,1.2,1.2]);
 drawSphere(model,true);
});
function drawSphere(m,emissive){
 gl.uniformMatrix4fv(U.uModel,false,m);
 gl.uniform1i(U.uEmissive,emissive?1:0);
 gl.bindVertexArray(mesh.vao);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);gl.bindVertexArray(null);
}
})();

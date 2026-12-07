# 7주차 — 전역 조명과 ray tracing

- 이름: 윤재현
- 저장소: https://github.com/dbswogus/cg_2026
- 실행: [실습 1](task1.html) · [실습 2](task2.html)
- 인터넷에서 실행: [실습 1](https://dbswogus.github.io/cg_2026/week7/task1.html) · [실습 2](https://dbswogus.github.io/cg_2026/week7/task2.html)

## Task 1 — 기본 ray tracing으로 일식·월식 구현

픽셀마다 카메라에서 광선을 쏘고, 광선이 처음 만나는 물체를 찾은 뒤, 그 지점에서 별(광원) 쪽으로 그림자 광선을 한 번 더 쏘아 빛이 가려졌는지 확인한다. `task1.js`의 TODO 1~3을 순서대로 채웠다.

### 단계 1 — 카메라 광선 (TODO 1)

```glsl
vec2 uv=(2.0*pixel-uRes)/uRes.y;
vec3 target=vec3(0.0,0.0,-1.8);
vec3 forward=normalize(target-eye);
vec3 right=normalize(cross(forward,vec3(0.0,1.0,0.0)));
vec3 up=cross(right,forward);
return normalize(1.7*forward+uv.x*right+uv.y*up);
```

픽셀 좌표를 화면 가운데가 (0,0)인 좌표로 바꾸고, 카메라가 바라보는 방향(forward)과 화면의 가로(right)·세로(up) 방향을 만든다. 광선 방향은 forward에 픽셀 위치만큼 right와 up을 더한 것이다. 1.7은 화면까지의 거리로, 클수록 시야각이 좁아진다. 4주차의 lookAt과 같은 방식으로 카메라 축을 만든다.

시작 상태에서는 모든 광선이 같은 방향이라 화면 전체가 한 색이었는데, 이 단계 후 바닥과 뒷벽이 원근에 맞게 보이고 드래그하면 시점이 바뀌었다.

### 단계 2 — 광선과 구의 교차 (TODO 2)

```glsl
vec3 oc=ro-center;
float a=dot(rd,rd);
float halfB=dot(oc,rd);
float c=dot(oc,oc)-radius*radius;
float disc=halfB*halfB-a*c;
if(disc<0.0)return -1.0;
float root=sqrt(disc);
float t=(-halfB-root)/a;
if(t>0.002)return t;
t=(-halfB+root)/a;
return t>0.002?t:-1.0;
```

광선 위의 점 `ro + t·rd`가 구 표면(중심까지 거리 = 반지름)에 있다는 식을 t에 대한 2차방정식으로 풀었다. 판별식이 음수면 광선이 구를 지나치고, 양수면 두 교점 중 앞쪽의 양수 t를 고른다. 0.002보다 작은 t를 버리는 것은 출발점 자신과 다시 부딪히는 것을 막기 위해서이다.

이 단계 후 별, 행성, 위성이 평평한 색으로 나타났다. 아직 조명과 그림자는 없다.

### 단계 3 — 직접광과 그림자 광선 (TODO 3)

```glsl
if(id==0)return uColors[0];
vec3 p=ro+t*rd;
vec3 N=id==3?vec3(0.0,1.0,0.0):id==4?vec3(0.0,0.0,1.0):normalize(p-uBodies[id].xyz);
vec3 toStar=uBodies[0].xyz-p;
float lightDistance=length(toStar);
vec3 L=toStar/lightDistance;
float visible=1.0;
if(uShadow==1){
  int blockerId;
  float blockerT=traceScene(p+N*0.004,L,blockerId);
  if(blockerId>0&&blockerT<lightDistance-0.004)visible=0.0;
}
float diffuse=max(dot(N,L),0.0);
float power=4.0/(1.0+0.18*lightDistance*lightDistance);
float ambient=id==2?0.13:0.045;
return surfaceColor(id,p)*(ambient+visible*diffuse*power);
```

교차점 p에서 별 쪽으로 그림자 광선을 쏘고, 별보다 가까운 곳에서 다른 물체와 부딪히면 `visible=0`으로 직접광을 없앤다. 출발점을 법선 방향으로 0.004만큼 띄우는 것은 자기 표면과 다시 부딪히는 것을 막기 위해서이다. 조명은 5주차의 diffuse와 거리 감쇠를 그대로 쓴다. 위성(id 2)은 월식 때도 윤곽이 보이도록 ambient를 조금 크게 두었는데, 이는 대기 굴절을 계산한 것이 아니라 단순화이다.

### 일식과 월식

| | 그림자 광선 켬 | 그림자 광선 끔 |
|---|---|---|
| 일식 (0°) | ![](images/eclipse-shadow-on.png) | ![](images/eclipse-shadow-off.png) |
| 월식 (180°) | ![](images/lunar-shadow-on.png) | ![](images/lunar-shadow-off.png) |

공전 위치 0°에서는 별—위성—행성 순서로 놓여, 위성이 별빛을 가려 행성 표면에 둥근 그림자가 생긴다(일식). 180°에서는 별—행성—위성 순서가 되어, 위성이 행성 그림자 안에 들어가 어두워지고 바닥에도 행성 그림자가 생긴다(월식).

그림자 광선을 끄면 두 위치 모두 그림자가 사라진다. 각 점이 별을 향하고 있는지(N·L)만 보고 사이에 무엇이 있는지는 확인하지 않기 때문이다. 래스터화로 그린 5주차 장면에서 그림자가 없었던 것과 같은 이유이며, ray tracing에서는 그림자 광선 하나로 가림을 직접 확인할 수 있다.

## Task 2 — 기기별 화질·성능 측정과 자동 설정

> ⚠️ 아래 표와 설정은 직접 측정한 값으로 채워야 한다.

### 1. 측정 기기

| 기기 | 종류 | GPU / CPU | OS | 브라우저 | 전원 |
|---|---|---|---|---|---|
| 기기 A | | | | | |
| 기기 B | | | | | |

### 2. 측정 결과 (같은 GitHub Pages 주소, 2~3회 중앙값)

| 기기 | 구분 | 해상도 / 샘플 / 반사 / 고급 효과 | Local (ms) | Ray (ms) | Path (ms) | 화질·반응 |
|---|---|---|---|---|---|---|
| A | 공통 | 640×360 / 8 / 2 / 켬 | | | | |
| A | 고부하 | | | | | |
| A | 적정 | | | | | |
| B | 공통 | 640×360 / 8 / 2 / 켬 | | | | |
| B | 고부하 | | | | | |
| B | 적정 | | | | | |

### 3. 기기별 적정 설정과 이유

### 4. 자동 설정 코드 (`chooseInitialProfile()`)

### 5. 새로고침 후 자동 적용 캡처

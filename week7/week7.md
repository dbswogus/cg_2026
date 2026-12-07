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

광선 위의 점 `ro + t·rd`(출발점에서 t만큼 간 곳)가 구 표면에 있다는 조건을 t에 대한 2차방정식으로 풀었다. 근의 공식에서 루트 안(`disc`)이 음수면 광선이 구를 비껴가고, 양수면 두 교점 중 앞쪽의 양수 t를 고른다. 0.002보다 작은 t를 버리는 것은 출발점 자신과 다시 부딪히는 것을 막기 위해서이다.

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

교차점 p에서 별 쪽으로 그림자 광선을 쏘고, 별보다 가까운 곳에서 다른 물체와 부딪히면 `visible=0`으로 직접광을 없앤다. 출발점을 표면 바깥 방향(법선 N)으로 0.004만큼 띄우는 것은 자기 표면과 다시 부딪히는 것을 막기 위해서이다. 조명은 5주차의 diffuse와 거리 감쇠를 그대로 쓴다. 위성(id 2)은 월식 때도 윤곽이 보이도록 ambient를 조금 크게 두었는데, 이는 대기 굴절을 계산한 것이 아니라 단순화이다.

### 일식과 월식

| | 그림자 광선 켬 | 그림자 광선 끔 |
|---|---|---|
| 일식 (0°) | ![](images/eclipse-shadow-on.png) | ![](images/eclipse-shadow-off.png) |
| 월식 (180°) | ![](images/lunar-shadow-on.png) | ![](images/lunar-shadow-off.png) |

공전 위치 0°에서는 별—위성—행성 순서로 놓여, 위성이 별빛을 가려 행성 표면에 둥근 그림자가 생긴다(일식). 180°에서는 별—행성—위성 순서가 되어, 위성이 행성 그림자 안에 들어가 어두워지고 바닥에도 행성 그림자가 생긴다(월식).

그림자 광선을 끄면 두 위치 모두 그림자가 사라진다. 각 점이 별을 향하고 있는지(N·L)만 보고 사이에 무엇이 있는지는 확인하지 않기 때문이다. 삼각형을 하나씩 칠하는 방식(래스터화)으로 그린 5주차 장면에서 그림자가 없었던 것과 같은 이유이며, ray tracing에서는 그림자 광선 하나로 가림을 직접 확인할 수 있다.

## Task 2 — 기기별 화질·성능 측정과 자동 설정

### 1. 측정 기기

| 기기 | 종류 | GPU / CPU | OS | 브라우저 | 전원 | 시간 측정 방식 |
|---|---|---|---|---|---|---|
| 기기 A | 데스크톱 PC | NVIDIA RTX 4060 Ti / Intel i5-14600KF | Windows | Chrome | 상시 전원 | GPU 실행 시간 (WebGL 타이머) |
| 기기 B | 스마트폰 (아이폰 12 mini) | Apple A14 내장 GPU | iOS | Safari | 배터리 | 브라우저 동기화 포함 (1 ms 단위) |
| 참고 C | 클라우드 리눅스 서버 | GPU 없음 (소프트웨어 렌더링) | Linux | Chromium | 상시 전원 | 브라우저 동기화 포함 |

### 2. 측정 결과 (5회 측정 중앙값)

| 기기 | 구분 | 해상도 / 샘플 / 반사 / 고급 효과 | Local (ms) | Ray (ms) | Path (ms) | 화질·반응 |
|---|---|---|---|---|---|---|
| A | 공통 | 640×360 / 8 / 2 / 켬 | 0.20 | 0.31 | 6.61 | 즉시 반응 |
| A | 고부하 | 1920×1080 / 16 / 3 / 켬 | 0.11 | 0.20 | 13.09 | 고해상도에서도 끊김 없음 |
| A | 적정 (자동 적용) | 960×540 / 16 / 3 / 켬 | 0.38 | 0.70 | 3.64 | 노이즈 적고 즉시 반응 |
| B | 공통 | 640×360 / 8 / 2 / 켬 | 1.0 | 3.0 | 20.0 | 거의 즉시 반응, 노이즈가 조금 보임 |
| B | 고부하 | 1920×1080 / 16 / 3 / 켬 | 4.0 | 17.0 | 256.0 | Path 한 장 0.26초, 조작할 때 끊김이 느껴짐 |
| B | 적정 (자동 적용) | 960×540 / 16 / 3 / 켬 | 2.0 | 5.0 | 64.0 | Path 한 장 0.06초, 노이즈 적고 조작도 부드러움 |
| C | 공통 | 640×360 / 8 / 2 / 켬 | 4.9 | 15.0 | 270.8 | Path 한 장에 0.27초, 조작이 끊김 |
| C | 적정 (자동 적용) | 320×180 / 4 / 1 / 끔 | 2.4 | 4.4 | 24.4 | 노이즈는 많지만 바로 반응함 |

![PC 공통](images/task2-pc-common.png) ![PC 고부하](images/task2-pc-high.png) ![PC 적정](images/task2-pc-fit.png)

- 세 기기 모두 Local < Ray < Path 순서였다. Path는 픽셀마다 여러 경로(표본)를 여러 번 튕기므로 해상도 × 표본 × 반사 횟수에 비례해 비용이 커진다.
- 공통 → 고부하에서 Path가 PC는 6.61 → 13.09 ms(약 2배), 폰은 20 → 256 ms(약 13배)로 늘었다. PC 그래픽카드는 성능에 여유가 있어서 늘어난 일을 많이 흡수한 것으로 보이고, 폰은 늘어난 만큼 거의 그대로 느려졌다.
- 폰에서 960×540 → 1920×1080으로 픽셀 수가 4배가 되자 Path가 64 → 256 ms로 정확히 4배가 되었다.
- PC는 적정(960×540 / 16 / 3)의 Path가 3.64 ms로 공통(6.61 ms)보다 오히려 작게 나왔다. 모든 값이 몇 ms 이하로 너무 작아서, 그래픽카드 속도 변화나 다른 프로그램 같은 측정 오차가 차이보다 크다. PC에서는 어느 설정이든 한 프레임(16 ms) 안에 끝난다는 것까지만 말할 수 있다.
- **측정 방식이 다르다**: PC는 GPU 실행 시간만 재고, Safari(폰)와 C는 동기화까지 포함한 시간이라 숫자를 그대로 비교할 수 없다. 같은 기기 안에서의 배율(Local 대비)로 비교하는 것이 맞다.
- C는 GPU가 없는 환경이라 "아주 느린 기기" 예시로만 넣었다. 저사양 설정에서 Path가 270.8 → 24.4 ms로 줄어 저사양 규칙이 효과가 있음을 확인했다.

### 3. 기기별 적정 설정과 이유

| 등급 | 기준 (공통 조건 Path 시간) | 설정 | 이유 |
|---|---|---|---|
| 고성능 | 25 ms 미만 | 960×540 / 16 / 3 / 켬 | 공통 조건이 한 프레임 안에 끝나면 해상도와 표본을 늘려 노이즈를 줄여도 된다 |
| 보통 | 25 ~ 120 ms | 640×360 / 8 / 2 / 켬 | 기본 공통 조건을 그대로 쓴다 |
| 저사양 | 120 ms 이상 | 320×180 / 4 / 1 / 끔 | C처럼 느리면 화질보다 반응이 먼저다. 이 설정에서 C도 24 ms로 줄었다 |

### 4. 자동 설정 코드 (`chooseInitialProfile()`)

브라우저는 PC와 노트북을 구분해 주지 않으므로, 기기 종류를 추측하지 않고 **직접 한 번 재서** 정한다.

1. 처음 방문하면 저사양 값으로 바로 시작한다. 느린 기기가 첫 화면에서 멈추지 않게 하기 위해서다.
2. 장면 준비가 끝나면 공통 조건으로 Path를 1회 준비하고 3회 재서 중앙값을 구한다 (`autoBenchmark()`).
3. 시간에 따라 등급을 정하고, `localStorage`에 저장한 뒤 설정을 적용한다.
4. 다시 방문하면 `chooseInitialProfile()`이 저장된 등급을 바로 쓴다. `#profile`에 어떤 설정이 어떤 근거로 적용됐는지 표시된다.
5. 수동 선택 메뉴와 「세 방식 측정」 버튼은 그대로 쓸 수 있다.

```js
function chooseInitialProfile(){
  try{const saved=JSON.parse(localStorage.getItem(STORE));
    if(saved&&PROFILES[saved.tier])return {...PROFILES[saved.tier],tier:saved.tier,from:`저장된 측정 (Path ${saved.ms.toFixed(1)} ms)`};}catch(e){}
  return {...PROFILES.low,tier:'low',from:'측정 전 임시값',pending:true};
}
// autoBenchmark(): 640×360 / 8 / 2 / 켬 에서 Path 중앙값 ms
const tier = ms<25 ? 'high' : ms<120 ? 'mid' : 'low';
```

### 5. 새로고침 후 자동 적용 캡처

PC(기기 A)에서 새로고침하자 저장된 측정값으로 **고성능** 설정(960×540 / 16 / 3 / 켬)이 바로 적용되었다. 폰(기기 B)도 공통 조건 Path 20 ms로 고성능이 자동 적용되었다. GPU가 없는 C는 저사양이 적용되었다.

![PC 자동 설정](images/task2-pc-auto.png) ![C 자동 설정](images/task2-auto-profile.png)

- 한계: PC의 자동 벤치마크 값(0.5 ms)이 수동 측정(6.61 ms)보다 훨씬 작게 나왔다. 페이지를 열자마자 재서 GPU가 아직 다른 일을 하지 않았거나 타이머 결과가 일부만 잡혔을 가능성이 있다. 둘 다 25 ms 미만이라 등급은 같았다.

### 6. AI 사용 내용

- Claude에게 `chooseInitialProfile()` 구조(저장된 값이 있으면 그걸 쓰고, 없으면 한 번 재서 저장)와 측정용 스크립트 작성을 맡겼다.
- 처음에는 클라우드 서버(C)를 기기 A로 썼는데, 대면 평가에서 설명할 수 있도록 내 PC로 직접 다시 재서 기기 A로 바꾸고 C는 참고로만 남겼다.
- 고부하 조건은 메뉴의 최대값(1920×1080 / 32 / 4) 대신 PC와 폰 모두 1920×1080 / 16 / 3으로 같게 맞춰 쟀다. C에서는 최대값 측정이 끝나지 않았다.
- 등급 기준 25 ms / 120 ms는 C의 측정값과 "한 프레임 ≈ 16~33 ms"를 기준으로 정했다. PC(6.61 ms)와 폰(20 ms)을 재 보니 둘 다 고성능으로 분류되어 화면도 부드러웠으므로 기준을 그대로 두었다.

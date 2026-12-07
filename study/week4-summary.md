# 4주차 요약 — 카메라와 투영

출처: [4주차 강의](https://cg.catholic.ac.kr/~mgchoi/CG/weeks/week04/) · 키워드: 카메라 좌표계, 역변환, lookAt, 직교 투영, 원근 투영, 절두체, 클리핑, 원근 나눗셈
더 자세한 설명은 [`week4-study.md`](week4-study.md), 직접 조작해 보는 예제는 [`camera-study.html`](../week4/camera-study.html)에 있습니다.

> **한 줄 요약**: 카메라도 행렬이다. **뷰 행렬 V**는 "어디서 어디를 보나", **투영 행렬 P**는 "얼마나 넓게, 원근감은 어떻게"를 정한다. 최종 식은 `gl_Position = P · V · M · 위치`.

---

## 1. 점이 화면에 도착하는 5단계

| 단계 | 계산 | 뜻 |
|---|---|---|
| 모델 → 월드 | $M p$ | 물체를 세계에 놓기 (2주차) |
| 월드 → 뷰 | $V p$ | **카메라 기준**으로 다시 적기 |
| 뷰 → 클립 | $P p$ | (x, y, z, w) 클립 좌표 |
| 클립 → NDC | $(x,y,z)/w$ | **원근 나눗셈**, 결과는 −1~1 |
| NDC → 화면 | 뷰포트 변환 | 픽셀 위치 |

- 카메라 좌표계: 눈이 원점, 오른쪽 +x, 위 +y, **바라보는 방향 −z**입니다. 그래서 카메라 앞의 점은 **z < 0**입니다.
- `gl_Position`에는 **클립 좌표**를 넣습니다. 클리핑($-w\le x,y,z\le w$)과 w 나눗셈은 GPU가 합니다. **셰이더에서 w로 나누지 마세요.**

```glsl
gl_Position = uProj * uView * uModel * vec4(aPos, 1.0); // 오른쪽부터: M(배치) → V(카메라 기준) → P(투영)
```

## 2. 뷰 행렬 = 카메라 배치의 역행렬

- 카메라를 물체처럼 세계에 놓는 행렬을 C라 하면 $\boxed{V=C^{-1}}$입니다. 카메라를 오른쪽으로 옮기면 세계가 왼쪽으로 가는 것과 같습니다.
- $C=TR$이면 $V=R^{-1}T^{-1}$입니다. **위치를 먼저 빼고, 회전을 거꾸로** 적용합니다.
- 예: 카메라가 (0,0,5)에서 −z를 보면 원점 물체의 뷰 좌표는 (0,0,−5)입니다. 카메라를 +x로 2 옮기면 (−2,0,−5)가 되어 물체가 왼쪽으로 갑니다.

## 3. lookAt(eye, target, up)

$$\hat z=\frac{e-t}{\lVert e-t\rVert},\quad \hat x=\frac{up\times\hat z}{\lVert up\times\hat z\rVert},\quad \hat y=\hat z\times\hat x$$

```js
function lookAt(eye, target, up) {                       // 뷰 행렬 V 만들기 (열 우선 16칸)
  const z = normalize(sub(eye, target));                 // 카메라 +z = 시선의 반대 방향
  const x = normalize(cross(up, z));                     // 카메라 +x(오른쪽) = up × z
  const y = cross(z, x);                                 // 카메라 +y(진짜 위) = z × x
  return new Float32Array([                              // WebGL은 한 '열'씩 저장
    x[0], y[0], z[0], 0,                                 // 1열
    x[1], y[1], z[1], 0,                                 // 2열
    x[2], y[2], z[2], 0,                                 // 3열
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,         // 4열: 카메라 위치를 빼는 효과
  ]);                                                    // 행렬 끝
}                                                        // (sub, dot, cross, normalize는 2주차 함수)
```

- `up`은 "대략 위"라는 힌트입니다. 실제 위쪽 축은 외적으로 다시 계산합니다.
- `eye == target`이거나 **up이 시선과 평행**하면 축을 정할 수 없습니다. 궤도 카메라의 상하 각도를 ±89°로 제한하세요.

## 4. 직교 투영 vs 원근 투영

| | 직교 (ortho) | 원근 (perspective) |
|---|---|---|
| 보이는 공간 | 직육면체 | **절두체** (꼭대기를 자른 피라미드) |
| 먼 물체 | **같은 크기** | **작게** |
| 쓰임 | 치수 비교, 도면 (정면·측면·평면도) | 자연스러운 3D 화면 |
| 설정 | left, right, bottom, top, near, far | **fovy**(수직 시야각), **aspect**(가로/세로), near, far |
| w_clip | 1 | $-z_v$ (= 깊이) |

```js
const aspect = canvas.width / canvas.height;             // 화면 비율. 매번 계산해야 찌그러지지 않음
mat4.perspective(proj, 60 * Math.PI / 180,               // 원근: 시야각 60°를 라디안으로
                 aspect, 0.1, 100);                      //   화면비, near, far
const h = 4;                                             // 직교: 세로로 담을 범위의 절반
mat4.ortho(proj, -h * aspect, h * aspect, -h, h,         // 좌우 = 세로 × 화면비
           0.1, 100);                                    //   near, far
```

- **원근**: $y_{ndc}=s\cdot\dfrac{y_v}{-z_v}$ ($s=1/\tan(\text{fovy}/2)$). 깊이로 나누므로 멀수록 작아집니다. 행렬은 w에 깊이를 담고, 나눗셈은 GPU가 합니다.
- **직교**: x·y 계산에 z가 없어 멀어도 크기가 같습니다. 확대하려면 카메라를 옮기지 말고 **h를 줄이세요**.
- 절두체 단면 크기는 깊이 d에서 반높이 $h(d)=d\tan(\text{fovy}/2)$입니다. 물체를 화면에 맞추는 거리를 계산할 때 씁니다.
- 강의 예제 값 (`camera-study.html`로 확인함):
  - 원근 (FOV 90°, n=1, f=9): 점 (1,1,−3) → 클립 (1,1,1.5,3) → NDC (⅓,⅓,0.5)
  - 직교 (x ±4, y ±2, n=2, f=10): 점 (2,1,−6) → NDC (0.5,0.5,0)

## 5. 헷갈리기 쉬운 것

| 조작 | 바뀌는 행렬 | 결과 |
|---|---|---|
| FOV 줄이기 | P | 확대. 물체끼리 크기 비율은 그대로 |
| 카메라 전진 | V | 가까운 물체가 훨씬 더 커짐 |
| near만 바꾸기 | P | 앞부분이 잘림. 크기는 그대로 |

- near·far는 **near는 가능한 크게, far는 필요한 만큼만** 정합니다. near가 너무 작고 far가 너무 크면 깊이 정밀도가 부족해 **Z-fighting**(깜빡임)이 생깁니다.
- 분할 뷰에서는 각 뷰 영역의 **폭/높이**를 aspect로 써야 합니다.

## 6. 과제 3 — 3D 관찰 인터페이스 (요약)

- **목표**: 3D 조작을 모르는 사람도 가상 연구시설의 **표지 6곳(P1~P6)** 을 읽고, **직교 비교 2건(O1 전면, O2 오른쪽 측면)** 을 할 수 있도록 카메라 UI를 개선합니다.
- **순서**:
  1. `baseline` 트랙볼로 직접 관찰하며 불편 3개 이상을 캡처하고 commit합니다.
  2. 사용자와 목표를 정합니다.
  3. 대안 2개 이상을 비교합니다.
  4. `improved`에 구현합니다(AI 사용 가능).
  5. 같은 8건으로 개선 전후를 비교합니다.
- **필수**:
  - 표지를 읽을 수 있는 거리에서 보기
  - O1·O2는 **축 정렬 직교 뷰 + 같은 배율**로 비교
  - 전체 보기로 복귀할 수 있게 하기
  - 찌그러짐 없게 하기
  - 일부를 숨기면 무엇을 숨겼는지 표시하고 복원할 수 있게 하기
- 시작 코드 API로 쓴 예시 코드(표지 정면 카메라, 4분할 뷰)는 `week4-study.md` 8-5절에 있습니다.
- **마감**: 5주차 목요일 수업 전. 제출 구조는 `week4/{baseline, improved, week4.md, images}`입니다.

---

## 7. 내 개선 버전 코드 설명 (`week4/improved/`)

### 7-1. 카메라를 각도로 저장: yaw · pitch · distance

eye를 직접 저장하지 않고 **target에서 어느 방향으로 얼마나 떨어졌나**로 저장한다.

- **yaw**: 좌우로 고개 돌린 각도
- **pitch**: 위아래로 고개 든 각도
- **distance**: target에서 eye까지 거리

비유하면 회전의자에 앉아(yaw), 고개를 들고(pitch), 물건에서 몇 걸음 떨어져(distance) 있는 것이다.

```js
// d04-inspection-controls.js
function sync(){
  state.pitch = Math.max(-LIMIT, Math.min(LIMIT, state.pitch)); // ±90°까지만 → 뒤집힘 방지
  state.rotation = mul(yaw회전, pitch회전);                      // 두 각도를 회전 하나로 합침
}
const offset = () => rotate(state.rotation, [0, 0, state.distance]); // target→eye
const eyeOf  = () => state.target.map((v,i) => v + offset()[i]);     // eye = target + offset
// up = rotate(state.rotation, [0,1,0])
```

- **쿼터니언**(`rotation`)은 회전을 숫자 4개로 담는 방법이다. 여기서는 yaw·pitch를 합친 결과를 담는 그릇이다.

| | 기본: 트랙볼 | 개선: yaw · pitch 각도 |
|---|---|---|
| 방식 | 공 굴리듯 자유 회전 | yaw·pitch 두 각도만 |
| 비유 | 손바닥으로 지구본 굴리기 | 회전의자에 앉아 고개만 들기 |
| 결과 | 화면이 기울 수 있음 | 수평선이 안 기움 |

### 7-2. 회전(Alt+드래그) vs 둘러보기(우클릭)

```js
if (drag.mode === 'orbit' || drag.mode === 'look') {
  const eye = eyeOf();                          // 바꾸기 전 눈 위치
  state.yaw -= dx * .005; state.pitch -= dy * .005; sync();   // 1px ≈ 0.3°
  if (drag.mode === 'look') {                   // 둘러보기면 눈은 그대로, 보는 점만 다시 계산
    const o = offset(); state.target = eye.map((v,i) => v - o[i]);
  }
}
```

| | 고정 | 움직이는 것 | 비유 |
|---|---|---|---|
| 회전 (orbit) | target | eye가 target 주위를 돎 | 조각상 주위를 걸으며 구경 |
| 둘러보기 (look) | eye | target | 제자리에서 고개만 돌림 |

### 7-3. WASD 이동: forward · right · dt

```js
const {right, up, forward} = axes();          // 카메라 기준 오른쪽·위·앞
const speed = state.speed * boost * dt;       // 속도 × 시간 = 이번 프레임 이동 거리
if (keys.has('w')) add(forward, 1);
if (keys.has('d')) add(right, 1);
if (keys.has('e')) add([0,1,0], 1);
state.target = state.target.map((v,i) => v + mv[i] * speed);
```

- **forward / right**: 카메라가 보는 방향과 그 오른쪽이다. 고개를 돌리면 같이 돈다.
- **dt**: 지난 프레임부터 지난 시간(초)이다. 컴퓨터가 빠르든 느리든 "1초에 10m"로 똑같이 간다.
- target만 옮겨도 eye = target + offset이라 eye가 따라온다.
- **직교일 때**: 앞뒤로 가도 크기가 안 변하므로 W/S는 distance를 바꿔 확대·축소한다. A/D·Q/E는 화면 좌우·상하로 옮긴다.

### 7-4. 광선으로 회전 중심 잡기 (`pivotToCenter`)

**광선** = 한 점에서 한 방향으로 쭉 뻗는 선이다. `점(t) = eye + t × 방향`이고, t는 간 거리다.

```js
function pivotToCenter(){
  const eye = eyeOf(), d = rotate(state.rotation, [0,0,-1]);  // 화면 가운데 방향
  for (const b of model.boxes) {
    // 축마다: 광선이 상자의 x·y·z 범위 안에 있는 t 구간을 구해 겹치는 부분만 남김
    t0 = Math.max(t0, a); t1 = Math.min(t1, c);
  }
  // t0 ≤ t1이면 부딪힘 → 가장 가까운 t0 = best
  state.distance = best; state.target = eye.map((v,i) => v + d[i] * best);
}
```

- **AABB**: 축에 나란한 상자다. 건물 부품이 전부 이런 상자다.
- **slab 방법**: 상자를 x·y·z 벽 세 쌍 사이 공간으로 본다. 세 구간이 겹치면 상자를 지나간 것이다. 비유하면 세 문을 모두 통과하는 시간대가 겹쳐야 방 안에 있는 것이다.
- eye는 그대로 두고 target·distance만 바꾸므로 화면은 안 움직이고 돌릴 때 중심만 바뀐다.

### 7-5. 명판 클릭: 광선과 평면 교차

```js
const n = [Math.sin(s.yaw), 0, Math.cos(s.yaw)];     // 명판이 보는 방향(법선)
const tt = dot(명판중심 - o, n) / dot(d, n);          // 평면에 닿는 거리
// 닿은 점이 명판 폭/2, 높이/2 안이면 클릭 성공. 여러 개면 tt가 가장 작은 것
```

- **법선(normal)**: 면에 수직인 방향, 즉 명판이 어느 쪽을 보고 있나다.

### 7-6. 원근 → 직교: halfHeight = distance × tan(fov/2)

```js
c.orthographic = true;
c.halfHeight = state.distance * Math.tan(state.fov * Math.PI / 360);
controls.setView({ yaw: kind === 'right' ? Math.PI/2 : 0, pitch: 0, ortho: true });
```

- **fov**: 위아래 시야각(45°)이다.
- halfHeight는 원근 화면에서 target 거리에 보이던 높이의 절반이다. 직교로 바꿔도 target 위치 물체 크기가 유지된다.
- **정면 (yaw = 0)**: +z → −z. 가로 x, 세로 y.
- **오른쪽 (yaw = 90°)**: +x → −x. 가로 z이고, 오른쪽 벡터가 −z라서 +z가 화면 왼쪽.
- A·B를 한 화면에 넣으면 같은 halfHeight를 쓰니 배율이 같다.

### 7-7. 미니맵: viewport · aspect · VP 행렬

```js
V.drawView(controls.camera(), [0, 0, W, H]);         // 큰 화면
V.drawView(ov, [W - mw - pad, pad, mw, mh]);         // 오른쪽 아래 작은 사각형
const c = [0,1,2,3].map(r => vp[r]*t[0] + vp[4+r]*t[1] + vp[8+r]*t[2] + vp[12+r]);
const nx = c[0]/c[3], ny = c[1]/c[3];                // 빨간 점의 미니맵 좌표 (-1~1)
```

- **viewport**: 캔버스 안에서 그릴 사각형 영역이다.
- **aspect**: drawView가 그 사각형의 w/h로 투영하므로 미니맵도 안 찌그러진다.
- **VP 행렬**: view × projection이다. 3D 위치를 화면 좌표로 바꾼다. 비유하면 실제 건물 위치를 지도 좌표로 옮기는 것이다.

### 7-8. 숨기기

```js
e.target.checked ? hidden.add(g) : hidden.delete(g);   // Set에 그룹 이름 넣고 빼기
// viewer.js: if (!hidden.has(p.group)) drawMesh(...)
```

숨기는 중에는 "⚠️ 숨김 중"과 「모두 복원」이 나온다. 숨긴 걸 표시하고 복원 방법을 줘야 한다는 필수 조건이다.

---

## 8. 대면 평가 답변 (내 버전 기준)

**Q1. 기본 트랙볼에서 무엇이 불편했나?**
> 회전 중심이 건물 한가운데 고정이라 휠로 확대하면 건물 중심으로만 들어갔어요. 가까이서 조금만 돌려도 보던 장치가 화면 밖으로 밀려났어요. O1·O2는 원근 화면이라 판단을 못 하고 보류했어요. 156초, 조작 473회, 6/8이었어요.

**Q2. 사용자·목표·우선 기능은?**
> 시설을 처음 보는 점검자가 8개를 빠짐없이, 어느 장치의 정보인지 알면서 읽는 게 목표예요. 그래서 '자유롭게 이동하기'와 'O1·O2 정확히 비교하기'를 우선했어요.

**Q3. 대안과 선택 이유는?**
> 4분할 뷰는 화면이 작아져 0.28m 명판을 읽기 어려웠어요. 버튼 순간이동은 직접 만들어 써 봤는데, 어디로 왔는지 감이 없었어요. 그래서 유니티 씬 뷰처럼 WASD로 직접 날아다니고 미니맵으로 위치를 보는 방식을 골랐어요.

**Q4. P1~P6 찾아 읽고 위치 보여 주기** (시연)
1. Home으로 전체 보기
2. WASD로 P3까지 이동 (Shift로 빠르게)
3. 명판 클릭 → 패널에 "현재: P3"와 ✓
4. 미니맵 빨간 점 가리키기
5. Home으로 복귀

**Q5. eye·target·up과 회전 중심은?** ← 가장 중요
> 카메라는 target, yaw, pitch, 거리로 정해요. eye는 target에서 그 각도로 거리만큼 떨어진 곳이고, up은 같은 회전을 적용한 위쪽이에요. Alt+드래그를 시작할 때 화면 가운데로 광선을 쏴서 처음 닿는 물체 표면을 target으로 잡아요. 그래서 지금 보는 장치를 중심으로 돌아요.

**Q6. 큰 안내판과 작은 명판을 모두 잘 보려면?**
> 보는 거리가 달라져요. P1 안내판은 멀리서도 읽히지만 0.28m P3 명판은 아주 가까이 가야 해요. W와 휠로 직접 다가가고, 속도는 Shift나 우클릭 중 휠로 바꿔요. 너무 가까우면 near 클리핑 때문에 잘려요.

- near 클리핑 = 카메라 바로 앞 일정 거리 안쪽은 안 그리는 것

**Q7. O1·O2 비교와 직교 뷰 방향은?**
> 정면 직교는 +z에서 −z를 봐요. O1은 두 패널의 상단 높이와 폭이 같아요. 오른쪽 직교는 +x에서 −x를 보고, +z가 화면 왼쪽이에요. O2는 A의 앞 끝이 z≈1.0, B는 z≈0.4라 A가 더 나왔어요. 한 화면에 넣고 비교해서 배율이 같아요.

**Q8. 좋아진 근거, 다시 고친 점, 남은 불편은?**
> 156초 → 76초, 473회 → 85회, 6/8 → 8/8이에요. 두 번째 시도라 학습 효과가 섞였지만, O1·O2를 판단할 수 있게 된 건 위치를 아는 것과 상관없는 차이예요. 다시 고친 점은 네 가지예요.
> - 회전이 엉뚱한 점을 중심으로 돌아서 Alt+드래그와 화면 가운데 물체 기준으로 바꿨어요.
> - WASD가 우클릭 중에만 되고 느려서 상시 동작하게 하고 속도를 올렸어요.
> - 직교에서 W/S가 안 먹혀서 확대·축소로 바꿨어요.
> - 대상 버튼을 체크리스트로 바꿨어요.
>
> 남은 불편은 Alt 회전을 처음엔 모른다는 것, 미니맵이 오른쪽 아래를 가린다는 것이에요.

**Q9. AI 제안을 어떻게 검증·판단했나?**
> 매번 직접 써 보고 판단했어요. 왼쪽 드래그 회전이 이상해서 고쳐 달라고 했어요. 축 기즈모(위 뷰)나 원근↔직교 토글처럼 과제에 필요 없는 건 뺐어요. O2에서 +z가 왼쪽인지는 캡처로 확인했어요.

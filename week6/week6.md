# 6주차 — PBR과 텍스처 매핑

- 이름: 윤재현
- 저장소: https://github.com/dbswogus/cg_2026
- 실행: [실습 1](task1.html) · [실습 2](task2.html)
- 인터넷에서 실행: [실습 1](https://dbswogus.github.io/cg_2026/week6/task1.html) · [실습 2](https://dbswogus.github.io/cg_2026/week6/task2.html)

## Task 1 — 단계별 재질 만들기

시작 코드는 회색 큐브에 Phong 조명만 적용되어 있다. `task1.js`의 TODO 1~5를 순서대로 채우면서 색 텍스처, PBR 직접광, ARM 맵, normal map, 환경맵 반사를 하나씩 추가하였다.

모든 캡처는 같은 시점에서 찍었다. 큐브의 면이 평평해서 기본 시점에서는 하이라이트가 잘 보이지 않아, 큐브를 아래 오른쪽에서 올려다보도록 돌린 시점을 사용하였다.

### 단계 0 — 시작 화면

![단계 0](images/todo1.png)

회색 큐브에 Phong 조명만 적용된 상태이다.

### 단계 1 — 색 맵 읽기 (TODO 1)

```glsl
vec3 base=uTint;
base = srgbToLinear(texture(uColor, vUV).rgb) * uTint;
```

![단계 1](images/todo2.png)

`texture(uColor, vUV)`로 픽셀마다 보간된 UV 위치의 색을 읽는다. JPEG 색 이미지는 사람 눈에 맞춘 sRGB로 저장되어 있어서, 조명 계산 전에 `srgbToLinear()`로 선형 값으로 바꾼다. 셰이더 마지막에 `linearToSrgb()`가 화면 출력용으로 다시 바꿔 주므로 선형화는 여기서 한 번만 한다.

회색 큐브에 녹슨 금속 무늬가 생겼다. normal 맵과 ARM 맵은 색이 아니라 숫자 데이터이므로 이 변환을 적용하지 않는다.

### 단계 2 — Phong을 D·F·G 직접광으로 바꾸기 (TODO 2)

`directPBR()`의 `return vec3(0.0);`을 아래 계산으로 바꾸었다.

```glsl
vec3 H = normalize(V + L);
float nl = max(dot(N,L),0.0), nv = max(dot(N,V),0.0);
float nh = max(dot(N,H),0.0), vh = max(dot(V,H),0.0);
float a = rough*rough, a2 = a*a;
float den = nh*nh*(a2-1.0)+1.0;
float D = a2 / max(PI*den*den, 1e-6);                 // D: 미세면 분포 (GGX)
float k = (rough+1.0)*(rough+1.0)/8.0;
float G = (nl/(nl*(1.0-k)+k)) * (nv/(nv*(1.0-k)+k));  // G: 가림 (Smith-Schlick)
vec3 F0 = mix(vec3(0.04), base, metal);
vec3 F = F0 + (1.0-F0)*pow(1.0-vh,5.0);              // F: 프레넬 (Schlick)
vec3 kd = (1.0-F)*(1.0-metal);
return (kd*base/PI + D*G*F/max(4.0*nl*nv,1e-4))*nl*uPower;
```

`main()`의 Phong 계산은 다음으로 바꾸었다.

```glsl
vec3 color = directPBR(N,V,L,base,rough,metal);
vec3 F0 = mix(vec3(0.04),base,metal);
color += uAmbient * ao * (base*(1.0-metal)*(1.0-F0)+F0);
```

- **D**는 표면의 작은 면들 중 H 방향을 향한 면이 얼마나 많은지를 계산한다. 거칠수록 하이라이트가 넓게 퍼진다.
- **F**는 비스듬히 볼수록 반사가 강해지는 프레넬 효과이다. 정면 반사율 F0는 비금속이 0.04, 금속은 자기 색이다.
- **G**는 작은 면들끼리 빛과 시선을 가리는 비율이다.
- `kd = (1-F)(1-metal)`은 반사하고 남은 빛만 확산으로 쓰고, 금속은 확산을 하지 않게 한다.

`uAmbient = 0`으로 직접광만 켜고 확인하였다. roughness 배율을 1에서 0.2로 낮추면 넓고 흐리던 하이라이트가 좁고 선명해졌다. 이때 metallic 배율이 1이면 하이라이트가 녹 색을 띤 구릿빛이고, 0으로 바꾸면 흰색이 되었다. 금속은 반사색이 자기 색이고, 비금속은 반사율 4%의 흰 반사만 하기 때문이다.

### 단계 3 — ARM 맵 읽기 (TODO 3)

```glsl
vec3 arm = texture(uARM, vUV).rgb;
ao = arm.r;
rough = max(arm.g*uRough, 0.045);
metal = arm.b*uMetal;
```

![단계 3](images/todo3.png)

ARM 맵은 R에 AO, G에 roughness, B에 metallic을 담은 이미지 한 장이다. 이전 단계까지는 슬라이더 값 하나가 큐브 전체에 적용되었지만, 이제는 픽셀마다 다른 값을 읽고 슬라이더는 맵 값에 곱하는 배율이 된다. 숫자 데이터이므로 sRGB 변환을 하지 않는다. roughness가 0이 되면 D 계산의 분모가 0에 가까워지므로 최소값 0.045를 둔다.

단계 1과 같은 시점에서 비교하면, 단계 1에서 큐브 가운데에 크게 맺히던 흰 하이라이트가 사라지고 금속 부분과 녹 부분이 서로 다르게 보인다.

#### 금속 영역과 녹 영역의 차이

금속 부분은 밝은 회색으로 보이고, 녹 부분은 어두운 갈색으로 보인다. ARM 맵을 확인해 보면 금속 부분은 B(metallic) 값이 높고(평균 약 0.6) G(roughness) 값이 낮다(약 0.5). 녹 부분은 B 값이 낮고(약 0.16) G 값이 높다(약 0.7).

녹은 금속 위에 생겼지만 금속이 아니라 산화물이므로 metallic이 0에 가깝다. 그래서 녹은 갈색을 확산으로 칠하고 흰 반사는 약하게만 한다. 금속 부분은 확산이 거의 없고 반사색이 자기 색이 된다. 녹 부분은 roughness도 높아서 하이라이트가 넓게 퍼져 흐려진다.

나무와 돌은 ARM 맵의 B 채널이 거의 검정이라 metallic 배율을 1로 올려도 0 × 1 = 0이 되어 금속이 되지 않았다.

### 단계 4 — normal map 적용 (TODO 4)

```glsl
if (uNormalStrength > 0.0) {
  vec3 dp1=dFdx(vP), dp2=dFdy(vP);
  vec2 du1=dFdx(vUV), du2=dFdy(vUV);
  vec3 T=cross(dp2,N)*du1.x+cross(N,dp1)*du2.x;
  vec3 B=cross(dp2,N)*du1.y+cross(N,dp1)*du2.y;
  float inv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-8));
  vec3 mapN=texture(uNormal,vUV).xyz*2.0-1.0;
  mapN.xy *= uNormalStrength;
  N=normalize(mat3(T*inv,B*inv,N)*normalize(mapN));
}
```

| normal 강도 0 | normal 강도 5 |
|---|---|
| ![normal 0](images/todo4_normal0.png) | ![normal 5](images/todo4_normal5.png) |

normal map은 각 점이 향하는 방향을 이미지로 저장한 것이다. 평평한 곳은 (0.5, 0.5, 1)이라 보라색으로 보인다. `*2.0-1.0`으로 0에서 1 사이의 색 값을 −1에서 1 사이의 방향으로 바꾸고, TBN 행렬로 이미지 기준 방향을 실제 3D 방향으로 바꾼다. T와 B는 `dFdx`, `dFdy`로 옆 픽셀과의 위치·UV 차이를 구해서 만든다.

normal 강도 0과 5를 같은 시점에서 비교하면 표면 명암은 바뀌지만 큐브의 외곽선은 그대로이다. normal map은 정점을 옮기지 않고 조명 계산에 쓰는 방향만 바꾸기 때문이다.

녹슨 금속의 normal map은 기울기가 작아서(평균 약 0.03) 차이가 잘 보이지 않았다. 그래서 기울기가 더 큰 돌 재질로 바꿔 같은 부분을 확대해 비교하였다. 왼쪽이 강도 0, 오른쪽이 강도 5이다.

![돌 normal 비교](images/step4-rock-zoom.png)

### 단계 5 — 환경맵 반사 (TODO 5)

```glsl
vec3 reflected = reflect(-V,N);
vec2 envUV = vec2(atan(reflected.z,reflected.x)/(2.0*PI)+0.5,
                  asin(clamp(reflected.y,-1.0,1.0))/PI+0.5);
vec3 envColor = srgbToLinear(textureLod(uEnv,envUV,rough*7.0).rgb);
vec3 envF0 = mix(vec3(0.04),base,metal);
color += uEnvPower * ao * envColor * envF0;
```

환경맵은 물체를 둘러싼 360° 풍경 이미지이다. `reflect(-V,N)`으로 시선이 표면에서 튕겨 나가는 방향을 구하고, `atan`과 `asin`으로 그 방향을 경도·위도처럼 바꿔 파노라마 이미지의 UV로 쓴다. 거칠수록 흐린 반사가 되도록 `textureLod`에서 roughness에 비례하는 밉맵 단계를 읽는다. 환경 이미지도 색 이미지이므로 선형화한다.

상수 ambient와 환경맵은 모두 주변에서 반사되어 들어오는 간접광을 근사한다. 상수 ambient(`uAmbient`)는 방향과 상관없이 같은 밝기를 더하고, 환경맵(`uEnvPower`)은 반사 방향의 이미지를 읽어 주변 풍경이 비치는 반사를 만든다.

직접광 세기와 상수 ambient를 0으로 두고 환경맵 반사 세기를 0에서 2로 올리면 반사가 남았다. 녹은 비금속이라 F0가 0.04여서 반사는 약하게 보였다. 반대로 환경맵 반사를 0으로 두고 ambient를 올리면 균일한 간접광만 남았다. 직접광, ambient, 환경맵을 모두 0으로 두면 큐브는 검게 되었다. 스스로 빛을 내지 않는 물체는 받은 빛만 반사하기 때문이다.

### 필터링 두 설정 비교

실습 1 화면에는 필터 설정이 없어서 강의의 텍스처 필터링 예제(`d06-texture.html`)에서 비교하였다. 확대 필터 LINEAR, 래핑 REPEAT, UV 반복 16×, 카메라 높이 1.20으로 같게 두고 축소 필터(MIN_FILTER)만 바꾸었다.

![필터링 비교](images/filter-compare.png)

위가 `NEAREST`, 아래가 `LINEAR_MIPMAP_LINEAR`이다.

`NEAREST`는 가장 가까운 텍셀 하나만 읽는다. 멀리 있는 바닥은 화면 픽셀 하나에 텍셀 여러 개가 들어가는데 그중 하나만 골라서, 지평선 쪽 체크무늬가 자글자글하게 깨져 보인다. `LINEAR_MIPMAP_LINEAR`는 미리 줄여 둔 밉맵 중 거리에 맞는 두 단계를 골라 섞기 때문에, 멀리 있는 무늬가 부드러운 회색으로 이어진다.

## Task 2 — 나의 행성 재질 설계

### 1. 행성 설정 — 유리이끼 행성

돌로 된 작은 행성이 태양 둘레를 공전하면서 자전한다. 태양에 가까워지면 햇빛을 정면으로 받는 쪽 표면이 녹아 검고 매끈한 유리질이 되고, 아주 가까우면 녹은 부분이 붉게 빛난다. 그와 별개로 행성 표면에는 이끼가 자라는데, 이끼는 불규칙한 무늬를 따라 번진다. 유리질이 생긴 곳에서는 이끼가 타서 남지 않는다.

안내대로 실습 1의 `task1.js`를 `task2.js`로 복사해 출발하였다. 큐브를 UV 구로 바꿔 행성으로 만들고, 5주차에서 태양을 그린 방식(조명 계산 없이 자체 색으로 그리기)을 참고해 빛을 내는 태양을 추가하였다. 태양은 노란색으로 그리고(`uEmissive`), 빛은 태양 위치에서 각 픽셀로 향하는 point 광원으로 바꾸었다.

```glsl
vec4 world=uModel*vec4(aPos,1.0);
vP=world.xyz;
vN=mat3(transpose(inverse(uModel)))*aNormal;
vLocal=aPos;
```

큐브는 `D.revolution(D.profiles.sphere(1,48),96)`로 만든 UV 구로 바꾸었고, 실습 1의 PBR·ARM·normal map·환경맵 계산은 그대로 사용한다. 바탕 재질은 돌(`rock_boulder_dry`)이다.

### 2. 두 규칙과 코드 위치

| | 조건 1 — 태양과의 거리 | 조건 2 — 이끼 번식 |
|---|---|---|
| UI | `조건 1 · 태양과의 거리 (%)` | `조건 2 · 이끼 번식 (%)` |
| 장면과의 연결 | 슬라이더 값이 공전 반지름을 3~7로 바꾼다 (`task2.js` 200줄) | 장면 변수와 무관한 자유 설계 |
| 마스크 계산 | `glassMask()` (44줄): 빛 방향과 표면 법선의 내적 | `mossMask()` (50줄): `vLocal` 기반 노이즈 |
| 재질 변화 | 색 → 흑요석색, roughness → 0.06, metallic → 0, normal 강도 → 0, 뜨거우면 붉은 발광 | 색 → 짙은 초록, roughness → 0.95 |

```glsl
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
```

`uHeat`는 `1 - 거리/100`이라 태양에 가까울수록 1에 가깝다. 유리질 마스크는 햇빛을 받는 방향에 따라 정해지므로 행성이 자전해도 늘 태양 쪽에 생긴다. 이끼 마스크는 `vLocal`(행성 기준 좌표)로 계산해서 자전하면 이끼 무늬가 행성과 함께 돈다. 두 마스크는 입력이 서로 달라서(빛 방향 / 노이즈) 한쪽 슬라이더만 바꾸면 다른 쪽 무늬는 그대로이다.

마스크를 재질에 연결하는 부분은 다음과 같다. 이끼를 먼저, 유리질을 나중에 섞어서 겹치는 곳은 유리질이 이긴다. `moss*=1.0-glass`(87줄)로 유리질이 생긴 곳의 이끼를 없앴다.

```glsl
base=mix(base,vec3(0.06,0.20,0.04),moss);             // 이끼: 짙은 초록
base=mix(base,vec3(0.015,0.012,0.010),glass);         // 유리질: 흑요석처럼 검게
...
rough=mix(rough,0.95,moss);                           // 이끼: 아주 거칠다
rough=mix(rough,0.06,glass);                          // 유리질: 매끈하다
metal=mix(metal,0.0,glass);
...
mapN.xy *= uNormalStrength*(1.0-glass);              // 녹은 곳은 요철이 사라진다
...
color += glass*uHeat*uHeat*vec3(0.9,0.22,0.04);       // 아주 뜨거우면 녹은 부분이 붉게 빛난다
```

### 3. 조건 1 — 태양과의 거리 0 · 50 · 100

이끼 번식은 30으로 고정하고 거리만 바꾸었다. 공전·자전을 멈추고 같은 시점에서 찍었다.

| 0 | 50 | 100 |
|---|---|---|
| ![](images/task2-cond1-0.png) | ![](images/task2-cond1-50.png) | ![](images/task2-cond1-100.png) |

거리 0에서는 행성이 태양에 바짝 붙고 낮 쪽 대부분이 녹아 붉게 빛난다. 50에서는 공전 반지름이 커지고 유리질이 태양 쪽 가운데로 줄어든다. 100에서는 유리질이 사라지고 원래 돌 표면만 남는다.

### 4. 조건 2 — 이끼 번식 0 · 50 · 100

거리는 60으로 고정하고 이끼 번식만 바꾸었다.

| 0 | 50 | 100 |
|---|---|---|
| ![](images/task2-cond2-0.png) | ![](images/task2-cond2-50.png) | ![](images/task2-cond2-100.png) |

0에서는 이끼가 없고, 50에서는 군데군데 초록 얼룩이 생기며, 100에서는 대부분이 이끼로 덮인다. 태양 쪽의 유리질 부분은 이끼가 자라지 않아 그대로 남는다.

### 5. 흑백 마스크

거리 20, 이끼 번식 60에서 찍었다. 흰색이 1, 검은색이 0이다.

| 마스크 1 — 유리질 | 마스크 2 — 이끼 |
|---|---|
| ![](images/task2-mask1.png) | ![](images/task2-mask2.png) |

유리질 마스크는 태양 쪽 반구에 한 덩어리로 생기고, 이끼 마스크는 표면 전체에 얼룩 모양으로 흩어져 있다. 이끼 마스크는 우선순위를 적용하기 전 값이라 유리질 부분에도 흰색이 보인다.

### 6. 기본 / 변화 비교

같은 시점, 거리 20, 이끼 번식 60이다. 왼쪽은 `보기: 기본 표면`으로 두 마스크를 끈 화면이다.

| 기본 표면 | 변화 후 |
|---|---|
| ![](images/task2-base.png) | ![](images/task2-changed.png) |

색만 바뀐 것이 아니라 roughness도 함께 바뀐다. 유리질은 roughness가 0.06이라 태양 하이라이트가 작고 선명하게 맺히고, 이끼는 0.95라 빛이 넓게 퍼져 무광으로 보인다. 행성이 자전하면 이끼 부분이 유리질 쪽으로 들어갈 때 이끼가 사라지고 검은 유리면이 된다.

### 7. AI 사용 내용

AI에게 실습 1의 `task1.js`를 바탕으로 UV 구 행성과 태양을 그리는 코드, 노이즈 함수(`hash`, `noise`, `fbm`), 두 마스크를 계산하고 재질에 연결하는 코드를 요청했다.

**AI가 만든 첫 결과에서 바뀐 것**

- 처음에는 거리 50에서 유리질 마스크가 흑백 화면에서 거의 보이지 않았다. 유리질은 태양을 향한 쪽에 생기는데, 그 면이 카메라 반대편을 향하고 있었기 때문이다. 공전 시작 각도를 바꾸고 카메라를 조정해서 태양 쪽 면이 보이게 하였다.
- 거리를 100으로 올리면 공전 반지름이 9가 되어 행성이 화면 밖으로 나갔다. 반지름 범위를 3~7로 줄였다.
- 같은 시점에서 비교 화면을 찍을 수 없어서 `공전·자전 멈춤` 체크를 추가하였다.

**추가로 바꾼 것**

- 이끼 색을 짙은 초록 (0.06, 0.20, 0.04)에서 갈색 (0.20, 0.15, 0.05)으로 바꿨다 (`task2.js` 86번 줄). 위의 표·코드·캡처는 바꾸기 전(초록) 기준이다.

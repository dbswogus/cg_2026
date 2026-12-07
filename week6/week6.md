# 6주차 — PBR과 텍스처 매핑

- 이름: 윤재현
- 저장소: https://github.com/dbswogus/cg_2026
- 실행: [실습 1](task1.html) · [실습 2](task2.html)
- 인터넷에서 실행: [실습 1](https://dbswogus.github.io/cg_2026/week6/task1.html) · [실습 2](https://dbswogus.github.io/cg_2026/week6/task2.html)

## Task 1 — 단계별 재질 만들기

시작 코드는 회색 큐브에 Phong 조명만 적용되어 있다. `task1.js`의 TODO 1~5를 순서대로 채우면서 색 텍스처, PBR 직접광, ARM 맵, normal map, 환경맵 반사를 하나씩 추가하였다.

모든 캡처는 같은 시점에서 찍었다. 큐브의 면이 평평해서 기본 시점에서는 하이라이트가 잘 보이지 않아, 큐브를 아래 오른쪽에서 올려다보도록 돌린 시점을 사용하였다.

### 단계 0 — 시작 화면

![단계 0](images/step0-start.png)

회색 큐브에 Phong 조명만 적용된 상태이다.

### 단계 1 — 색 맵 읽기 (TODO 1)

```glsl
vec3 base=uTint;
base = srgbToLinear(texture(uColor, vUV).rgb) * uTint;
```

![단계 1](images/step1-color.png)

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

![단계 3](images/step3-arm.png)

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
| ![normal 0](images/step4-normal0.png) | ![normal 5](images/step4-normal5.png) |

normal map은 각 점이 향하는 방향을 이미지로 저장한 것이다. 평평한 곳은 (0.5, 0.5, 1)이라 보라색으로 보인다. `*2.0-1.0`으로 0~1 색 값을 −1~1 방향으로 바꾸고, TBN 행렬로 이미지 기준 방향을 실제 3D 방향으로 바꾼다. T와 B는 `dFdx`, `dFdy`로 옆 픽셀과의 위치·UV 차이를 구해서 만든다.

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

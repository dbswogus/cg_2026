# 5주차 — 태양 하나로 만드는 낮과 밤

- 이름: 윤재현
- 저장소: https://github.com/dbswogus/cg_2026
- 실행: [실습 1](task1.html) · [실습 2](task2.html)
- 인터넷에서 실행: [실습 1](https://dbswogus.github.io/cg_2026/week5/task1.html) · [실습 2](https://dbswogus.github.io/cg_2026/week5/task2.html)

## Task 1 — 납작한 원을 구로 만들기 — 단계별로 조명 넣기

### 단계 0 — 조명이 없을 때

![단계 0](images/step0.png)

### 확인질문: 구의 모든 픽셀이 같은 색이면 왜 원으로 보입니까? 구로 보이려면 픽셀마다 무엇이 달라져야 합니까?

조명계산이 없으면 모든 픽셀이 같은 색으로 보이게 되어 밝기 차이가 없다. 그러면 테두리(윤곽선)만 구분되는데, 구의 윤곽선은 어느 방향에서 봐도 원이기 때문에 원으로 보인다. 구로 보이게 하려면 픽셀마다 빛의 방향과 법선 사이에 각도를 이용한 계산(내적)을 이용해 조명 계산을 해줘야 한다.

### 단계 1 - 확산 반사

![단계 1](images/step1.png)

```glsl
void main() {
  if (uEmissive) {                    // 광원 자신은 조명 계산을 하지 않는다
    fragColor = vec4(uBaseColor, 1.0);
    return;
  }

  vec3 N = normalize(vNormal);                    // 표면이 향하는 방향
  vec3 L = normalize(uLightPos - vWorldPos);      // 광원 쪽 방향
  vec3 V = normalize(uViewPos  - vWorldPos);      // 눈 쪽 방향
  vec3 diffuse = max(dot(N, L), 0.0) * uBaseColor * uLightColor; //1단계

  fragColor = vec4(diffuse, 1.0);
}
```

### 확인질문: max를 지우면 어떻게 될까요?

아무것도 변하지 않는다. 왜냐하면 내적의 값이 음수가 나와도 밝기를 음수로 표현할 수 없기 때문이다.

### 단계 2 - 환경광

![단계 2](images/step2.png)

```glsl
vec3 ambient = 0.08 * uBaseColor;
fragColor = vec4(ambient + diffuse, 1.0);
```

### 단계 3 - 정반사

![단계 3](images/step3.png)

```glsl
vec3 R = reflect(-L, N);
vec3 specular = pow(max(dot(R, V), 0.0), uShininess) * uLightColor * 0.5;
fragColor = vec4(ambient + diffuse + specular, 1.0);
```


### 단계 4 - 거리 감쇠를 넣는다. (point 광원)

![단계 4](images/step4.png)

```glsl
float d   = length(uLightPos - vWorldPos);
float att = 1.0 / (1.0 + 0.02 * d * d);
fragColor = vec4(ambient + (diffuse + specular) * att, 1.0);
```

### 단계 5 - 법선 행렬로 교체

```glsl
// 바꾸기 전
vNormal = mat3(uModel) * aNormal;
// 바꾼 뒤
vNormal = uNormalMat * aNormal;
```
![단계 5-1](images/step5-1.png)

5-1: `uNormalMat` 사용 (시작 파일의 `normalFromMat4` 그대로, 전치 없음)

![단계 5-2](images/step5-2.png)

5-2: `mat3(uModel)` 사용


#### `mat3(uModel)` 의 문제

`mat3(uModel)` 은 모델 행렬의 스케일을 법선에도 그대로 적용한다. 세로로 늘린 물체에서는 법선도 세로로 같이 늘어나서 표면과 수직이 아니게 된다.
예를 들어 x 를 2배로 늘리면 접선 (-1, 1) 은 (-2, 1) 이 되고, 법선 (1, 1) 을 모델 행렬로 바꾸면 (2, 1) 이 되어 내적이 -3 으로 수직이 아니다.
법선 행렬(역전치)을 쓰면 법선은 x 가 1/2 배가 되어 (0.5, 1) 이 되고, 내적이 0 으로 수직이 유지된다.
그래서 `mat3(uModel)` 캡처는 늘린 모양과 상관없이 구의 음영을 그대로 세로로 늘린 것처럼 하이라이트가 동그랗게 맺힌다.

### 발견한 문제 — 광원 반대쪽이 밝아짐

`uNormalMat` 으로 바꿨는데 오히려 광원 반대쪽이 밝아졌다.(5-1 캡처) 작은행성처럼 균등 스케일인 물체도 빛을 등진 쪽이 밝았다.

원인을 ai와 함께 찾아보니 시작 파일의 `Mat4.normalFromMat4()` 가 주석과 달리 역행렬까지만 계산하고 전치를 하지 않았다.


#### 수정

WebGL2 의 `uniformMatrix3fv` 두 번째 인자를 `true` 로 주면 행렬을 넘기면서 전치한다. 이것으로 역행렬이 역전치가 된다.

```js
// 전
gl.uniformMatrix3fv(U.uNormalMat, false, Mat4.normalFromMat4(model));
// 후
gl.uniformMatrix3fv(U.uNormalMat, true, Mat4.normalFromMat4(model));
```

수정 후 법선은 모델 행렬과 같은 방향으로 회전하고, 늘린 표면의 접선과의 내적도 0 이 되어 수직이 유지된다. step5-3 캡처에서 광원 쪽이 밝고, 세로로 늘린 모양에 맞게 원기둥처럼 세로 띠 모양의 음영이 생긴다.
![단계 5](images/step5-3.png)

5-3: `uNormalMat` 사용 (`uniformMatrix3fv` 의 전치 인자를 `true` 로 수정한 뒤)

### 단계 6- 광원 종류 바꿔보기

![단계 6](images/step6.png)
point에서 directional로 바꾼 사진이다.

```glsl
// point: 픽셀마다 광원 위치를 향하는 방향이 다르다
vec3 L = normalize(uLightPos - vWorldPos);
// directional: 모든 픽셀에서 같은 방향
vec3 L = normalize(vec3(0.4, 0.8, 0.5));
```
point는 위치가 있어서 픽셀마다 L이 다르지만, directional은 방향만 있어서 모든 픽셀이 같은 방향에서 빛을 받는다. 그래서 행성과 달의 밝은 면이 같은 방향을 향하고, 바닥은 광원 근처만 밝던 부분 없이 전체가 고르게 밝다.
![단계 6-2](images/step6-2.png)

spot은 point에 원뿔 범위를 더한 광원이다. 원뿔 안(8° 이내)에만 빛이 닿아서 행성 가운데만 둥글게 밝고, 원뿔 밖의 달은 어둡다. 8°~12° 사이에서 서서히 줄여서 경계가 부드럽다.

```glsl
// [spot] point 처럼 위치가 있고 거리 감쇠도 있지만, 원뿔 바깥은 잘라낸다
  float d   = length(uLightPos - vWorldPos);           // 광원까지 거리
  vec3  L   = (uLightPos - vWorldPos) / d;              // 표면 → 광원 방향
  float att = 1.0 / (1.0 + 0.02 * d * d);               // 거리 감쇠 (point 와 같음)
  vec3  spotDir  = normalize(vec3(0.0, 1.6, 0.0) - uLightPos); // 원뿔 축: 광원 → 행성 중심
  float cosInner = cos(radians(8.0));                   // 이 각도 안은 100%
  float cosOuter = cos(radians(12.0));                  // 이 각도 밖은 0%
  float c = dot(-L, spotDir);                           // 원뿔 축과 이루는 각의 cos
  att *= clamp((c - cosOuter) / (cosInner - cosOuter), 0.0, 1.0); // 경계를 부드럽게 자름
```

## Task 2 — 숲속 캠프파이어의 밤


### 1. 의도

숲속의 어두운 밤에 모닥불이 중심이 되는 장면을 만들고 싶었다. 모닥불의 따뜻한 빛과 천천히 움직이는 푸른 달빛을 함께 두어 밤의 분위기를 표현하고, 한쪽의 랜턴은 손전등 빛으로 강조했다.

### 2. 방법

광원은 세 개를 사용했다. 모닥불은 바닥 가운데보다 조금 위인 `(0, 0.72, 0)`에 point 광원으로 두고 주황색 `(1.0, 0.55, 0.2)`을 사용했다. `uTime`에 따라 밝기를 조금씩 바꿔 불빛이 은은하게 깜빡이게 했다. 달빛은 directional 광원이며 푸른색 `(0.35, 0.45, 0.7)`으로 약하게 설정했다. 표시용 달은 높이 `5.8`, 반지름 `6`인 궤도를 천천히 돌고, 달의 위치에 맞춰 빛의 방향도 장면 중심 쪽으로 바뀐다. 손전등은 장면 한쪽의 `(4.5, 2.8, 2.2)`에서 랜턴 `(2.5, 0.8, 1.2)`을 향하는 흰색 spot 광원으로 두었다. 원뿔 안쪽 각은 10도, 바깥쪽 각은 15도다.

바닥은 어두운 초록색에 shininess 4를 적용해 풀처럼 광택이 적게 보이도록 했다. 모닥불 주위의 바위 다섯 개는 회색 계열에 shininess 6을 사용해 거친 돌 느낌을 냈다. 랜턴 본체는 회청색과 shininess 96으로 금속의 선명한 반사를 표현했고, 통나무는 어두운 갈색과 낮은 shininess로 나무의 무광 질감을 나타냈다. 숫자 키 1, 2, 3으로 모닥불, 달빛, 손전등을 각각 켜고 끌 수 있다.

### 3. 광원별 캡처

각 캡처에서는 표시된 광원 하나만 끄고 나머지 두 광원은 켠다. 가능하면 카메라와 창 크기를 동일하게 맞춘다.

**1번 키로 모닥불 끄기**

![모닥불 끄기](images/task2-light1-off.png)

**2번 키로 달빛 끄기**

![달빛 끄기](images/task2-light2-off.png)

**3번 키로 손전등 끄기**

![손전등 끄기](images/task2-light3-off.png)

### 4. 최종 장면 캡처

세 광원을 모두 켠 최종 장면이다.

![최종 장면](images/task2-final.png)

### 5. AI 사용 내용

AI에게 WebGL2와 GLSL ES 3.00 조건을 지키면서 광원 세 개를 배열 uniform으로 처리하고, 광원마다 diffuse와 specular를 계산하되 ambient는 한 번만 더하도록 요청했다. 이어서 모닥불·달빛·손전등이 있는 캠프파이어 장면, 각 물체의 재질, 모닥불의 시간 기반 깜빡임을 요청했고, 마지막으로 달의 공전과 달빛 방향이 함께 천천히 바뀌도록 추가 요청했다. 프롬프트에서 광원 색과 위치, 손전등 원뿔 각도, 재질의 shininess를 지정했으며 달빛 공전은 후속 요청으로 추가했다.

**고친 것**

처음 받은 코드는 1번 키로 모닥불 광원을 꺼도 불꽃 구가 계속 밝게 보였다. 불꽃 구가 자체발광(`emissive`)으로 그려져서 조명과 상관없이 항상 같은 색으로 나오기 때문이다. 광원이 꺼졌는데 불꽃이 보이면 장면이 어색해서, `lightOn[0]` 값에 따라 켜져 있으면 자체발광 불꽃을, 꺼져 있으면 조명을 받는 어두운 숯을 그리도록 고쳤다.

# 5주차 — 태양 하나로 만드는 낮과 밤

- 이름: 윤재현
- 저장소: https://github.com/dbswogus/cg_2026
- 실행: [실습 1](task1.html) · [실습 2](task2.html)
- 인터넷에서 실행: [실습 1](https://dbswogus.github.io/cg_2026/week5/task1.html) · [실습 2](https://dbswogus.github.io/cg_2026/week5/task2.html)

## Task 1 — 납작한 원을 구로 만들기 — 단계별로 조명 넣기

### 단계 0 — 조명이 없을 때

![단계 0](images/step0.png)

### 확인질문: 구의 모든 픽셀이 같은 색이면 왜 원으로 보입니까? 구로 보이려면 픽셀마다 무엇이 달라져야 합니까?

조명계산이 없으면 모든 픽셀이 같은 색으로 보이게 되고, 구로 보이게 하려면 픽셀마다 빛의 방향과 법선 사이에 각도를 이용한 계산(내적)을 이용해 조명 계산을 해줘야 한다.

### 단계 1 - 확산 반사

![단계 1](images/step1.png)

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

### 확인질문: max를 지우면 어떻게 될까요?

아무것도 변하지 않는다. 왜냐하면 내적의 값이 음수가 나와도 밝기를 음수로 표현할 수 없기 때문이다.

### 단계 2 - 환경광

![단계 2](images/step2.png)

### 단계 3 - 정반사


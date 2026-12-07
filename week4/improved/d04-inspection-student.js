/* 개선 버전: 대상 이동 + 대상 중심 회전 + 직교 비교 뷰 + 전체 미니맵 + 가림 숨기기.
   모델 데이터(위치·크기·명판)는 건드리지 않고 카메라와 UI만 바꾼다. */
(() => {
  'use strict';
  const V = window.InspectionViewer; if (!V) return;
  const { controls, model, hidden, canvas } = V, st = controls.state, M = D.M4;
  const norm = v => { const n = Math.hypot(...v) || 1; return v.map(x => x / n); };
  const qmul = (a, b) => [
    a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
    a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
  const qyaw = a => [0, Math.sin(a/2), 0, Math.cos(a/2)], qpitch = a => [Math.sin(a/2), 0, 0, Math.cos(a/2)];

  // ── 1. 대상별 카메라: target = 명판 중심, eye = 명판 앞쪽(법선 방향) ──
  // 명판 높이가 화면 세로의 약 18%가 되도록 거리 d = (h/0.35)/2 / tan(fov/2)
  function poseFor(p) {
    const fov = 45, h = Math.max(p.size[1], p.size[0] * 0.6);
    const d = Math.max(0.6, (h / 0.18) / 2 / Math.tan(fov * Math.PI / 360));
    return { target: [...p.position], distance: d, rotation: norm(qmul(qyaw(p.yaw), qpitch(-0.12))), fov };
  }
  const HOME = (() => { controls.home(); return { target: [...st.target], distance: st.distance, rotation: [...st.rotation], fov: st.fov }; })();

  // 부드러운 이동: 0.6초 동안 target·distance는 선형, rotation은 nlerp
  let anim = null;
  function flyTo(pose) {
    let r1 = pose.rotation; const dot = st.rotation.reduce((s, x, i) => s + x * r1[i], 0);
    if (dot < 0) r1 = r1.map(x => -x);
    anim = { t0: performance.now(), from: { target: [...st.target], distance: st.distance, rotation: [...st.rotation] }, to: { ...pose, rotation: r1 } };
  }
  function stepAnim() {
    if (!anim) return;
    const k = Math.min(1, (performance.now() - anim.t0) / 600), e = k * k * (3 - 2 * k), a = anim.from, b = anim.to;
    st.target = a.target.map((v, i) => v + (b.target[i] - v) * e);
    st.distance = a.distance * Math.pow(b.distance / a.distance, e);   // 거리는 지수 보간: 멀리서 가까이 갈 때 자연스럽다
    st.rotation = norm(a.rotation.map((v, i) => v + (b.rotation[i] - v) * e));
    if (k >= 1) anim = null;
  }

  // ── 2. UI ──
  const ui = document.querySelector('#student-ui');
  ui.innerHTML = `<h2 style="font-size:15px;margin:14px 0 6px">관찰 이동</h2>
    <div id="s-cur" class="note" style="margin:0 0 8px"></div>
    <div id="s-go" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px"></div>
    <div class="actions" style="margin-top:8px"><button class="btn" id="s-prev" type="button">◀ 이전</button><button class="btn" id="s-home" type="button">전체 보기</button><button class="btn" id="s-next" type="button">다음 ▶</button></div>
    <h2 style="font-size:15px;margin:14px 0 6px">가림 숨기기</h2>
    <div id="s-hide"></div><div id="s-hidden" class="note" style="margin:6px 0"></div>
    <p class="note" style="margin:6px 0">오른쪽 아래 작은 화면: 전체 건물에서 현재 대상 위치(빨간 점). 대상에 있을 때 드래그하면 그 대상을 중심으로 돈다.</p>
    <p id="s-clicks" class="note" style="margin:6px 0"></p>`;
  const items = [...model.poi, ...model.comparisons];
  const done = new Set();
  let current = -1, clicks = 0;
  items.forEach((p, i) => {
    const b = document.createElement('button'); b.className = 'btn'; b.type = 'button'; b.textContent = p.id; b.title = p.name;
    b.onclick = () => { clicks++; go(i); }; document.querySelector('#s-go').append(b);
  });
  document.querySelector('#s-prev').onclick = () => { clicks++; go((current - 1 + items.length) % items.length); };
  document.querySelector('#s-next').onclick = () => { clicks++; go((current + 1) % items.length); };
  document.querySelector('#s-home').onclick = () => { clicks++; current = -1; flyTo(HOME); refresh(); };
  // 기본 「전체 보기」 버튼과 Home 키도 비교 뷰를 해제한다
  document.querySelector('#home').addEventListener('click', () => { anim = null; current = -1; refresh(); });
  canvas.addEventListener('keydown', e => { if (e.key === 'Home') { anim = null; current = -1; refresh(); } });

  const groups = [['furniture', '실험대(가구)'], ['roof', '옥상 태양광 패널'], ['comparison-front', '전면 비교 패널(O1)']];
  for (const [g, label] of groups) {
    const l = document.createElement('label'); l.style.display = 'block';
    l.innerHTML = `<input type="checkbox" data-g="${g}"> ${label} 숨기기`;
    l.querySelector('input').onchange = e => { clicks++; e.target.checked ? hidden.add(g) : hidden.delete(g); refresh(); };
    document.querySelector('#s-hide').append(l);
  }

  function go(i) {
    current = i; const p = items[i];
    if (p.members) anim = null; else flyTo(poseFor(p));
    done.add(p.id); refresh();
  }
  function refresh() {
    const p = items[current];
    document.querySelector('#s-cur').innerHTML = p
      ? `<strong>현재: ${p.id} ${p.name}</strong><br>${p.task}<br>진행 ${done.size}/${items.length}`
      : `<strong>현재: 전체 보기</strong> · 진행 ${done.size}/${items.length}`;
    [...document.querySelectorAll('#s-go button')].forEach((b, i) => {
      b.style.outline = i === current ? '2px solid var(--d-accent)' : '';
      b.style.opacity = done.has(items[i].id) && i !== current ? '.6' : '1';
    });
    const names = groups.filter(([g]) => hidden.has(g)).map(([, l]) => l);
    document.querySelector('#s-hidden').innerHTML = names.length
      ? `⚠️ 숨김 중: ${names.join(', ')} <button class="btn" id="s-restore" type="button">모두 복원</button>` : '숨긴 부분 없음';
    const r = document.querySelector('#s-restore');
    if (r) r.onclick = () => { clicks++; hidden.clear(); document.querySelectorAll('#s-hide input').forEach(c => c.checked = false); refresh(); };
    document.querySelector('#s-clicks').textContent = `새 UI 클릭 ${clicks}회`;
  }
  refresh();

  // ── 3. 그리기: 비교 대상이면 직교 뷰, 아니면 원근 + 미니맵 ──
  const dot = document.createElement('div');
  dot.style.cssText = 'position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:#e23;border:2px solid #fff;pointer-events:none;display:none';
  canvas.parentElement.append(dot);
  const tag = document.createElement('div');
  tag.style.cssText = 'position:absolute;left:10px;top:10px;padding:4px 8px;background:rgba(255,255,255,.85);font:12px/1.5 sans-serif;border-radius:4px;pointer-events:none;display:none';
  canvas.parentElement.append(tag);
  const vm = M.create(), pm = M.create(), vp = M.create();

  V.render = () => {
    stepAnim();
    const W = canvas.width, H = canvas.height, p = items[current];
    if (p && p.members) {
      // O1: +z에서 −z를 본다(가로 x, 세로 y) · O2: +x에서 −x를 본다(가로 z, 세로 y, +z가 화면 왼쪽)
      // 두 물체를 한 화면에 넣으므로 배율이 자동으로 같다. halfHeight 고정 → 화면 세로 = 2×halfHeight m
      const half = 2.2, eye = p.position.map((v, i) => v - p.viewDirection[i] * 40);
      V.drawView({ eye, target: p.position, up: [0, 1, 0], orthographic: true, halfHeight: half, near: 1, far: 80 }, [0, 0, W, H]);
      tag.style.display = 'block';
      tag.textContent = `${p.id} 직교 뷰 · ${p.id === 'O1' ? '전면: +z → −z' : '오른쪽 측면: +x → −x (+z = 화면 왼쪽)'} · 화면 세로 ${2 * half} m (A·B 같은 배율)`;
      dot.style.display = 'none';
      return;
    }
    tag.style.display = 'none';
    V.drawView(controls.camera(), [0, 0, W, H]);
    // 미니맵: 화면의 28% 폭, 자기 비율(16:10)로 그려 찌그러지지 않는다
    const mw = Math.round(Math.min(W, H * 1.6) * 0.28), mh = Math.round(mw / 1.6), pad = Math.round(8 * W / canvas.clientWidth);
    const ov = { eye: [3 + 20, 18, 22], target: [3, 3, 0], up: [0, 1, 0], fov: 45 };
    V.drawView(ov, [W - mw - pad, pad, mw, mh]);
    // 빨간 점: 현재 회전 중심(대상)을 미니맵 카메라로 투영해 HTML로 표시
    M.lookAt(vm, ov.eye, ov.target, ov.up); M.perspective(pm, ov.fov * Math.PI / 180, mw / mh, .02, 180); M.multiply(vp, pm, vm);
    const t = st.target, c = [0, 1, 2, 3].map(r => vp[r] * t[0] + vp[4 + r] * t[1] + vp[8 + r] * t[2] + vp[12 + r]);
    const nx = c[0] / c[3], ny = c[1] / c[3], s = canvas.clientWidth / W;
    dot.style.display = current >= 0 ? 'block' : 'none';
    dot.style.left = ((W - mw - pad) + (nx * .5 + .5) * mw) * s + 'px';
    dot.style.top = (H - (pad + (ny * .5 + .5) * mh)) * s + 'px';
  };
})();

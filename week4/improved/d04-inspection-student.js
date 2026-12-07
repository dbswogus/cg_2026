/* 개선 버전: 유니티 씬 뷰처럼 "선택 → F로 초점 → 둘러보기" 흐름.
   목록 클릭 또는 화면의 명판 클릭 = 선택, 더블클릭 또는 F = 초점 이동.
   오른쪽 아래 미니맵 = 전체 위치.
   모델 데이터(위치·크기·명판)는 건드리지 않는다. */
(() => {
  'use strict';
  const V = window.InspectionViewer; if (!V) return;
  const { controls, model, hidden, canvas } = V, st = controls.state, M = D.M4;
  const items = [...model.poi, ...model.comparisons];
  const done = new Set();
  let selected = -1, clicks = 0;

  // ── 초점 위치 계산 ──
  // P: 명판 앞(법선 방향)에서 약간 위. 명판 높이가 화면 세로의 18%가 되는 거리.
  // O1/O2: 지정 방향의 직교 축 뷰. 화면 세로 4.4m로 고정해 A·B를 같은 배율로 본다.
  function frame(i) {
    const p = items[i]; if (!p) return;
    if (p.members) {
      const yaw = p.id === 'O1' ? 0 : Math.PI / 2;          // O1: +z에서 −z · O2: +x에서 −x
      controls.setView({ target: [...p.position], yaw, pitch: 0, distance: 2.2 / Math.tan(st.fov * Math.PI / 360), ortho: true });
    } else {
      const h = Math.max(p.size[1], p.size[0] * 0.6);
      const d = Math.max(0.6, (h / 0.18) / 2 / Math.tan(st.fov * Math.PI / 360));
      controls.setView({ target: [...p.position], yaw: p.yaw, pitch: -0.12, distance: d, ortho: false });
    }
    done.add(p.id); refresh();
  }
  function select(i) { selected = i; refresh(); }

  // ── UI: 하이어라키 + 숨기기 + 조작 안내 ──
  const ui = document.querySelector('#student-ui');
  ui.innerHTML = `<h2 style="font-size:15px;margin:14px 0 6px">관찰 대상 (클릭: 선택 · F 또는 더블클릭: 이동)</h2>
    <div id="s-cur" class="note" style="margin:0 0 8px"></div>
    <div id="s-list" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px"></div>
    <h2 style="font-size:15px;margin:14px 0 6px">가림 숨기기</h2>
    <div id="s-hide"></div><div id="s-hidden" class="note" style="margin:6px 0"></div>
    <p id="s-clicks" class="note" style="margin:6px 0"></p>`;
  items.forEach((p, i) => {
    const b = document.createElement('button'); b.className = 'btn'; b.type = 'button'; b.textContent = p.id; b.title = p.name;
    b.onclick = () => { clicks++; select(i); };
    b.ondblclick = () => { frame(i); };
    document.querySelector('#s-list').append(b);
  });
  addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 'f' && !st.mode && !/INPUT|SELECT/.test(document.activeElement.tagName)) { st.actions++; frame(selected); }
  });
  const groups = [['furniture', '실험대(가구)'], ['roof', '옥상 태양광 패널'], ['comparison-front', '전면 비교 패널(O1)']];
  for (const [g, label] of groups) {
    const l = document.createElement('label'); l.style.display = 'block';
    l.innerHTML = `<input type="checkbox" data-g="${g}"> ${label} 숨기기`;
    l.querySelector('input').onchange = e => { clicks++; e.target.checked ? hidden.add(g) : hidden.delete(g); refresh(); };
    document.querySelector('#s-hide').append(l);
  }
  document.querySelector('#home').addEventListener('click', () => { refresh(); });

  function refresh() {
    const p = items[selected];
    document.querySelector('#s-cur').innerHTML = (p
      ? `<strong>선택: ${p.id} ${p.name}</strong><br>${p.task}<br><kbd>F</kbd>를 누르면 이 대상 앞으로 이동`
      : `<strong>선택 없음</strong> · 아래 버튼이나 화면의 명판을 클릭`) + `<br>진행 ${done.size}/${items.length}`;
    [...document.querySelectorAll('#s-list button')].forEach((b, i) => {
      b.style.outline = i === selected ? '2px solid var(--d-accent)' : '';
      b.style.opacity = done.has(items[i].id) && i !== selected ? '.6' : '1';
    });
    const names = groups.filter(([g]) => hidden.has(g)).map(([, l]) => l);
    document.querySelector('#s-hidden').innerHTML = names.length
      ? `⚠️ 숨김 중: ${names.join(', ')} <button class="btn" id="s-restore" type="button">모두 복원</button>` : '숨긴 부분 없음';
    const r = document.querySelector('#s-restore');
    if (r) r.onclick = () => { clicks++; hidden.clear(); document.querySelectorAll('#s-hide input').forEach(c => c.checked = false); refresh(); };
    document.querySelector('#s-clicks').textContent = `새 UI 클릭 ${clicks}회`;
  }
  refresh();

  // ── 화면에서 명판 클릭 = 선택 (광선과 명판 평면의 교차) ──
  let downAt = null;
  canvas.addEventListener('pointerdown', e => { if (e.button === 0 && !e.altKey) downAt = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 4) { downAt = null; return; }
    downAt = null; canvas.focus();
    const i = pick(e); if (i >= 0) { clicks++; select(i); }
  });
  canvas.addEventListener('dblclick', e => { const i = pick(e); if (i >= 0) frame(i); });
  function pick(e) {
    const r = canvas.getBoundingClientRect(), x = (2 * (e.clientX - r.left) / r.width - 1), y = 1 - 2 * (e.clientY - r.top) / r.height;
    const cam = controls.camera(), { right, up, forward } = controls.axes(), t = Math.tan(st.fov * Math.PI / 360), asp = r.width / r.height;
    let o, d;
    if (cam.orthographic) { const hh = cam.halfHeight; o = cam.eye.map((v, k) => v + right[k] * x * hh * asp + up[k] * y * hh); d = forward; }
    else { o = cam.eye; d = forward.map((v, k) => v + right[k] * x * t * asp + up[k] * y * t); }
    let best = -1, bestT = Infinity;
    for (const s of model.signs) {
      const n = [Math.sin(s.yaw), 0, Math.cos(s.yaw)], sr = [Math.cos(s.yaw), 0, -Math.sin(s.yaw)];
      const den = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (Math.abs(den) < 1e-6) continue;
      const tt = ((s.position[0] - o[0]) * n[0] + (s.position[1] - o[1]) * n[1] + (s.position[2] - o[2]) * n[2]) / den;
      if (tt <= 0 || tt >= bestT) continue;
      const h = o.map((v, k) => v + d[k] * tt - s.position[k]);
      if (Math.abs(h[0] * sr[0] + h[2] * sr[2]) <= s.size[0] / 2 && Math.abs(h[1]) <= s.size[1] / 2) {
        const idx = items.findIndex(p => p.id === s.id || s.id.startsWith(p.id + '-'));
        if (idx >= 0) { best = idx; bestT = tt; }
      }
    }
    return best;
  }

  const tag = document.createElement('div');
  tag.style.cssText = 'position:absolute;left:10px;top:10px;padding:4px 8px;background:rgba(255,255,255,.85);font:12px/1.5 sans-serif;border-radius:4px;pointer-events:none';
  canvas.parentElement.append(tag);

  // ── 그리기: 메인 뷰 + 미니맵 ──
  const dot = document.createElement('div');
  dot.style.cssText = 'position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:#e23;border:2px solid #fff;pointer-events:none;display:none';
  canvas.parentElement.append(dot);
  const vm = M.create(), pm = M.create(), vp = M.create();
  V.render = () => {
    const W = canvas.width, H = canvas.height;
    V.drawView(controls.camera(), [0, 0, W, H]);
    const half = st.distance * Math.tan(st.fov * Math.PI / 360);
    tag.textContent = (st.ortho ? `직교 · 화면 세로 ${(2 * half).toFixed(1)} m` : '원근') +
      (st.mode === 'look' ? ' · 둘러보기: WASD/QE로 이동, Shift 빠르게' : st.mode === 'orbit' ? ' · 회전: 화면 가운데 물체 중심' : st.mode === 'pan' ? ' · 평행 이동' : ' · 클릭: 선택 · F: 이동 · Alt+드래그: 회전 · 우클릭: 둘러보기');
    // 미니맵: 자기 비율(16:10)로 그려 찌그러지지 않는다
    const mw = Math.round(Math.min(W, H * 1.6) * 0.28), mh = Math.round(mw / 1.6), pad = Math.round(8 * W / canvas.clientWidth);
    const ov = { eye: [23, 18, 22], target: [3, 3, 0], up: [0, 1, 0], fov: 45 };
    V.drawView(ov, [W - mw - pad, pad, mw, mh]);
    // 빨간 점: 선택한 대상(없으면 피벗)을 미니맵 카메라로 투영
    M.lookAt(vm, ov.eye, ov.target, ov.up); M.perspective(pm, ov.fov * Math.PI / 180, mw / mh, .02, 180); M.multiply(vp, pm, vm);
    const t = items[selected]?.position || st.target, c = [0, 1, 2, 3].map(r => vp[r] * t[0] + vp[4 + r] * t[1] + vp[8 + r] * t[2] + vp[12 + r]);
    const nx = c[0] / c[3], ny = c[1] / c[3], s = canvas.clientWidth / W;
    dot.style.display = Math.abs(nx) < 1 && Math.abs(ny) < 1 ? 'block' : 'none';
    dot.style.left = ((W - mw - pad) + (nx * .5 + .5) * mw) * s + 'px';
    dot.style.top = (H - (pad + (ny * .5 + .5) * mh)) * s + 'px';
  };
})();

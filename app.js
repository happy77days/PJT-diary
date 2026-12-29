(() => {
  'use strict';

  const KEY = 'pjt-diary:v1';
  const DEFAULT_TASKS = 10;
  const BUDGET_ROWS = 4;
  const UNTITLED = '제목 없는 프로젝트';

  const STATUS = {
    todo: { label: '시작 전', color: 'var(--pink)' },
    doing: { label: '진행 중', color: 'var(--yellow)' },
    hold: { label: '보류', color: 'var(--purple)' },
    done: { label: '완료', color: 'var(--green)' },
  };
  const CYCLE = ['', 'todo', 'doing', 'hold', 'done'];      // 상태 버튼을 누를 때 순서
  const DONUT_ORDER = ['todo', 'doing', 'done', 'hold'];    // 도넛 그래프에 그리는 순서
  const SAMPLE = { todo: 26, doing: 9, done: 30, hold: 35 }; // 데이터가 없을 때 보여 줄 예시 비율

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* ---------- 저장소 ---------- */
  const newId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function blankStore() {
    const id = newId();
    return { current: id, projects: { [id]: { created: Date.now(), data: {} } } };
  }

  function isValidStore(s) {
    return !!s && typeof s === 'object' && !!s.projects && typeof s.projects === 'object' &&
      Object.keys(s.projects).length > 0 &&
      Object.values(s.projects).every(p => p && typeof p === 'object' && p.data && typeof p.data === 'object');
  }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (isValidStore(s)) {
        if (!s.projects[s.current]) s.current = Object.keys(s.projects)[0];
        return s;
      }
    } catch (e) { /* 저장된 내용이 없거나 읽을 수 없으면 새로 시작 */ }
    return blankStore();
  }

  let store = load();
  let data = store.projects[store.current].data;
  let saveTimer = null;

  const saveState = $('#saveState');

  function flush() {
    clearTimeout(saveTimer);
    saveTimer = null;
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
      saveState.textContent = '자동 저장됨 ✓';
      saveState.classList.remove('error');
    } catch (e) {
      saveState.textContent = '저장 실패 — 백업 저장을 이용하세요';
      saveState.classList.add('error');
    }
  }

  function save() {
    saveState.textContent = '저장 중…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 300);
  }

  function setValue(key, value) {
    if (value === '' || value == null) delete data[key];
    else data[key] = value;
  }

  /* ---------- 반복되는 부분 만들기 ---------- */
  const dateTrio = key =>
    `<span class="date">` +
    `<input data-key="${key}.y" inputmode="numeric" maxlength="4" placeholder="년" aria-label="년">` +
    `<i>/</i><input data-key="${key}.m" inputmode="numeric" maxlength="2" placeholder="월" aria-label="월">` +
    `<i>/</i><input data-key="${key}.d" inputmode="numeric" maxlength="2" placeholder="일" aria-label="일">` +
    `</span>`;

  const lineItems = (prefix, n, label) =>
    Array.from({ length: n }, (_, i) =>
      `<li><input class="line" data-key="${prefix}${i}" aria-label="${label} ${i + 1}"></li>`).join('');

  function buildStatic() {
    $$('[data-date]').forEach(el => { el.outerHTML = dateTrio(el.dataset.date); });

    $('#goals').innerHTML = lineItems('goal', 3, '목표');
    $('#criteria').innerHTML = lineItems('crit', 5, '성공 기준');
    $('#resources').innerHTML = lineItems('res', 5, '필요한 자원');
    $('#risks').innerHTML = lineItems('risk', 3, '위험 요소');
    $('#solutions').innerHTML = lineItems('sol', 3, '해결책');

    $('#milestones').innerHTML = Array.from({ length: 5 }, (_, i) => `
      <div class="ms">
        <div class="ms-head"><span class="ms-chip">마일스톤 ${i + 1}</span>${i < 4 ? '<svg><use href="#i-arrow"/></svg>' : ''}</div>
        <div class="ms-body">
          <div class="ms-date">날짜: ${dateTrio(`m${i}.date`)}</div>
          <ul class="bullets">${lineItems(`m${i}.item`, 4, `마일스톤 ${i + 1} 항목`)}</ul>
        </div>
      </div>`).join('');

    $('#budgetBody').innerHTML = Array.from({ length: BUDGET_ROWS }, (_, i) => `
      <tr>
        <td><span class="cat"><input class="cell" data-key="b${i}.cat" aria-label="항목 ${i + 1}"></span></td>
        <td class="money"><i>₩</i><input class="cell" data-key="b${i}.budget" data-money inputmode="numeric" aria-label="예산 ${i + 1}"></td>
        <td class="money"><i>₩</i><input class="cell" data-key="b${i}.actual" data-money inputmode="numeric" aria-label="실제 ${i + 1}"></td>
        <td><input class="cell" data-key="b${i}.note" aria-label="비고 ${i + 1}"></td>
      </tr>`).join('');

    $('#legend').innerHTML = ['todo', 'doing', 'hold', 'done'].map(k =>
      `<li><span class="sw" style="background:${STATUS[k].color}"></span>${STATUS[k].label}<span class="cnt" data-count="${k}"></span></li>`).join('');
  }

  const taskCount = () => Math.max(1, parseInt(data.taskCount, 10) || DEFAULT_TASKS);

  function buildTasks() {
    $('#taskBody').innerHTML = Array.from({ length: taskCount() }, (_, i) => `
      <tr data-task="${i}">
        <td><div class="task-cell">
          <label class="chk" title="완료 표시"><input type="checkbox" data-done="${i}" aria-label="작업 ${i + 1} 완료"><span></span></label>
          <input class="cell" data-key="t${i}.name" aria-label="작업 ${i + 1}">
        </div></td>
        <td><input class="cell" data-key="t${i}.who" aria-label="담당자 ${i + 1}"></td>
        <td class="c-date">${dateTrio(`t${i}.due`)}</td>
        <td class="c-stars"><span class="stars" data-stars="${i}">${[1, 2, 3].map(n =>
          `<button type="button" data-n="${n}" title="우선순위 ${n}단계" aria-label="우선순위 ${n}단계"><svg><use href="#i-star"/></svg></button>`).join('')}</span></td>
        <td class="c-status"><button type="button" class="status" data-status="${i}"></button></td>
      </tr>`).join('');
  }

  /* ---------- 화면 갱신 ---------- */
  function fill(root = document) {
    $$('[data-key]', root).forEach(el => { el.value = data[el.dataset.key] ?? ''; });
  }

  function refreshTask(i) {
    const row = $(`tr[data-task="${i}"]`);
    if (!row) return;
    const state = data[`t${i}.status`] || '';
    const stars = Number(data[`t${i}.stars`]) || 0;
    const btn = $('.status', row);
    const label = state ? STATUS[state].label : '미지정';
    btn.dataset.state = state;
    btn.title = `상태: ${label} (눌러서 변경)`;
    btn.setAttribute('aria-label', `작업 ${i + 1} 상태: ${label}`);
    $('[data-done]', row).checked = state === 'done';
    row.classList.toggle('is-done', state === 'done');
    $$('.stars button', row).forEach(b => b.classList.toggle('on', Number(b.dataset.n) <= stars));
  }

  function refreshPriority() {
    const wrap = $('#priority');
    wrap.classList.toggle('has-choice', !!data.priority);
    $$('.chip', wrap).forEach(c => c.setAttribute('aria-pressed', String(c.dataset.priority === data.priority)));
  }

  function updateDonut() {
    const counts = { todo: 0, doing: 0, hold: 0, done: 0 };
    for (let i = 0; i < taskCount(); i++) {
      const s = data[`t${i}.status`];
      if (s && s in counts) counts[s]++;
    }
    const total = counts.todo + counts.doing + counts.hold + counts.done;
    const src = total ? counts : SAMPLE;
    const sum = total || 100;
    const active = DONUT_ORDER.filter(k => src[k] > 0);
    const gap = active.length > 1 ? 1 : 0;

    let acc = 0;
    let html = '';
    for (const k of active) {
      const pct = (src[k] / sum) * 100;
      const len = Math.max(pct - gap, 0.2);
      html += `<circle cx="21" cy="21" r="15.915" fill="none" stroke-width="8" style="stroke:${STATUS[k].color}" ` +
        `stroke-dasharray="${len} ${100 - len}" stroke-dashoffset="${25 - acc}"/>`;
      acc += pct;
    }
    if (total) {
      html += `<text x="21" y="21.500" text-anchor="middle" font-size="7.500">${Math.round((counts.done / total) * 100)}%</text>` +
        `<text x="21" y="27" text-anchor="middle" font-size="4.200">완료</text>`;
    }
    const donut = $('#donut');
    donut.innerHTML = html;
    donut.classList.toggle('is-sample', !total);
    $$('[data-count]').forEach(el => { el.textContent = total ? `${counts[el.dataset.count]}개` : ''; });
  }

  const toNumber = v => {
    const n = parseFloat(String(v ?? '').replace(/[^\d.-]/g, ''));
    return Number.isFinite(n) ? n : 0;
  };
  const formatMoney = n => n.toLocaleString('ko-KR');

  function updateBudget() {
    for (const [field, outId] of [['budget', '#sumBudget'], ['actual', '#sumActual']]) {
      let sum = 0;
      let any = false;
      for (let i = 0; i < BUDGET_ROWS; i++) {
        const v = data[`b${i}.${field}`];
        if (v != null && String(v).trim() !== '') { any = true; sum += toNumber(v); }
      }
      $(outId).textContent = any ? formatMoney(sum) : '';
    }
  }

  function refreshSelect() {
    const sel = $('#projectSelect');
    const entries = Object.entries(store.projects).sort((a, b) => (a[1].created || 0) - (b[1].created || 0));
    sel.replaceChildren(...entries.map(([id, p]) => {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = (p.data.name || '').trim() || UNTITLED;
      return opt;
    }));
    sel.value = store.current;
    document.title = `${(data.name || '').trim() || '프로젝트'} · 프로젝트 플래너`;
  }

  function renderAll() {
    data = store.projects[store.current].data;
    buildTasks();
    fill();
    for (let i = 0; i < taskCount(); i++) refreshTask(i);
    refreshPriority();
    updateDonut();
    updateBudget();
    refreshSelect();
  }

  /* ---------- 입력 처리 ---------- */
  document.addEventListener('input', e => {
    const el = e.target;
    const key = el.dataset ? el.dataset.key : null;
    if (!key) return;

    if (el.closest('.date')) {
      const digits = el.value.replace(/\D/g, '');
      if (digits !== el.value) el.value = digits;
      if (digits.length === el.maxLength) {
        const inputs = $$('input', el.closest('.date'));
        const next = inputs[inputs.indexOf(el) + 1];
        if (next) next.focus();
      }
    }

    setValue(key, el.value);
    if (key === 'name') refreshSelect();
    if (el.hasAttribute('data-money')) updateBudget();
    save();
  });

  // 금액 칸에서 벗어나면 천 단위 쉼표를 넣어 정리
  document.addEventListener('focusout', e => {
    const el = e.target;
    if (!el.hasAttribute || !el.hasAttribute('data-money')) return;
    const raw = el.value.trim();
    if (!raw) return;
    const formatted = /\d/.test(raw) ? formatMoney(toNumber(raw)) : '';
    if (formatted !== el.value) {
      el.value = formatted;
      setValue(el.dataset.key, formatted);
      updateBudget();
      save();
    }
  });

  document.addEventListener('change', e => {
    const el = e.target;
    if (!el.dataset || el.dataset.done == null) return;
    const i = Number(el.dataset.done);
    setValue(`t${i}.status`, el.checked ? 'done' : 'doing');
    refreshTask(i);
    updateDonut();
    save();
  });

  document.addEventListener('click', e => {
    const star = e.target.closest('.stars button');
    if (star) {
      const i = Number(star.parentElement.dataset.stars);
      const n = Number(star.dataset.n);
      setValue(`t${i}.stars`, Number(data[`t${i}.stars`]) === n ? '' : n); // 같은 별을 다시 누르면 지움
      refreshTask(i);
      save();
      return;
    }

    const status = e.target.closest('.status');
    if (status) {
      const i = Number(status.dataset.status);
      const cur = data[`t${i}.status`] || '';
      setValue(`t${i}.status`, CYCLE[(CYCLE.indexOf(cur) + 1) % CYCLE.length]);
      refreshTask(i);
      updateDonut();
      save();
      return;
    }

    const chip = e.target.closest('.chip');
    if (chip) {
      setValue('priority', data.priority === chip.dataset.priority ? '' : chip.dataset.priority);
      refreshPriority();
      save();
    }
  });

  /* ---------- 작업 줄 추가 / 삭제 ---------- */
  const taskKeys = i => Object.keys(data).filter(k => k.startsWith(`t${i}.`));

  $('#btnAddTask').addEventListener('click', () => {
    data.taskCount = taskCount() + 1;
    renderAll();
    save();
    const last = $(`tr[data-task="${taskCount() - 1}"] [data-key$=".name"]`);
    if (last) last.focus();
  });

  $('#btnRemoveTask').addEventListener('click', () => {
    const n = taskCount();
    if (n <= 1) return;
    const keys = taskKeys(n - 1);
    if (keys.length && !confirm('마지막 줄에 입력한 내용이 있습니다. 삭제할까요?')) return;
    keys.forEach(k => delete data[k]);
    data.taskCount = n - 1;
    renderAll();
    save();
  });

  /* ---------- 프로젝트 관리 ---------- */
  $('#projectSelect').addEventListener('change', e => {
    if (!store.projects[e.target.value]) return;
    store.current = e.target.value;
    renderAll();
    flush();
    window.scrollTo({ top: 0 });
  });

  $('#btnNew').addEventListener('click', () => {
    const id = newId();
    store.projects[id] = { created: Date.now(), data: {} };
    store.current = id;
    renderAll();
    flush();
    window.scrollTo({ top: 0 });
    $('#f-name').focus();
  });

  $('#btnDelete').addEventListener('click', () => {
    const name = (data.name || '').trim() || UNTITLED;
    if (!confirm(`"${name}" 프로젝트를 삭제할까요?\n삭제하면 되돌릴 수 없습니다.`)) return;
    delete store.projects[store.current];
    const rest = Object.keys(store.projects);
    if (rest.length) store.current = rest[rest.length - 1];
    else store = blankStore();
    renderAll();
    flush();
  });

  $('#btnPrint').addEventListener('click', () => window.print());

  $('#btnExport').addEventListener('click', () => {
    flush();
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const url = URL.createObjectURL(new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `프로젝트-다이어리-백업-${stamp}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  $('#btnImport').addEventListener('click', () => $('#importFile').click());

  $('#importFile').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (err) {
      alert('백업 파일을 읽을 수 없습니다. 올바른 JSON 파일인지 확인해 주세요.');
      return;
    }
    if (!isValidStore(parsed)) {
      alert('프로젝트 다이어리 백업 파일이 아닙니다.');
      return;
    }
    const n = Object.keys(parsed.projects).length;
    if (!confirm(`백업 파일의 프로젝트 ${n}개로 현재 내용을 모두 바꿉니다. 계속할까요?`)) return;
    if (!parsed.projects[parsed.current]) parsed.current = Object.keys(parsed.projects)[0];
    store = parsed;
    renderAll();
    flush();
  });

  window.addEventListener('beforeunload', () => { if (saveTimer) flush(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && saveTimer) flush(); });

  /* ---------- 시작 ---------- */
  buildStatic();
  renderAll();
})();

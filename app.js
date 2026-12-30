(() => {
  'use strict';

  const KEY = 'pjt-diary:v1';
  const DEFAULT_TASKS = 10;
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
    return { current: id, projects: { [id]: { created: Date.now(), data: {} } }, study: {}, events: {} };
  }

  // 공부일기·이벤트 칸이 없는 예전 저장본이나 백업도 그대로 쓸 수 있게 빠진 부분을 채운다
  function normalize(s) {
    if (!s.projects[s.current]) s.current = Object.keys(s.projects)[0];
    for (const k of ['study', 'events']) {
      if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {};
    }
    return s;
  }

  function isValidStore(s) {
    return !!s && typeof s === 'object' && !!s.projects && typeof s.projects === 'object' &&
      Object.keys(s.projects).length > 0 &&
      Object.values(s.projects).every(p => p && typeof p === 'object' && p.data && typeof p.data === 'object');
  }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (isValidStore(s)) return normalize(s);
    } catch (e) { /* 저장된 내용이 없거나 읽을 수 없으면 새로 시작 */ }
    return blankStore();
  }

  let store = load();
  let data = store.projects[store.current].data;
  let saveTimer = null;
  let onLocalChange = () => {}; // 이 기기에 저장할 때마다 부른다(클라우드 동기화가 켜져 있으면 올릴 준비를 한다)

  const saveState = $('#saveState');

  function flush() {
    clearTimeout(saveTimer);
    saveTimer = null;
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
      saveState.textContent = '자동 저장됨 ✓';
      saveState.classList.remove('error');
      onLocalChange();
    } catch (e) {
      saveState.textContent = '저장 실패 — 기기 저장 공간을 확인하세요';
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
    $('#risks').innerHTML = lineItems('risk', 4, '위험 요소');
    $('#solutions').innerHTML = lineItems('sol', 4, '해결책');

    $('#milestones').innerHTML = Array.from({ length: 5 }, (_, i) => `
      <div class="ms">
        <div class="ms-head"><input class="ms-chip" data-key="m${i}.title" data-default="마일스톤 ${i + 1}" placeholder="마일스톤 ${i + 1}" maxlength="24" title="눌러서 이름 수정" aria-label="마일스톤 ${i + 1} 이름">${i < 4 ? '<svg><use href="#i-arrow"/></svg>' : ''}</div>
        <div class="ms-body">
          <div class="ms-date">날짜: ${dateTrio(`m${i}.date`)}</div>
          <ul class="bullets">${lineItems(`m${i}.item`, 4, `마일스톤 ${i + 1} 항목`)}</ul>
        </div>
      </div>`).join('');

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
    // 저장된 값이 없으면 기본 이름(data-default)을 보여 준다
    $$('[data-key]', root).forEach(el => { el.value = data[el.dataset.key] ?? el.dataset.default ?? ''; });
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
    updateTitle();
  }

  function renderAll() {
    data = store.projects[store.current].data;
    buildTasks();
    fill();
    for (let i = 0; i < taskCount(); i++) refreshTask(i);
    refreshPriority();
    updateDonut();
    refreshSelect();
  }

  /* ---------- 입력 처리 ---------- */
  document.addEventListener('input', e => {
    const el = e.target;
    const key = el.dataset ? el.dataset.key : null;

    if (el.closest && el.closest('.date')) {
      const digits = el.value.replace(/\D/g, '');
      if (digits !== el.value) el.value = digits;
      if (digits.length === el.maxLength) {
        const inputs = $$('input', el.closest('.date'));
        const next = inputs[inputs.indexOf(el) + 1];
        if (next) next.focus();
      }
    }
    if (!key) return;

    // 기본 이름과 같으면 따로 저장하지 않는다
    setValue(key, el.value === el.dataset.default ? '' : el.value);
    if (key === 'name') refreshSelect();
    save();
  });

  // 이름 칸(마일스톤)을 비워 두고 벗어나면 기본 이름으로 되돌림
  document.addEventListener('focusout', e => {
    const el = e.target;
    if (el.dataset && el.dataset.default && el.value.trim() === '') el.value = el.dataset.default;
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
    else {
      const id = newId();
      store.projects[id] = { created: Date.now(), data: {} };
      store.current = id;
    }
    renderAll();
    flush();
  });

  window.addEventListener('beforeunload', () => { if (saveTimer) flush(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && saveTimer) flush(); });

  /* ========== 날짜 도우미 ========== */
  const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const pad = n => String(n).padStart(2, '0');
  const dateKey = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  // 년·월·일 값을 확인해 { y, m, d, key }로 돌려준다. 없는 날짜면 null
  function parseDate(y, m, d) {
    [y, m, d] = [y, m, d].map(v => (/^\d+$/.test(String(v ?? '').trim()) ? Number(v) : NaN));
    if (![y, m, d].every(Number.isInteger)) return null;
    if (y < 100) y += 2000; // '27'처럼 두 자리로 적은 연도
    if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > new Date(y, m, 0).getDate()) return null;
    return { y, m, d, key: dateKey(y, m, d) };
  }
  const keyParts = key => { const [y, m, d] = key.split('-').map(Number); return { y, m, d }; };
  const isDateKey = key => /^\d{4}-\d{2}-\d{2}$/.test(key || '') && !!parseDate(...key.split('-'));
  const weekdayOf = key => { const { y, m, d } = keyParts(key); return WEEKDAYS[new Date(y, m - 1, d).getDay()]; };
  const formatLong = key => { const { y, m, d } = keyParts(key); return `${y}년 ${m}월 ${d}일 (${weekdayOf(key)})`; };
  const formatShort = key => { const { y, m, d } = keyParts(key); return `${y}.${m}.${d}`; };
  const todayKey = () => { const t = new Date(); return dateKey(t.getFullYear(), t.getMonth() + 1, t.getDate()); };

  /* ========== 공휴일 ==========
     양력 공휴일은 날짜가 정해져 있고, 음력 명절은 해마다 달라 아래 표에서 찾는다(표에 없는 해는 양력 공휴일만 표시).
     대체공휴일은 「관공서의 공휴일에 관한 규정」대로 계산한다. 임시공휴일은 그때그때 정해지므로 넣지 않는다. */
  // [설날, 부처님오신날, 추석]의 양력 날짜(월일). 한국 음력 기준
  const LUNAR_HOLIDAYS = {
    2020: ['0125', '0430', '1001'], 2021: ['0212', '0519', '0921'], 2022: ['0201', '0508', '0910'],
    2023: ['0122', '0527', '0929'], 2024: ['0210', '0515', '0917'], 2025: ['0129', '0505', '1006'],
    2026: ['0217', '0524', '0925'], 2027: ['0207', '0513', '0915'], 2028: ['0127', '0502', '1003'],
    2029: ['0213', '0520', '0922'], 2030: ['0203', '0509', '0912'], 2031: ['0123', '0528', '1001'],
    2032: ['0211', '0516', '0919'], 2033: ['0131', '0506', '0908'], 2034: ['0219', '0525', '0927'],
    2035: ['0208', '0515', '0916'], 2036: ['0128', '0503', '1004'], 2037: ['0215', '0522', '0924'],
    2038: ['0204', '0511', '0913'], 2039: ['0124', '0430', '1002'], 2040: ['0212', '0518', '0921'],
  };
  // 임기가 끝나 치르는 선거일(공휴일). 날짜가 확정된 것만 적는다
  const ELECTION_DAYS = { '2026-06-03': '지방선거', '2028-04-12': '국회의원\u200b선거' };
  const holidayCache = {};

  // 그 해의 공휴일을 { '2027-02-07': ['설날'], … } 꼴로 돌려준다
  function holidaysOf(y) {
    if (holidayCache[y]) return holidayCache[y];
    const map = {};
    const eligible = {}; // 대체공휴일을 만들 수 있는 공휴일: 날짜 → ['weekend'(토·일과 겹치면) | 'sunday'(일요일과 겹치면)]
    const add = (date, name, sub) => {
      const key = dateKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
      (map[key] = map[key] || []).push(name);
      if (sub) (eligible[key] = eligible[key] || []).push(sub);
    };
    const solar = (m, d, name, sub) => add(new Date(y, m - 1, d), name, sub);

    solar(1, 1, '신정');
    solar(3, 1, '삼일절', y >= 2021 && 'weekend');
    if (y >= 2026) solar(5, 1, '노동절', 'weekend');
    solar(5, 5, '어린이날', y >= 2014 && 'weekend');
    solar(6, 6, '현충일');
    if (y >= 2026) solar(7, 17, '제헌절', 'weekend');
    solar(8, 15, '광복절', y >= 2021 && 'weekend');
    solar(10, 3, '개천절', y >= 2021 && 'weekend');
    solar(10, 9, '한글날', y >= 2021 && 'weekend');
    solar(12, 25, '성탄절', y >= 2023 && 'weekend');

    const lunar = LUNAR_HOLIDAYS[y];
    if (lunar) {
      const at = (md, offset) => new Date(y, Number(md.slice(0, 2)) - 1, Number(md.slice(2)) + offset);
      [-1, 0, 1].forEach(o => add(at(lunar[0], o), o ? '설날연휴' : '설날', 'sunday'));
      add(at(lunar[1], 0), '부처님\u200b오신날', y >= 2023 && 'weekend');
      [-1, 0, 1].forEach(o => add(at(lunar[2], o), o ? '추석연휴' : '추석', 'sunday'));
    }
    for (const [key, name] of Object.entries(ELECTION_DAYS)) {
      if (key.startsWith(`${y}-`)) (map[key] = map[key] || []).push(name);
    }

    // 대체공휴일: 겹친 공휴일 다음의 첫 번째 평일(다른 공휴일·토요일·일요일은 건너뛴다)
    for (const key of Object.keys(eligible).sort()) {
      const { m, d } = keyParts(key);
      const dow = new Date(y, m - 1, d).getDay();
      const kinds = eligible[key];
      const count = dow === 0 ? kinds.length
        : dow === 6 ? kinds.filter(k => k === 'weekend').length
          : kinds.length > 1 ? 1 : 0; // 평일에 두 공휴일이 겹친 경우
      for (let i = 0; i < count; i++) {
        const next = new Date(y, m - 1, d + 1);
        const keyOf = t => dateKey(t.getFullYear(), t.getMonth() + 1, t.getDate());
        while (next.getDay() === 0 || next.getDay() === 6 || map[keyOf(next)]) next.setDate(next.getDate() + 1);
        if (next.getFullYear() === y) map[keyOf(next)] = ['대체휴일'];
      }
    }
    return (holidayCache[y] = map);
  }

  /* ========== 메인 화면: 연간 달력 ========== */
  const initialYear = () => (Number.isInteger(store.year) ? store.year : Math.max(new Date().getFullYear(), 2027));
  let viewYear = initialYear();
  // 휴대폰에서는 한 달씩 본다. 처음에는 오늘이 있는 달(다른 해를 보고 있으면 1월)을 보여 준다
  const defaultMonth = () => { const t = new Date(); return t.getFullYear() === viewYear ? t.getMonth() + 1 : 1; };
  let viewMonth = defaultMonth();
  let flashKey = null;  // 방금 저장한 날짜의 칸을 잠깐 강조
  let flashKind = null; // 'study' 또는 'event'

  // 시작일·마감일이 적힌 프로젝트를 달력에 칠할 기간으로 바꾼다
  function projectRanges() {
    const list = [];
    const entries = Object.entries(store.projects).sort((a, b) => (a[1].created || 0) - (b[1].created || 0));
    for (const [id, p] of entries) {
      const s = parseDate(p.data['start.y'], p.data['start.m'], p.data['start.d']);
      const e = parseDate(p.data['deadline.y'], p.data['deadline.m'], p.data['deadline.d']);
      if (!s && !e) continue;
      let from = (s || e).key;
      let to = (e || s).key;
      if (from > to) [from, to] = [to, from];
      list.push({ id, from, to, name: (p.data.name || '').trim() || UNTITLED });
    }
    return list;
  }

  // 몽글몽글한 글자: 한 글자씩 다른 색으로, 테두리를 둥근 점선으로 덧그려 올록볼록한 모양을 낸다.
  // 숫자는 좁은 칸(64), 한글은 넓은 칸(96)에 한 글자씩 그린다. start는 첫 글자 색의 순번
  const FLUFFY_COLORS = ['#ee6a16', '#fabe71', '#c2c1ec', '#fbb5d1'];
  function fluffy(text, start = 0) {
    return [...String(text)].map((ch, i) => {
      const c = FLUFFY_COLORS[(i + start) % FLUFFY_COLORS.length];
      const w = /[0-9]/.test(ch) ? 64 : 96;
      return `<svg class="yd${w === 96 ? ' yd--w' : ''}" viewBox="0 0 ${w} 100" aria-hidden="true"><text x="${w / 2}" y="81" text-anchor="middle" fill="${c}" stroke="${c}">${esc(ch)}</text></svg>`;
    }).join('');
  }
  const yearDigits = y => fluffy(y);
  // 화면 제목(프로젝트 플래너 · 공부일기 · 이벤트)도 같은 글자 모양으로 바꾼다
  $$('.fluffy').forEach(el => {
    const text = el.textContent.trim();
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', text);
    el.innerHTML = fluffy(text, Number(el.dataset.start) || 0);
  });

  function renderYear() {
    const y = viewYear;
    const ranges = projectRanges();
    const today = todayKey();
    const events = eventsByDate();
    const holidays = holidaysOf(y);

    const big = $('#yearBig');
    big.setAttribute('aria-label', `${y}년`);
    big.innerHTML = yearDigits(y);
    let html = '';
    for (let m = 1; m <= 12; m++) {
      const days = new Date(y, m, 0).getDate();
      const monthEnd = dateKey(y, m, days);
      const firstDow = new Date(y, m - 1, 1).getDay();
      // 넓은 화면에서는 .ymonth가 없는 것처럼 동작해 한 달이 한 줄이 되고, 좁은 화면에서는 달마다 7칸짜리 달력이 된다
      html += `<div class="ymonth" data-m="${m}">`;
      html += `<div class="ym m-${m}">${m}월</div>`; // 색은 달마다 다르다 (style.css의 .m-1 ~ .m-12)
      html += '<div class="yc pad"></div>'.repeat(firstDow); // 좁은 화면 달력에서 1일 앞의 빈칸

      for (let d = 1; d <= 31; d++) {
        if (d > days) { html += '<div class="yc void"></div>'; continue; }
        const key = dateKey(y, m, d);
        const dow = new Date(y, m - 1, d).getDay();
        const here = ranges.filter(r => r.from <= key && key <= r.to);
        const cls = ['yc', `m-${m}`];
        if (key === today) cls.push('today');
        if (key === flashKey) cls.push(`flash-${flashKind}`);

        let inner = '';
        if (here.length) {
          cls.push('has-p');
          let lead = false;
          let weekLead = false;
          inner += '<div class="fills">' + here.map(r => {
            const base = `class="fill" data-pid="${esc(r.id)}"`; // 칸 색은 프로젝트가 아니라 그 달의 색
            // 이 달 줄에서 색이 시작되는 칸에 프로젝트 이름을 적는다.
            // 좁은 화면 달력은 주마다 줄이 바뀌므로 일요일 칸에도 한 번 더 적는다 (.wk-only)
            const first = d === 1 || r.from === key;
            if (!first && dow !== 0) return `<div ${base}></div>`;
            if (first) lead = true; else weekLead = true;
            const span = (r.to < monthEnd ? keyParts(r.to).d : days) - d + 1;
            const wspan = Math.min(span, 7 - dow); // 그 주의 토요일까지만
            return `<div ${base} style="--span:${span};--wspan:${wspan}"><span class="pname${first ? '' : ' wk-only'}">${esc(r.name)}</span></div>`;
          }).join('') + '</div>';
          if (lead) cls.push('lead');
          if (weekLead) cls.push('wlead');
        }
        inner += `<span class="d">${d} <i>${WEEKDAYS[dow]}</i></span>`;
        const hol = holidays[key];
        if (hol) { // 공휴일: 날짜 아래에 이름을 작은 빨간 글씨로 적는다
          cls.push('hol');
          inner += `<span class="hname">${esc(hol.join('·\u200b'))}</span>`;
        }
        const evs = events[key];
        if (evs) {
          cls.push('has-ev');
          const label = evs.length === 1 ? evs[0].title : `이벤트 ${evs.length}`;
          inner += `<button type="button" class="event-chip" data-events="${key}" title="${esc(evs.map(ev => ev.title).join(', '))}"><span data-text="${esc(label)}">${esc(label)}</span></button>`;
        }
        if (store.study[key]) {
          cls.push('has-study');
          inner += `<button type="button" class="study-chip" data-study="${key}" title="${formatLong(key)} 공부일기 보기">공부<br>일기</button>`;
        }
        const tips = [...(hol || []).map(n => n.replace(/\u200b/g, '')), ...here.map(r => r.name)];
        const title = tips.length ? ` title="${esc(tips.join(', '))}"` : '';
        html += `<div class="${cls.join(' ')}" data-date="${key}"${title}>${inner}</div>`;
      }
      html += '<div class="yc pad"></div>'.repeat((7 - (firstDow + days) % 7) % 7); // 마지막 주의 남는 칸
      html += '</div>';
    }
    $('#yearGrid').innerHTML = html;
    flashKey = null;
    showMonth();
  }

  // 휴대폰 달력에 보여 줄 달을 표시한다(넓은 화면에서는 열두 달이 모두 보이므로 모양이 달라지지 않는다)
  function showMonth() {
    $$('#yearGrid .ymonth').forEach(el => el.classList.toggle('cur', Number(el.dataset.m) === viewMonth));
    const big = $('#monthBig');
    big.setAttribute('aria-label', `${viewMonth}월`);
    big.innerHTML = fluffy(`${viewMonth}월`, viewMonth);
    fitEventChips(); // 가려져 있던 달의 이벤트 제목은 이제야 칸 폭을 잴 수 있다
  }

  // 12월 다음은 이듬해 1월, 1월 앞은 지난해 12월
  function changeMonth(step) {
    const m = viewMonth + step;
    if (m >= 1 && m <= 12) { viewMonth = m; showMonth(); return; }
    viewMonth = m < 1 ? 12 : 1;
    changeYear(m < 1 ? -1 : 1);
  }

  /* ---------- 이벤트 제목을 칸 폭에 맞춰 읽기 좋게 줄 나누기 ----------
     띄어쓰기 자리에서 먼저 나누고, 한 낱말이 칸보다 길 때만 그 낱말을 비슷한 길이로 나눈다.
     (예: 좁은 칸의 '엄마약속' → '엄마 / 약속', '엄마약 / 속'이 되지 않게) */
  const measureCtx = document.createElement('canvas').getContext('2d');

  function splitWord(word, avail, width) {
    const chars = [...word];
    for (let n = Math.max(2, Math.ceil(width(word) / avail)); n < chars.length; n++) {
      const base = Math.floor(chars.length / n);
      const extra = chars.length % n;
      const parts = [];
      for (let i = 0, at = 0; i < n; i++) {
        const len = base + (i < extra ? 1 : 0);
        parts.push(chars.slice(at, at + len).join(''));
        at += len;
      }
      if (parts.every(p => width(p) <= avail)) return parts;
    }
    return chars; // 한 글자씩
  }

  function wrapLines(text, avail, width) {
    const lines = [];
    let cur = '';
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const joined = cur ? `${cur} ${word}` : word;
      if (width(joined) <= avail) { cur = joined; continue; }
      if (cur) lines.push(cur);
      if (width(word) <= avail) { cur = word; continue; }
      const parts = splitWord(word, avail, width);
      cur = parts.pop();
      lines.push(...parts);
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function fitEventChips() {
    if (!measureCtx) return; // 잴 수 없으면 style.css의 기본 줄바꿈을 그대로 쓴다
    $$('.event-chip span').forEach(el => {
      const avail = el.getBoundingClientRect().width - 0.5;
      if (avail <= 0) return; // 달력이 화면에 보이지 않는 동안
      el.style.fontSize = '';
      const cs = getComputedStyle(el);
      measureCtx.font = cs.font || `${cs.fontSize} ${cs.fontFamily}`;
      // 가장 긴 낱말이 칸보다 아주 조금 넘칠 때는 낱말을 쪼개지 않고 글자를 살짝(6%까지) 줄여 한 줄에 넣는다
      const longest = Math.max(0, ...el.dataset.text.split(/\s+/).map(w => measureCtx.measureText(w).width));
      const scale = longest > avail && longest * 0.94 <= avail ? avail / longest : 1;
      if (scale < 1) el.style.fontSize = `${(parseFloat(cs.fontSize) * scale).toFixed(2)}px`;
      const width = s => measureCtx.measureText(s).width * scale;
      el.innerHTML = wrapLines(el.dataset.text, avail, width).map(esc).join('<br>');
    });
  }

  // 칸 폭이나 글꼴이 바뀌면 다시 나눈다. 인쇄할 때는 종이 폭이 달라 기본 줄바꿈에 맡긴다
  let fitQueued = false;
  window.addEventListener('resize', () => {
    if (fitQueued) return;
    fitQueued = true;
    requestAnimationFrame(() => { fitQueued = false; fitEventChips(); });
  });
  if (document.fonts) {
    document.fonts.ready.then(fitEventChips);
    document.fonts.addEventListener('loadingdone', fitEventChips);
  }
  window.addEventListener('beforeprint', () => $$('.event-chip span').forEach(el => { el.textContent = el.dataset.text; }));
  window.addEventListener('afterprint', fitEventChips);

  // 좁은 화면에서는 달이 세로로 길게 쌓이므로, 그 날짜가 있는 달이 바로 보이게 내려 준다
  const narrowCalendar = window.matchMedia('(max-width: 1179px)');
  const oneMonthCalendar = window.matchMedia('(max-width: 640px)'); // 휴대폰: 한 달만 보이므로 내려 줄 필요가 없다
  function scrollToMonth(key) {
    if (!key || !narrowCalendar.matches || oneMonthCalendar.matches || keyParts(key).y !== viewYear) return;
    const el = $(`.ymonth[data-m="${keyParts(key).m}"]`);
    if (el) window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - 62));
  }

  function changeYear(step) {
    viewYear += step;
    store.year = viewYear;
    renderYear();
    save();
  }
  $('#yearPrev').addEventListener('click', () => changeYear(-1));
  $('#yearNext').addEventListener('click', () => changeYear(1));
  $('#monthPrev').addEventListener('click', () => changeMonth(-1));
  $('#monthNext').addEventListener('click', () => changeMonth(1));

  // 달력 칸: '공부일기'나 이벤트 제목을 누르면 내용 보기, 색이 채워진 칸을 누르면 그 프로젝트 열기
  $('#yearGrid').addEventListener('click', e => {
    const chip = e.target.closest('.study-chip');
    if (chip) { location.hash = `#view/${chip.dataset.study}`; return; }
    const evChip = e.target.closest('.event-chip');
    if (evChip) { location.hash = `#events/${evChip.dataset.events}`; return; }
    const fillEl = e.target.closest('.fill') || $('.fill', e.target.closest('.yc') || document.createElement('div'));
    if (fillEl) location.hash = `#project/${fillEl.dataset.pid}`;
  });

  /* ========== 공부일기 보기 창 ========== */
  const viewer = $('#viewer');
  const eventViewer = $('#eventViewer');
  let viewerKey = null;
  let eventViewerDate = null;

  function openViewer(key) {
    const entry = store.study[key];
    viewerKey = key;
    $('#viewerTitle').textContent = formatLong(key);
    $('#viewerContent').textContent = entry.content || '(적은 내용이 없습니다)';
    $('#viewerNight').textContent = entry.night || '(적은 내용이 없습니다)';
    viewer.hidden = false;
    $('#viewerClose').focus();
  }
  function closeViewer() {
    viewer.hidden = true;
    viewerKey = null;
    eventViewer.hidden = true;
    eventViewerDate = null;
  }

  $('#viewerClose').addEventListener('click', () => { location.hash = '#main'; });
  $('#viewerEdit').addEventListener('click', () => { location.hash = `#study/${viewerKey}`; });
  $('#viewerDelete').addEventListener('click', () => {
    if (!viewerKey || !confirm(`${formatLong(viewerKey)} 공부일기를 삭제할까요?\n삭제하면 되돌릴 수 없습니다.`)) return;
    if (editingKey === viewerKey) startNewStudy();
    delete store.study[viewerKey];
    flush();
    location.hash = '#main';
  });

  // 빈 곳(카드 바깥)을 누르면 메인 달력으로. 글자를 드래그하다 바깥에서 손을 뗀 경우는 제외한다
  function backOnBlankClick(area) {
    let downOnBlank = false;
    area.addEventListener('mousedown', e => { downOnBlank = e.target === area; });
    area.addEventListener('click', e => {
      if (e.target === area && downOnBlank) location.hash = '#main';
      downOnBlank = false;
    });
  }
  backOnBlankClick(viewer);
  backOnBlankClick(eventViewer);
  $$('.view-study').forEach(backOnBlankClick); // 공부일기·이벤트 쓰기 화면

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && (!viewer.hidden || !eventViewer.hidden)) location.hash = '#main';
  });

  /* ========== 공부일기 쓰기 화면 ========== */
  const sf = { y: $('#studyY'), m: $('#studyM'), d: $('#studyD'), content: $('#studyContent'), night: $('#studyNight') };
  const studyMsgEl = $('#studyMsg');
  let editingKey = null; // 수정 중인 일기의 날짜. 새로 쓰는 중이면 null

  // 미라클나이트 칸에 미리 적어 두는 틀(Keep·Problem·Try 회고). 줄 사이를 한 줄씩 띄운다
  const NIGHT_TEMPLATE = 'Keep : \n\nProblem: \n\nTry: ';
  // 미라클나이트에 적은 글. 틀만 있고 아무것도 적지 않았으면 빈 글로 본다
  const nightText = () => {
    const v = sf.night.value.trim();
    return v.replace(/\s+/g, '') === NIGHT_TEMPLATE.replace(/\s+/g, '') ? '' : v;
  };

  const studyFormKey = () => { const p = parseDate(sf.y.value, sf.m.value, sf.d.value); return p ? p.key : null; };

  function studyMsg(text, isError = false) {
    studyMsgEl.textContent = text || '';
    studyMsgEl.classList.toggle('error', isError);
  }

  function setStudyForm(key, entry) {
    const p = key ? keyParts(key) : { y: '', m: '', d: '' };
    sf.y.value = p.y;
    sf.m.value = p.m;
    sf.d.value = p.d;
    sf.content.value = entry ? entry.content || '' : '';
    sf.night.value = (entry && entry.night) || NIGHT_TEMPLATE;
  }

  function refreshStudyUI() {
    const key = studyFormKey();
    const editing = !!editingKey;
    $('#studyMode').textContent = editing ? `${formatLong(editingKey)} 공부일기를 수정하는 중` : '';
    $('#studyDow').textContent = key ? `(${weekdayOf(key)}요일)` : '';
    $('#studySave').disabled = editing;
    $('#studyEdit').disabled = !editing;
    $('#studyDelete').disabled = !editing;

    const keys = Object.keys(store.study).filter(k => isDateKey(k) && store.study[k]).sort().reverse();
    $('#studyList').innerHTML = keys.length
      ? keys.map(k => {
        const entry = store.study[k];
        const snippet = String(entry.content || entry.night || '').replace(/\s+/g, ' ').slice(0, 40);
        return `<li><button type="button" data-load="${k}"${k === editingKey ? ' aria-current="true"' : ''}>` +
          `<b>${formatShort(k)} (${weekdayOf(k)})</b><span>${esc(snippet)}</span></button></li>`;
      }).join('')
      : '<li class="empty">아직 저장된 공부일기가 없습니다.</li>';
  }

  function startNewStudy(key) {
    editingKey = null;
    setStudyForm(key || todayKey(), null);
    studyMsg('');
    refreshStudyUI();
  }

  function loadStudy(key) {
    editingKey = key;
    setStudyForm(key, store.study[key]);
    studyMsg('');
    refreshStudyUI();
  }

  // 화면에 적은 값을 확인한다. 문제가 있으면 안내를 띄우고 null
  function readStudyForm() {
    const key = studyFormKey();
    if (!key) {
      studyMsg('날짜(년 / 월 / 일)를 올바르게 적어 주세요.', true);
      sf.y.focus();
      return null;
    }
    const content = sf.content.value.trim();
    const night = nightText();
    if (!content && !night) {
      studyMsg('공부내용이나 미라클나이트 중 하나는 적어 주세요.', true);
      sf.content.focus();
      return null;
    }
    return { key, content, night };
  }

  // 저장·수정·삭제 뒤: 그 날짜가 있는 해의 메인 달력으로 돌아간다
  function finishStudy(key) {
    if (key) {
      viewYear = keyParts(key).y;
      store.year = viewYear;
      flashKey = key;
      flashKind = 'study';
    }
    flush();
    startNewStudy();
    location.hash = '#main';
  }

  const overwriteOk = key => !store.study[key] ||
    confirm(`${formatLong(key)}에는 이미 공부일기가 있습니다.\n지금 적은 내용으로 바꿀까요?`);

  $('#studySave').addEventListener('click', () => {
    const r = readStudyForm();
    if (!r || !overwriteOk(r.key)) return;
    store.study[r.key] = { content: r.content, night: r.night, created: Date.now(), updated: Date.now() };
    finishStudy(r.key);
  });

  $('#studyEdit').addEventListener('click', () => {
    if (!editingKey || !store.study[editingKey]) return;
    const r = readStudyForm();
    if (!r) return;
    if (r.key !== editingKey && !overwriteOk(r.key)) return; // 날짜를 바꿔 다른 날의 일기와 겹치는 경우
    const created = store.study[editingKey].created || Date.now();
    delete store.study[editingKey];
    store.study[r.key] = { content: r.content, night: r.night, created, updated: Date.now() };
    finishStudy(r.key);
  });

  $('#studyDelete').addEventListener('click', () => {
    if (!editingKey || !store.study[editingKey]) return;
    if (!confirm(`${formatLong(editingKey)} 공부일기를 삭제할까요?\n삭제하면 되돌릴 수 없습니다.`)) return;
    delete store.study[editingKey];
    finishStudy(null);
  });

  $('#studyNew').addEventListener('click', () => { startNewStudy(); sf.content.focus(); });

  $('#studyList').addEventListener('click', e => {
    const btn = e.target.closest('[data-load]');
    if (btn && store.study[btn.dataset.load]) { loadStudy(btn.dataset.load); window.scrollTo({ top: 0 }); }
  });

  // 새로 쓰는 중에 이미 일기가 있는 날짜를 적으면: 아직 아무것도 안 적었을 때만 그 일기를 불러온다
  $('#studyDate').addEventListener('input', e => {
    e.target.value = e.target.value.replace(/\D/g, '');
    const key = studyFormKey();
    studyMsg('');
    if (!editingKey && key && store.study[key]) {
      if (!sf.content.value.trim() && !nightText()) {
        loadStudy(key);
        studyMsg('이 날짜에 저장된 공부일기를 불러왔습니다.');
        return;
      }
      studyMsg('이 날짜에는 이미 공부일기가 있습니다. 저장하면 바꿀지 물어봅니다.');
    }
    refreshStudyUI();
  });

  /* ========== 이벤트 ========== */
  const ef = { y: $('#eventY'), m: $('#eventM'), d: $('#eventD'), title: $('#eventTitle'), content: $('#eventContent') };
  const eventMsgEl = $('#eventMsg');
  let editingEvent = null; // 수정 중인 이벤트의 id. 새로 쓰는 중이면 null

  // 날짜별 이벤트 목록 (하루에 여러 개 등록할 수 있다)
  function eventsByDate() {
    const map = {};
    for (const [id, ev] of Object.entries(store.events)) {
      if (!ev || !isDateKey(ev.date)) continue;
      (map[ev.date] = map[ev.date] || []).push({ id, title: String(ev.title || ''), content: String(ev.content || ''), created: ev.created || 0 });
    }
    for (const list of Object.values(map)) list.sort((a, b) => a.created - b.created);
    return map;
  }

  const eventFormKey = () => { const p = parseDate(ef.y.value, ef.m.value, ef.d.value); return p ? p.key : null; };

  function eventMsg(text, isError = false) {
    eventMsgEl.textContent = text || '';
    eventMsgEl.classList.toggle('error', isError);
  }

  function setEventForm(key, ev) {
    const p = key ? keyParts(key) : { y: '', m: '', d: '' };
    ef.y.value = p.y;
    ef.m.value = p.m;
    ef.d.value = p.d;
    ef.title.value = ev ? ev.title || '' : '';
    ef.content.value = ev ? ev.content || '' : '';
  }

  function refreshEventUI() {
    const key = eventFormKey();
    const editing = !!editingEvent;
    $('#eventMode').textContent = editing ? '등록된 이벤트를 수정하는 중' : '';
    $('#eventDow').textContent = key ? `(${weekdayOf(key)}요일)` : '';
    $('#eventSave').disabled = editing;
    $('#eventEdit').disabled = !editing;
    $('#eventDelete').disabled = !editing;

    const all = Object.entries(eventsByDate())
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .flatMap(([date, list]) => list.map(ev => ({ date, ...ev })));
    $('#eventList').innerHTML = all.length
      ? all.map(ev => `<li><button type="button" data-load="${esc(ev.id)}"${ev.id === editingEvent ? ' aria-current="true"' : ''}>` +
        `<b>${formatShort(ev.date)} (${weekdayOf(ev.date)})</b><span>${esc(ev.title)}</span></button></li>`).join('')
      : '<li class="empty">아직 등록된 이벤트가 없습니다.</li>';
  }

  function startNewEvent(key) {
    editingEvent = null;
    setEventForm(key || todayKey(), null);
    eventMsg('');
    refreshEventUI();
  }

  function loadEvent(id) {
    editingEvent = id;
    setEventForm(store.events[id].date, store.events[id]);
    eventMsg('');
    refreshEventUI();
  }

  // 화면에 적은 값을 확인한다. 문제가 있으면 안내를 띄우고 null
  function readEventForm() {
    const key = eventFormKey();
    if (!key) {
      eventMsg('날짜(년 / 월 / 일)를 올바르게 적어 주세요.', true);
      ef.y.focus();
      return null;
    }
    const title = ef.title.value.trim();
    if (!title) {
      eventMsg('이벤트 제목을 적어 주세요.', true);
      ef.title.focus();
      return null;
    }
    return { date: key, title, content: ef.content.value.trim() };
  }

  // 저장·수정·삭제 뒤: 그 날짜가 있는 해의 메인 달력으로 돌아간다
  function finishEvent(key) {
    if (key) {
      viewYear = keyParts(key).y;
      store.year = viewYear;
      flashKey = key;
      flashKind = 'event';
    }
    flush();
    startNewEvent();
    location.hash = '#main';
  }

  $('#eventSave').addEventListener('click', () => {
    const r = readEventForm();
    if (!r) return;
    store.events[newId()] = { ...r, created: Date.now(), updated: Date.now() };
    finishEvent(r.date);
  });

  $('#eventEdit').addEventListener('click', () => {
    if (!editingEvent || !store.events[editingEvent]) return;
    const r = readEventForm();
    if (!r) return;
    store.events[editingEvent] = { ...r, created: store.events[editingEvent].created || Date.now(), updated: Date.now() };
    finishEvent(r.date);
  });

  const confirmEventDelete = ev => confirm(`"${ev.title}" 이벤트를 삭제할까요?\n삭제하면 되돌릴 수 없습니다.`);

  $('#eventDelete').addEventListener('click', () => {
    if (!editingEvent || !store.events[editingEvent] || !confirmEventDelete(store.events[editingEvent])) return;
    delete store.events[editingEvent];
    finishEvent(null);
  });

  $('#eventNew').addEventListener('click', () => { startNewEvent(); ef.title.focus(); });

  $('#eventList').addEventListener('click', e => {
    const btn = e.target.closest('[data-load]');
    if (btn && store.events[btn.dataset.load]) { loadEvent(btn.dataset.load); window.scrollTo({ top: 0 }); }
  });

  $('#eventDate').addEventListener('input', e => {
    e.target.value = e.target.value.replace(/\D/g, '');
    eventMsg('');
    refreshEventUI();
  });

  /* ---------- 이벤트 보기 창 (그 날짜의 이벤트를 모두 보여 준다) ---------- */
  function openEventViewer(key) {
    const list = eventsByDate()[key] || [];
    eventViewerDate = key;
    $('#eventViewerTitle').textContent = formatLong(key);
    $('#eventViewerList').innerHTML = list.map(ev => `
      <section class="ev-item">
        <h3><svg class="ic"><use href="#i-flag"/></svg>${esc(ev.title)}</h3>
        <p class="viewer-text">${esc(ev.content || '(적은 내용이 없습니다)')}</p>
        <div class="ev-actions">
          <button type="button" class="btn btn--sm btn--edit" data-ev-edit="${esc(ev.id)}">수정</button>
          <button type="button" class="btn btn--sm btn--del" data-ev-del="${esc(ev.id)}">삭제</button>
        </div>
      </section>`).join('');
    eventViewer.hidden = false;
    $('#eventViewerClose').focus();
  }

  $('#eventViewerClose').addEventListener('click', () => { location.hash = '#main'; });

  $('#eventViewerList').addEventListener('click', e => {
    const edit = e.target.closest('[data-ev-edit]');
    if (edit) { location.hash = `#event/${edit.dataset.evEdit}`; return; }
    const del = e.target.closest('[data-ev-del]');
    if (!del || !store.events[del.dataset.evDel] || !confirmEventDelete(store.events[del.dataset.evDel])) return;
    const date = eventViewerDate;
    if (editingEvent === del.dataset.evDel) startNewEvent();
    delete store.events[del.dataset.evDel];
    flush();
    if ((eventsByDate()[date] || []).length) { renderYear(); openEventViewer(date); } // 같은 날 다른 이벤트가 남아 있으면 창을 유지
    else location.hash = '#main';
  });

  /* ========== 화면 전환 (주소 뒤의 #main, #project, #study, #event) ========== */
  function updateTitle() {
    const view = document.body.dataset.view;
    document.title = view === 'project' ? `${(data.name || '').trim() || '프로젝트'} · 프로젝트 플래너`
      : view === 'study' ? '공부일기 · 나의 다이어리'
        : view === 'event' ? '이벤트 · 나의 다이어리' : `${viewYear} 연간 달력 · 나의 다이어리`;
  }

  function route() {
    const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
    const view = ['project', 'study', 'event'].includes(name) ? name : 'main';

    if (saveTimer) flush(); // 프로젝트에서 방금 고친 날짜가 달력에 바로 반영되도록
    const hadViewer = !viewer.hidden || !eventViewer.hidden;
    const flashed = flashKey; // renderYear가 지우기 전에 기억해 둔다
    if (flashed) viewMonth = keyParts(flashed).m; // 방금 저장한 날짜가 있는 달을 보여 준다
    closeViewer();
    document.body.dataset.view = view;
    $$('[data-view-panel]').forEach(el => { el.hidden = el.dataset.viewPanel !== view; });
    $$('[data-nav]').forEach(el => {
      if (el.dataset.nav === view) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });

    if (view === 'main') {
      renderYear();
      if (name === 'view') { // 공부일기 보기 창
        if (store.study[arg]) openViewer(arg);
        else location.replace('#main');
      } else if (name === 'events') { // 이벤트 보기 창
        if (isDateKey(arg) && eventsByDate()[arg]) openEventViewer(arg);
        else location.replace('#main');
      }
    } else if (view === 'project') {
      if (arg) { // 달력에서 고른 프로젝트를 열고 주소는 #project로 정리
        if (store.projects[arg] && arg !== store.current) { store.current = arg; renderAll(); flush(); }
        location.replace('#project');
        return;
      }
    } else if (view === 'study') {
      if (arg) { // 보기 창의 '수정'에서 넘어온 날짜
        if (store.study[arg]) loadStudy(arg);
        else if (isDateKey(arg)) startNewStudy(arg);
        location.replace('#study');
        return;
      }
      if (editingKey && !store.study[editingKey]) startNewStudy();
      else refreshStudyUI();
    } else {
      if (arg) { // 보기 창의 '수정'에서 넘어온 이벤트
        if (store.events[arg]) loadEvent(arg);
        location.replace('#event');
        return;
      }
      if (editingEvent && !store.events[editingEvent]) startNewEvent();
      else refreshEventUI();
    }

    updateTitle();
    if (name === 'view' || name === 'events') return; // 보기 창은 달력 위에 뜨므로 달력 위치를 그대로 둔다
    if (view === 'main' && narrowCalendar.matches) {
      // 좁은 화면: 보기 창을 닫았을 때는 보던 자리에 머물고, 그 밖에는 방금 저장한 날짜나 오늘이 있는 달로 간다
      if (hadViewer && !flashed) return;
      window.scrollTo(0, 0);
      scrollToMonth(flashed || todayKey());
    } else {
      window.scrollTo(0, 0);
    }
  }
  window.addEventListener('hashchange', route);

  /* ========== 클라우드 동기화 (Supabase) ==========
     config.js에 주소와 키가 있으면 켜진다. 다이어리 전체를 계정마다 한 줄(diaries.data)로 저장한다.
     · 이 기기에서 고치면 잠시 뒤 클라우드에 올린다.
     · 화면을 다시 열거나 인터넷이 다시 연결되면 클라우드의 새 내용을 받아 온다.
     · 양쪽이 모두 바뀌었으면 항목별로 합친다(같은 항목은 이 기기 것을 남긴다). */
  const CLOUD_META = 'pjt-diary:cloud'; // { uid, syncedAt: 마지막으로 맞춘 클라우드 판, dirty: 아직 못 올린 변경이 있음 }
  const CLOUD_LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  const cloudCfg = window.PJT_CLOUD || {};
  const cloudOn = !!(cloudCfg.url && cloudCfg.key);
  const pill = $('#cloudPill');
  const cloudDialog = $('#cloudDialog');
  let sb = null;          // Supabase 클라이언트
  let cloudUser = null;   // 로그인한 사용자
  let pushTimer = null;
  let syncing = false;
  let syncAgain = false;
  let changeSeq = 0;      // 이 기기에서 저장한 횟수: 올리는 도중에 또 고쳤는지 알아낸다
  let lastSyncAt = 0;
  let starting = false;
  let cloudView = '';     // 'pw'면 로그인 창에 비밀번호 바꾸기 화면을 보여 준다

  const readMeta = () => { try { return JSON.parse(localStorage.getItem(CLOUD_META)) || {}; } catch (e) { return {}; } };
  const writeMeta = m => { try { localStorage.setItem(CLOUD_META, JSON.stringify(m)); } catch (e) { /* 저장 공간 문제는 flush가 알린다 */ } };

  const isEmptyProject = p => !p || !p.data || Object.keys(p.data).length === 0;
  const isEmptyStore = s => Object.values(s.projects).every(isEmptyProject) &&
    Object.keys(s.study).length === 0 && Object.keys(s.events).length === 0;

  // 두 저장본을 항목별로 합친다. 같은 항목이 양쪽에 있으면 mine 것을 남기고, 이벤트는 더 나중에 고친 것을 남긴다
  function mergeStores(mine, theirs) {
    const out = { current: mine.current, projects: {}, study: { ...theirs.study, ...mine.study }, events: { ...theirs.events } };
    if (Number.isInteger(mine.year)) out.year = mine.year;
    for (const [id, ev] of Object.entries(mine.events)) {
      const other = theirs.events[id];
      if (!other || (ev.updated || 0) >= (other.updated || 0)) out.events[id] = ev;
    }
    for (const side of [theirs, mine]) {
      for (const [id, p] of Object.entries(side.projects)) if (!isEmptyProject(p)) out.projects[id] = p;
    }
    if (!Object.keys(out.projects).length) out.projects[mine.current] = mine.projects[mine.current];
    return normalize(out);
  }

  // 클라우드에서 받은(또는 합친) 내용으로 이 기기의 내용을 바꾸고 화면을 다시 그린다
  function adoptStore(next, keepYear = true) {
    const cur = store.current;
    store = normalize(next);
    if (store.projects[cur]) store.current = cur;
    if (keepYear) store.year = viewYear; // 보고 있던 해는 그대로
    else { viewYear = initialYear(); viewMonth = defaultMonth(); } // 빈 기기에서 처음 받을 때는 클라우드에 저장된 해를 따른다
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* 다음 저장 때 다시 시도 */ }
    renderAll();
    route();
  }

  function setPill(text, state) {
    pill.textContent = `☁ ${text}`;
    pill.dataset.state = state || '';
  }

  function schedulePush() {
    if (!cloudUser) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(cloudSync, 2000);
  }

  async function cloudSync() {
    if (!sb || !cloudUser) return;
    if (syncing) { syncAgain = true; return; }
    syncing = true;
    syncAgain = false;
    clearTimeout(pushTimer);
    setPill('동기화 중…', 'busy');
    const uid = cloudUser.id;
    try {
      const { data: row, error } = await sb.from('diaries').select('data, updated_at').eq('user_id', uid).maybeSingle();
      if (error) throw error;
      if (saveTimer) flush(); // 받아 오는 사이에 고친 내용을 먼저 이 기기에 저장한다
      const meta = readMeta();
      const linked = meta.uid === uid;
      const remote = row && isValidStore(row.data) ? normalize(row.data) : null;
      let push = false;
      if (!remote) {
        push = true;                                   // 클라우드가 비어 있다: 이 기기 내용을 올린다
      } else if (!linked) {                            // 이 기기에서 이 계정으로 처음 맞춘다
        if (isEmptyStore(store)) adoptStore(remote, false);
        else { adoptStore(mergeStores(store, remote)); push = true; }
      } else if (row.updated_at !== meta.syncedAt) {   // 다른 기기에서 고쳤다
        if (meta.dirty) { adoptStore(mergeStores(store, remote)); push = true; }
        else adoptStore(remote);
      } else if (meta.dirty) {
        push = true;
      }

      let syncedAt = row ? row.updated_at : null;
      let dirty = false;
      if (push) {
        const seq = changeSeq;
        const { data: saved, error: err } = await sb.from('diaries')
          .upsert({ user_id: uid, data: JSON.parse(JSON.stringify(store)), updated_at: new Date().toISOString() })
          .select('updated_at').single();
        if (err) throw err;
        syncedAt = saved.updated_at;
        dirty = changeSeq !== seq; // 올리는 동안 또 고쳤으면 다시 올린다
      }
      writeMeta({ uid, syncedAt, dirty });
      if (!dirty) clearTimeout(pushTimer);
      lastSyncAt = Date.now();
      setPill('동기화됨', 'ok');
      if (dirty) syncAgain = true;
    } catch (e) {
      setPill(navigator.onLine === false ? '오프라인' : '동기화 실패', 'error');
      $('#cloudInfo').textContent = navigator.onLine === false
        ? '인터넷에 연결되면 자동으로 다시 맞춥니다.'
        : `동기화하지 못했습니다. (${e && e.message ? e.message : '알 수 없는 오류'})`;
    } finally {
      syncing = false;
      renderCloudDialog();
      if (syncAgain) schedulePush();
    }
  }

  function setCloudUser(user) {
    const same = (user && user.id) === (cloudUser && cloudUser.id);
    cloudUser = user;
    if (!user) {
      clearTimeout(pushTimer);
      setPill('로그인', '');
      renderCloudDialog();
      return;
    }
    renderCloudDialog();
    if (!same) cloudSync();
  }

  const loadScript = src => new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.crossOrigin = 'anonymous'; // 설치형 앱이 인터넷 없이도 쓸 수 있게 보관할 수 있도록
    el.onload = resolve;
    el.onerror = () => { el.remove(); reject(new Error('load')); };
    document.head.appendChild(el);
  });

  async function cloudStart() {
    if (!cloudOn || sb || starting) return;
    starting = true;
    pill.hidden = false;
    setPill('연결 중…', 'busy');
    try {
      if (!window.supabase) await loadScript(CLOUD_LIB);
      sb = window.supabase.createClient(cloudCfg.url, cloudCfg.key);
      // 저장된 로그인이 있으면 곧바로 불린다. 이 안에서 바로 다른 요청을 하면 멈출 수 있어 한 박자 뒤에 처리한다
      sb.auth.onAuthStateChange((event, session) => { setTimeout(() => setCloudUser(session ? session.user : null), 0); });
    } catch (e) {
      sb = null;
      setPill('연결 실패', 'error'); // 인터넷이 다시 연결되면 cloudWake가 다시 시도한다
    } finally {
      starting = false;
    }
  }

  // 화면을 다시 보거나 인터넷이 돌아왔을 때: 다른 기기에서 고친 내용을 받아 온다
  function cloudWake() {
    if (!cloudOn) return;
    if (!sb) { cloudStart(); return; }
    if (cloudUser && (readMeta().dirty || Date.now() - lastSyncAt > 10000)) cloudSync();
  }

  function renderCloudDialog() {
    const pw = cloudView === 'pw' && !!cloudUser; // 비밀번호 바꾸기 화면
    $('#cloudLogin').hidden = !!cloudUser;
    $('#cloudAccount').hidden = !cloudUser || pw;
    $('#cloudPwForm').hidden = !pw;
    if (!cloudUser) return;
    $('#cloudUser').textContent = cloudUser.email || '';
    $('#cloudPwUser').value = cloudUser.email || '';
    if (pill.dataset.state === 'ok' && lastSyncAt) {
      const t = new Date(lastSyncAt);
      $('#cloudInfo').textContent = `마지막 동기화 ${pad(t.getHours())}:${pad(t.getMinutes())}`;
    } else if (pill.dataset.state === 'busy') {
      $('#cloudInfo').textContent = '동기화 중…';
    }
  }

  // 비밀번호 칸을 다시 가리고(필요하면 비우고) 안내 문구를 지운다
  function resetPwFields(clear) {
    $$('[data-pw-toggle]', cloudDialog).forEach(btn => {
      const input = $(`#${btn.dataset.pwToggle}`);
      input.type = 'password';
      if (clear) input.value = '';
      btn.textContent = '보기';
      btn.setAttribute('aria-pressed', 'false');
    });
    $$('.cloud-caps', cloudDialog).forEach(el => { el.hidden = true; });
  }

  function setCloudView(view) {
    cloudView = view;
    resetPwFields(true);
    $('#cloudPwMsg').textContent = '';
    $('#cloudPwMsg').classList.remove('error');
    renderCloudDialog();
  }

  function setCloudNotice(text) {
    $('#cloudNotice').textContent = text;
    $('#cloudNotice').hidden = !text;
  }

  function openCloudDialog() {
    $('#cloudMsg').textContent = sb ? '' : '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.';
    $('#cloudMsg').classList.toggle('error', !sb);
    setCloudNotice('');
    renderCloudDialog();
    cloudDialog.hidden = false;
    (cloudUser ? $('#cloudSyncNow') : $('#cloudEmail')).focus();
  }
  const closeCloudDialog = () => {
    cloudDialog.hidden = true;
    setCloudView(''); // 입력하던 비밀번호를 남겨 두지 않는다
  };

  // 서버가 돌려준 오류를 알아볼 수 있는 말로 바꾼다
  const authErrorIs = (err, code, pattern) => !!err && (err.code === code || pattern.test(err.message || ''));
  function loginErrorText(err) {
    if (authErrorIs(err, 'invalid_credentials', /invalid login credentials/i)) {
      return "이메일 또는 비밀번호가 맞지 않습니다. '보기'를 눌러 입력한 글자를 확인해 주세요. 로그인된 다른 기기가 있으면 거기서 '비밀번호 바꾸기'로 새로 정할 수 있어요.";
    }
    if (authErrorIs(err, 'email_not_confirmed', /email not confirmed/i)) return '이메일 확인이 끝나지 않은 계정입니다.';
    if (authErrorIs(err, 'over_request_rate_limit', /rate limit/i)) return '잠시 뒤에 다시 시도해 주세요. (짧은 시간에 너무 여러 번 시도했습니다)';
    if (navigator.onLine === false || /failed to fetch|network/i.test((err && err.message) || '')) return '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.';
    return `로그인하지 못했습니다. (${(err && err.message) || '알 수 없는 오류'})`;
  }
  function passwordErrorText(err) {
    if (authErrorIs(err, 'weak_password', /weak|at least \d+ characters/i)) return '비밀번호가 너무 짧거나 단순합니다. 더 길게 정해 주세요.';
    if (authErrorIs(err, 'reauthentication_needed', /reauthentication/i)) return '이 기기에서는 지금 바꿀 수 없습니다. (새로 로그인한 직후에만 바꿀 수 있게 설정돼 있습니다)';
    if (authErrorIs(err, 'session_not_found', /session/i)) return '로그인이 풀렸습니다. 다시 로그인한 뒤 바꿔 주세요.';
    if (navigator.onLine === false || /failed to fetch|network/i.test((err && err.message) || '')) return '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.';
    return `비밀번호를 바꾸지 못했습니다. (${(err && err.message) || '알 수 없는 오류'})`;
  }

  if (cloudOn) {
    onLocalChange = () => {
      changeSeq++;
      const meta = readMeta();
      if (!meta.dirty) writeMeta({ ...meta, dirty: true });
      schedulePush();
    };

    pill.addEventListener('click', openCloudDialog);
    cloudDialog.addEventListener('click', e => {
      if (e.target === cloudDialog || e.target.closest('[data-cloud-close]')) closeCloudDialog();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !cloudDialog.hidden) closeCloudDialog(); });

    $('#cloudLogin').addEventListener('submit', async e => {
      e.preventDefault();
      const msg = $('#cloudMsg');
      if (!sb) { cloudStart(); openCloudDialog(); return; }
      msg.classList.remove('error');
      msg.textContent = '로그인 중…';
      $('#cloudSubmit').disabled = true;
      try {
        const { error } = await sb.auth.signInWithPassword({ email: $('#cloudEmail').value.trim(), password: $('#cloudPass').value });
        if (error) throw error;
        msg.textContent = '';
        closeCloudDialog();
      } catch (err) {
        msg.classList.add('error');
        msg.textContent = loginErrorText(err);
      } finally {
        $('#cloudSubmit').disabled = false;
      }
    });

    // 비밀번호 칸: 입력한 글자를 눈으로 확인할 수 있게 한다
    $$('[data-pw-toggle]', cloudDialog).forEach(btn => btn.addEventListener('click', () => {
      const input = $(`#${btn.dataset.pwToggle}`);
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? '숨기기' : '보기';
      btn.setAttribute('aria-pressed', String(show));
      input.focus();
    }));
    const capsHint = e => {
      if (!e.target.closest || !e.target.closest('.pw-row') || !e.getModifierState) return;
      const on = e.getModifierState('CapsLock');
      $$('.cloud-caps', cloudDialog).forEach(el => { el.hidden = !on; });
    };
    cloudDialog.addEventListener('keydown', capsHint);
    cloudDialog.addEventListener('keyup', capsHint);

    // 비밀번호 바꾸기: 로그인돼 있는 기기에서 새로 정한다
    $('#cloudPwOpen').addEventListener('click', () => {
      setCloudNotice('');
      setCloudView('pw');
      $('#cloudNewPass').focus();
    });
    $('#cloudPwCancel').addEventListener('click', () => {
      setCloudView('');
      $('#cloudPwOpen').focus();
    });
    $('#cloudPwForm').addEventListener('submit', async e => {
      e.preventDefault();
      const msg = $('#cloudPwMsg');
      const fail = text => { msg.classList.add('error'); msg.textContent = text; };
      const next = $('#cloudNewPass').value;
      if (next.length < 6) { fail('비밀번호는 6자 이상으로 정해 주세요.'); return; }
      if (next !== next.trim()) { fail('비밀번호 앞뒤에 빈칸이 들어 있습니다. 빈칸을 지워 주세요.'); return; }
      if (next !== $('#cloudNewPass2').value) { fail('두 칸에 입력한 비밀번호가 서로 다릅니다.'); return; }
      if (!sb || !cloudUser) { fail('로그인이 풀렸습니다. 다시 로그인한 뒤 바꿔 주세요.'); return; }
      msg.classList.remove('error');
      msg.textContent = '바꾸는 중…';
      $('#cloudPwSubmit').disabled = true;
      try {
        const { error } = await sb.auth.updateUser({ password: next });
        // 지금 비밀번호와 같은 것을 넣은 경우도 "이 비밀번호로 로그인된다"는 결과는 같다
        if (error && !authErrorIs(error, 'same_password', /different from the old password/i)) throw error;
        setCloudView('');
        setCloudNotice('비밀번호를 바꿨습니다. 다른 기기에서는 새 비밀번호로 로그인해 주세요.');
        $('#cloudPwOpen').focus();
      } catch (err) {
        fail(passwordErrorText(err));
      } finally {
        $('#cloudPwSubmit').disabled = false;
      }
    });

    $('#cloudSyncNow').addEventListener('click', cloudSync);
    $('#cloudSignOut').addEventListener('click', async () => {
      if (!confirm('로그아웃할까요? 이 기기에 저장된 내용은 그대로 남습니다.')) return;
      if (readMeta().dirty) await cloudSync(); // 아직 못 올린 내용을 먼저 올린다
      await sb.auth.signOut();
      closeCloudDialog();
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) cloudWake();
      else if (cloudUser && readMeta().dirty) cloudSync(); // 다른 앱으로 넘어가기 전에 바로 올린다
    });
    window.addEventListener('online', cloudWake);
    window.addEventListener('focus', cloudWake);
  }

  /* ---------- 시작 ---------- */
  buildStatic();
  renderAll();
  startNewStudy();
  startNewEvent();
  route();
  cloudStart();

  // 설치형 앱(PWA): 인터넷이 없어도 화면이 뜨도록 파일을 보관하는 서비스 워커를 등록한다
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* 등록에 실패해도 앱은 그대로 쓸 수 있다 */ });
  }
})();

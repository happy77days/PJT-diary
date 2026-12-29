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
    return { current: id, projects: { [id]: { created: Date.now(), data: {} } }, study: {} };
  }

  // 공부일기 칸이 없는 예전 저장본이나 백업도 그대로 쓸 수 있게 빠진 부분을 채운다
  function normalize(s) {
    if (!s.projects[s.current]) s.current = Object.keys(s.projects)[0];
    if (!s.study || typeof s.study !== 'object' || Array.isArray(s.study)) s.study = {};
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

  $('#btnPrint').addEventListener('click', () => window.print());

  $('#btnExport').addEventListener('click', () => {
    flush();
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const url = URL.createObjectURL(new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `다이어리-백업-${stamp}.json`;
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
    if (!confirm(`백업 파일의 프로젝트 ${n}개와 공부일기로 현재 내용을 모두 바꿉니다. 계속할까요?`)) return;
    store = normalize(parsed);
    viewYear = initialYear();
    startNewStudy();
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

  /* ========== 메인 화면: 연간 달력 ========== */
  const MONTH_TONES = ['g', 'p', 'o', 'y', 'l']; // 달마다 돌아가며 쓰는 색 (초록·분홍·주황·살구·연보라)
  const PROJECT_COLORS = ['#8fc4ee', '#f59a9a', '#7fd6a8', '#f6d365', '#c3a0ef', '#f7ad6b', '#72d0cf', '#ef97cc'];

  const initialYear = () => (Number.isInteger(store.year) ? store.year : Math.max(new Date().getFullYear(), 2027));
  let viewYear = initialYear();
  let flashKey = null; // 방금 저장한 공부일기 칸을 잠깐 강조

  // 시작일·마감일이 적힌 프로젝트를 달력에 칠할 기간으로 바꾼다
  function projectRanges() {
    const entries = Object.entries(store.projects).sort((a, b) => (a[1].created || 0) - (b[1].created || 0));
    const used = new Set(entries.map(([, p]) => p.color).filter(Number.isInteger));
    const list = [];
    let changed = false;
    for (const [id, p] of entries) {
      const s = parseDate(p.data['start.y'], p.data['start.m'], p.data['start.d']);
      const e = parseDate(p.data['deadline.y'], p.data['deadline.m'], p.data['deadline.d']);
      if (!s && !e) continue;
      if (!Number.isInteger(p.color)) { // 프로젝트마다 한 번 정한 색을 계속 쓴다
        let c = 0;
        while (used.has(c)) c++;
        p.color = c;
        used.add(c);
        changed = true;
      }
      let from = (s || e).key;
      let to = (e || s).key;
      if (from > to) [from, to] = [to, from];
      list.push({ id, from, to, name: (p.data.name || '').trim() || UNTITLED, color: PROJECT_COLORS[p.color % PROJECT_COLORS.length] });
    }
    if (changed) save();
    return list;
  }

  function renderYear() {
    const y = viewYear;
    const ranges = projectRanges();
    const today = todayKey();

    $('#yearBig').textContent = y;
    $('#yearTitle').innerHTML = [...`${y} 연간 플래너`]
      .map((ch, i) => (ch === ' ' ? ' ' : `<span class="t${i % 5}">${ch}</span>`)).join('');

    let html = '';
    for (let m = 1; m <= 12; m++) {
      const tone = MONTH_TONES[(m - 1) % MONTH_TONES.length];
      const days = new Date(y, m, 0).getDate();
      const monthEnd = dateKey(y, m, days);
      html += `<div class="ym m-${tone}">${m}월</div>`;

      for (let d = 1; d <= 31; d++) {
        if (d > days) { html += '<div class="yc void"></div>'; continue; }
        const key = dateKey(y, m, d);
        const dow = new Date(y, m - 1, d).getDay();
        const here = ranges.filter(r => r.from <= key && key <= r.to);
        const cls = ['yc', `m-${tone}`];
        if (dow === 0 || dow === 6) cls.push('we');
        if (key === today) cls.push('today');
        if (key === flashKey) cls.push('flash');

        let inner = '';
        if (here.length) {
          cls.push('has-p');
          let lead = false;
          inner += '<div class="fills">' + here.map(r => {
            const base = `class="fill" data-pid="${esc(r.id)}" style="background:${r.color}`;
            if (d !== 1 && r.from !== key) return `<div ${base}"></div>`;
            // 이 달 줄에서 색이 시작되는 칸에만 프로젝트 이름을 적는다
            lead = true;
            const span = (r.to < monthEnd ? keyParts(r.to).d : days) - d + 1;
            return `<div ${base};--span:${span}"><span class="pname">${esc(r.name)}</span></div>`;
          }).join('') + '</div>';
          if (lead) cls.push('lead');
        }
        inner += `<span class="d">${d} <i>${WEEKDAYS[dow]}</i></span>`;
        if (store.study[key]) {
          inner += `<button type="button" class="study-chip" data-study="${key}" title="${formatLong(key)} 공부일기 보기">공부<br>일기</button>`;
        }
        const title = here.length ? ` title="${esc(here.map(r => r.name).join(', '))}"` : '';
        html += `<div class="${cls.join(' ')}" data-date="${key}"${title}>${inner}</div>`;
      }
    }
    $('#yearGrid').innerHTML = html;
    flashKey = null;

    $('#yearLegend').innerHTML = ranges.length
      ? ranges.map(r =>
        `<a class="lg" href="#project/${esc(r.id)}" title="프로젝트 열기"><i style="background:${r.color}"></i>${esc(r.name)}` +
        `<small>${formatShort(r.from)}${r.to !== r.from ? ` ~ ${formatShort(r.to)}` : ''}</small></a>`).join('')
      : '<span class="lg-empty">프로젝트 화면에서 시작일과 마감일을 적으면 그 기간만큼 달력 칸에 색이 채워집니다.</span>';
  }

  function changeYear(step) {
    viewYear += step;
    store.year = viewYear;
    renderYear();
    save();
  }
  $('#yearPrev').addEventListener('click', () => changeYear(-1));
  $('#yearNext').addEventListener('click', () => changeYear(1));

  // 달력 칸: '공부일기'를 누르면 내용 보기, 색이 채워진 칸을 누르면 그 프로젝트 열기
  $('#yearGrid').addEventListener('click', e => {
    const chip = e.target.closest('.study-chip');
    if (chip) { location.hash = `#view/${chip.dataset.study}`; return; }
    const fillEl = e.target.closest('.fill') || $('.fill', e.target.closest('.yc') || document.createElement('div'));
    if (fillEl) location.hash = `#project/${fillEl.dataset.pid}`;
  });

  /* ========== 공부일기 보기 창 ========== */
  const viewer = $('#viewer');
  let viewerKey = null;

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
  backOnBlankClick($('.view-study'));

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !viewer.hidden) location.hash = '#main';
  });

  /* ========== 공부일기 쓰기 화면 ========== */
  const sf = { y: $('#studyY'), m: $('#studyM'), d: $('#studyD'), content: $('#studyContent'), night: $('#studyNight') };
  const studyMsgEl = $('#studyMsg');
  let editingKey = null; // 수정 중인 일기의 날짜. 새로 쓰는 중이면 null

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
    sf.night.value = entry ? entry.night || '' : '';
  }

  function refreshStudyUI() {
    const key = studyFormKey();
    const editing = !!editingKey;
    $('#studyMode').textContent = editing ? `${formatLong(editingKey)} 공부일기를 수정하는 중` : '새 공부일기';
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
    const night = sf.night.value.trim();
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
      if (!sf.content.value.trim() && !sf.night.value.trim()) {
        loadStudy(key);
        studyMsg('이 날짜에 저장된 공부일기를 불러왔습니다.');
        return;
      }
      studyMsg('이 날짜에는 이미 공부일기가 있습니다. 저장하면 바꿀지 물어봅니다.');
    }
    refreshStudyUI();
  });

  /* ========== 화면 전환 (주소 뒤의 #main, #project, #study) ========== */
  function updateTitle() {
    const view = document.body.dataset.view;
    document.title = view === 'project' ? `${(data.name || '').trim() || '프로젝트'} · 프로젝트 플래너`
      : view === 'study' ? '공부일기 · 나의 다이어리' : `${viewYear} 연간 플래너 · 나의 다이어리`;
  }

  function route() {
    const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
    const view = name === 'project' || name === 'study' ? name : 'main';

    if (saveTimer) flush(); // 프로젝트에서 방금 고친 날짜가 달력에 바로 반영되도록
    closeViewer();
    document.body.dataset.view = view;
    $$('[data-view-panel]').forEach(el => { el.hidden = el.dataset.viewPanel !== view; });
    $$('[data-nav]').forEach(el => {
      if (el.dataset.nav === view) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });

    if (view === 'main') {
      renderYear();
      if (name === 'view') {
        if (store.study[arg]) openViewer(arg);
        else location.replace('#main');
      }
    } else if (view === 'project') {
      if (arg) { // 달력에서 고른 프로젝트를 열고 주소는 #project로 정리
        if (store.projects[arg] && arg !== store.current) { store.current = arg; renderAll(); flush(); }
        location.replace('#project');
        return;
      }
    } else if (arg) { // 공부일기: 보기 창의 '수정'에서 넘어온 날짜
      if (store.study[arg]) loadStudy(arg);
      else if (isDateKey(arg)) startNewStudy(arg);
      location.replace('#study');
      return;
    } else {
      if (editingKey && !store.study[editingKey]) startNewStudy();
      else refreshStudyUI();
    }

    updateTitle();
    if (name !== 'view') window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  /* ---------- 시작 ---------- */
  buildStatic();
  renderAll();
  startNewStudy();
  route();
})();

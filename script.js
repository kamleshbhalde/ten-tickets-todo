(function(){
  const MAX_TASKS = 10;
  const MIN_TASKS = 1; // board always shows room for at least 1 slot
  const STORAGE_KEY = 'ten-tickets-todo-state';
  const DATE_KEY = 'ten-tickets-todo-date';

  let tasks = []; // {id, text, done, tip}
  let score = 0;
  let idCounter = 1;

  const listEl = document.getElementById('list');
  const emptyState = document.getElementById('emptyState');
  const quoteBanner = document.getElementById('quoteBanner');
  const quoteText = document.getElementById('quoteText');
  const taskInput = document.getElementById('taskInput');
  const addBtn = document.getElementById('addBtn');
  const scoreNum = document.getElementById('scoreNum');
  const doneNum = document.getElementById('doneNum');
  const leftNum = document.getElementById('leftNum');
  const progressFill = document.getElementById('progressFill');
  const capStatus = document.getElementById('capStatus');

  const CELEBRATIONS = ['🎉','✨','🥳','🔥','⭐','🙌','💥','🎊'];
  const CELEBRATE_COLORS = ['#F2C14E','#8B7FFF','#EF6461','#0F3D3E','#FBF7F0'];
  const SAD_EMOJI = ['😢','😞','💔','😔','🥺'];

  const QUOTES = [
    "A clean board is just a board that hasn't been given a task yet.",
    "Small wins, stacked daily, beat big plans that never start.",
    "Ten slots, zero excuses — what's first?",
    "You don't need motivation. You need one task and two minutes.",
    "The board resets every day. So can you.",
    "Progress is a task you finished, not one you planned.",
    "Start small. The board only holds 10 anyway.",
    "Done is better than perfect — stamp it and move on."
  ];

  // Tiny keyword -> tip heuristic. Not real AI — just fast local hints so the
  // page keeps working with zero backend once it's hosted on GitHub Pages.
  const TIP_RULES = [
    { keys: ['email','inbox','reply','message'], tip: 'Batch it: reply in one pass, keep answers to 2–3 sentences.' },
    { keys: ['call','phone','ring'], tip: 'Jot 3 bullet points before dialing so the call stays short.' },
    { keys: ['clean','tidy','organize','laundry'], tip: 'Set a 10-minute timer — stop when it rings, resume tomorrow.' },
    { keys: ['write','report','draft','doc','essay'], tip: 'Outline in 5 bullets first, then write fast without editing.' },
    { keys: ['read','review','article','paper'], tip: 'Skim headings first, then read only the sections you need.' },
    { keys: ['buy','shop','grocery','order'], tip: 'Write the list by aisle/category to cut trip time in half.' },
    { keys: ['meeting','sync','standup'], tip: 'Send a 3-line agenda beforehand — it shortens the meeting itself.' },
    { keys: ['code','bug','fix','debug','deploy'], tip: 'Reproduce the issue first, then fix — don\'t guess-patch.' },
    { keys: ['exercise','gym','workout','run'], tip: 'Lay out gear the night before to remove the first excuse.' },
    { keys: ['pay','bill','invoice','budget'], tip: 'Do it the second you open the tab — don\'t let it sit open.' },
    { keys: ['plan','schedule','book'], tip: 'Pick the first available slot instead of the "best" one.' },
    { keys: ['study','learn','homework'], tip: 'Use a 25-minute focus block, then a 5-minute break.' }
  ];
  const GENERIC_TIPS = [
    'Break it into one physical first step and just do that step.',
    'Set a 10-minute timer — most tasks shrink once you start.',
    'Do the annoying 20% first; the rest usually goes fast.',
    'Say the task out loud as a single next action, then act on it.',
    'Remove one distraction (phone/tab) before you begin.'
  ];

  function generateTip(text){
    const lower = text.toLowerCase();
    for(const rule of TIP_RULES){
      if(rule.keys.some(k => lower.includes(k))) return rule.tip;
    }
    return GENERIC_TIPS[Math.floor(Math.random() * GENERIC_TIPS.length)];
  }

  function todayKey(){
    const d = new Date();
    return d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate();
  }

  function loadState(){
    try{
      const lastDate = localStorage.getItem(DATE_KEY);
      const today = todayKey();
      if(lastDate !== today){
        // New day: wipe the board clean, start fresh.
        localStorage.setItem(DATE_KEY, today);
        localStorage.removeItem(STORAGE_KEY);
        tasks = []; score = 0; idCounter = 1;
        return;
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      if(!raw) return;
      const saved = JSON.parse(raw);
      if(Array.isArray(saved.tasks)) tasks = saved.tasks;
      if(typeof saved.score === 'number') score = saved.score;
      if(typeof saved.idCounter === 'number') idCounter = saved.idCounter;
    }catch(e){
      console.warn('Could not load saved tasks:', e);
    }
  }

  function saveState(){
    try{
      localStorage.setItem(DATE_KEY, todayKey());
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ tasks, score, idCounter }));
    }catch(e){
      console.warn('Could not save tasks:', e);
    }
  }

  function bump(el){
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  }

  function render(){
    listEl.querySelectorAll('.task').forEach(n=>n.remove());

    if(tasks.length === 0){
      emptyState.style.display = 'block';
      quoteBanner.classList.add('show');
      quoteText.textContent = QUOTES[Math.floor(Math.random() * QUOTES.length)];
    } else {
      emptyState.style.display = 'none';
      quoteBanner.classList.remove('show');
      tasks.forEach(t => listEl.appendChild(buildTaskEl(t)));
    }

    const total = Math.max(tasks.length, MIN_TASKS);
    const doneCount = tasks.filter(t=>t.done).length;
    scoreNum.textContent = score;
    doneNum.textContent = doneCount;
    leftNum.textContent = MAX_TASKS - tasks.length;
    capStatus.textContent = (MAX_TASKS - tasks.length) + ' open · ' + tasks.length + '/' + MAX_TASKS + ' used';
    progressFill.style.width = (tasks.length ? (doneCount / total) * 100 : 0) + '%';

    addBtn.disabled = tasks.length >= MAX_TASKS;
    taskInput.disabled = tasks.length >= MAX_TASKS;
    taskInput.placeholder = tasks.length >= MAX_TASKS ? 'Board is full — clear a task first' : 'Add a task…';

    saveState();
  }

  function buildTaskEl(t){
    const row = document.createElement('div');
    row.className = 'task' + (t.done ? ' done' : '');
    row.dataset.id = t.id;

    const check = document.createElement('button');
    check.className = 'check';
    check.setAttribute('aria-label', t.done ? 'Mark incomplete' : 'Mark complete');
    check.textContent = '✓';
    check.addEventListener('click', (e) => toggleDone(t.id, e));

    const body = document.createElement('div');
    body.className = 'task-body';

    const textWrap = document.createElement('div');
    textWrap.className = 'task-text';
    textWrap.textContent = t.text;
    textWrap.title = 'Click to edit';
    textWrap.addEventListener('click', () => startEdit(t.id));

    const tipToggle = document.createElement('button');
    tipToggle.className = 'tip-toggle';
    tipToggle.innerHTML = '💡 tip';
    const tipLine = document.createElement('div');
    tipLine.className = 'tip-line';
    tipLine.textContent = t.tip;
    tipToggle.addEventListener('click', () => tipLine.classList.toggle('show'));

    body.appendChild(textWrap);
    body.appendChild(tipToggle);
    body.appendChild(tipLine);

    const stamp = document.createElement('div');
    stamp.className = 'stamp';
    stamp.textContent = 'DONE!';

    const actions = document.createElement('div');
    actions.className = 'actions';

    const editBtn = document.createElement('button');
    editBtn.className = 'icon-btn';
    editBtn.title = 'Edit';
    editBtn.textContent = '✏️';
    editBtn.addEventListener('click', () => startEdit(t.id));

    const delBtn = document.createElement('button');
    delBtn.className = 'icon-btn del';
    delBtn.title = 'Delete';
    delBtn.textContent = '🗑️';
    let confirming = false;
    delBtn.addEventListener('click', () => {
      if(t.done){ deleteTask(t.id, row); return; }
      if(!confirming){
        confirming = true;
        delBtn.classList.add('confirm');
        delBtn.textContent = 'Sure?';
        sadPeek(delBtn);
        setTimeout(() => {
          if(confirming){
            confirming = false;
            delBtn.classList.remove('confirm');
            delBtn.textContent = '🗑️';
          }
        }, 2500);
      } else {
        deleteTask(t.id, row);
      }
    });

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    row.appendChild(check);
    row.appendChild(body);
    row.appendChild(stamp);
    row.appendChild(actions);
    return row;
  }

  function addTask(){
    const val = taskInput.value.trim();
    if(!val || tasks.length >= MAX_TASKS) return;
    tasks.push({ id: idCounter++, text: val, done: false, tip: generateTip(val) });
    taskInput.value = '';
    render();
  }

  function deleteTask(id, row){
    if(row){
      row.classList.add('deleting');
      setTimeout(() => {
        tasks = tasks.filter(t => t.id !== id);
        render();
      }, 420);
    } else {
      tasks = tasks.filter(t => t.id !== id);
      render();
    }
  }

  function startEdit(id){
    const t = tasks.find(t => t.id === id);
    if(!t || t.done) return;
    const row = listEl.querySelector('.task[data-id="'+id+'"]');
    if(!row) return;
    const textWrap = row.querySelector('.task-text');
    textWrap.innerHTML = '';
    const input = document.createElement('input');
    input.type = 'text';
    input.value = t.text;
    input.maxLength = 80;
    textWrap.appendChild(input);
    input.focus();
    input.select();

    function commit(){
      const newVal = input.value.trim();
      if(newVal && newVal !== t.text){
        t.text = newVal;
        t.tip = generateTip(newVal);
      }
      render();
    }
    input.addEventListener('blur', commit);
    input.addEventListener('keydown', (e) => {
      if(e.key === 'Enter') input.blur();
      if(e.key === 'Escape'){ render(); }
    });
  }

  function toggleDone(id, evt){
    const t = tasks.find(t => t.id === id);
    if(!t) return;
    t.done = !t.done;
    if(t.done){
      score += 1;
      celebrate(evt.currentTarget);
    } else {
      score -= 1;
    }
    render();
    bump(scoreNum);
    bump(doneNum);
  }

  function launchBurst(originEl, symbols, colors, useEmojiOnly){
    const rect = originEl.getBoundingClientRect();
    const originX = rect.left + rect.width/2;
    const originY = rect.top + rect.height/2;
    const count = 16;
    for(let i=0;i<count;i++){
      const piece = document.createElement('div');
      const isEmoji = useEmojiOnly || Math.random() < 0.4;
      piece.className = 'burst-piece';
      piece.style.left = originX + 'px';
      piece.style.top = originY + 'px';
      if(isEmoji){
        piece.textContent = symbols[Math.floor(Math.random()*symbols.length)];
        piece.style.fontSize = (14 + Math.random()*10) + 'px';
        piece.style.background = 'transparent';
      } else {
        piece.style.background = colors[Math.floor(Math.random()*colors.length)];
      }
      document.body.appendChild(piece);

      const angle = Math.random() * Math.PI * 2;
      const dist = 50 + Math.random()*80;
      const dx = Math.cos(angle)*dist;
      const dy = Math.sin(angle)*dist - 30;
      const rot = (Math.random()*720 - 360);

      piece.animate([
        { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx}px, ${dy + 120}px) rotate(${rot}deg)`, opacity: 0 }
      ], { duration: 650 + Math.random()*350, easing: 'cubic-bezier(.25,.7,.4,1)' })
      .onfinish = () => piece.remove();
    }
  }

  function celebrate(checkEl){
    launchBurst(checkEl, CELEBRATIONS, CELEBRATE_COLORS, false);
    const row = checkEl.closest('.task');
    const stamp = row.querySelector('.stamp');
    stamp.classList.remove('show');
    void stamp.offsetWidth;
    stamp.classList.add('show');
    setTimeout(() => stamp.classList.remove('show'), 900);
  }

  function sadPeek(btnEl){
    launchBurst(btnEl, SAD_EMOJI, SAD_EMOJI, true);
  }

  addBtn.addEventListener('click', addTask);
  taskInput.addEventListener('keydown', (e) => { if(e.key === 'Enter') addTask(); });

  loadState();
  render();
})();

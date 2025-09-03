let config;

window.addEventListener('DOMContentLoaded', async () => {
  config = await fetch('config.json').then((r) => r.json());
  initControls();
  bindEvents();
  renderHistory();
});

function initControls() {
  const themeSelect = document.getElementById('themeSelect');
  Object.keys(config.themes).forEach((k) => {
    const opt = document.createElement('option');
    opt.value = k;
    opt.textContent = k;
    themeSelect.appendChild(opt);
  });
  const styleSelect = document.getElementById('styleSelect');
  Object.keys(config.styles).forEach((k) => {
    const opt = document.createElement('option');
    opt.value = k;
    opt.textContent = k;
    styleSelect.appendChild(opt);
  });
}

function bindEvents() {
  document.getElementById('generateBtn').addEventListener('click', generateContent);
  document.getElementById('contentInput').addEventListener('input', () => {
    updatePreview();
    updateStats();
  });
  document.getElementById('titleInput').addEventListener('input', () => {
    updatePreview();
    updateStats();
  });
  document.getElementById('copyBtn').addEventListener('click', copyMarkdown);
  document.getElementById('complyBtn').addEventListener('click', makeCompliant);
}

function generateContent() {
  const theme = document.getElementById('themeSelect').value;
  const styleName = document.getElementById('styleSelect').value;
  const structure = document.getElementById('structureSelect').value;
  const length = parseInt(document.getElementById('lengthSelect').value, 10);
  const keywordString = document.getElementById('keywordsInput').value;
  const keywords = keywordString.split(/[,，\s]+/).filter(Boolean);

  const themeData = config.themes[theme];
  const angles = themeData.angles || [];
  const hot = themeData.hotwords || [];
  let kw = keywords.slice();
  while (kw.length < 3 && hot.length) {
    const h = hot[Math.floor(Math.random() * hot.length)];
    if (!kw.includes(h)) kw.push(h);
  }

  const styleCfg = config.styles[styleName];
  const structureMap = {
    S1: [
      `当我们谈${kw[0]}时，${angles[0] || ''}总被忽略`,
      `${kw[1]}看似答案，却隐藏新的问题`,
      `更有价值的判断是关注${kw[2] || kw[0]}`,
      `例如身边的${kw[0]}案例说明差异`,
      `另一个例子是${kw[1]}，值得记录`,
      `因此${kw[0]}的讨论还远未结束`,
    ],
    S2: [
      `那天关于${kw[0]}的小事成了开头`,
      `转折出现在我意识到${kw[1]}的时候`,
      `我突然明白${kw[2] || kw[0]}其实是关键`,
      `故事在此停住，留给你继续`,
    ],
    S3: [
      `清单先列：${kw.join('、')}`,
      `遵守的规则是守住${kw[0]}的边界`,
      `反例提醒我们${kw[1]}仍会发生`,
      `最终的边界在于理解${kw[2] || kw[0]}`,
    ],
  };

  const segments = structureMap[structure];
  const emojiState = { count: 0 };
  const bodySegs = segments.map((s) => styleSentence(s, styleCfg, emojiState));
  let body = bodySegs.join('\n');
  if (length === 600) {
    body = bodySegs.map((s) => s + ' 这只是开始').join('\n');
  }
  const ctas = ['你怎么看？欢迎在评论区分享。', '觉得有用就收藏起来吧。'];
  body += '\n' + ctas.join('\n');

  const title = `${kw[0]}与${theme}`;
  const titleInput = document.getElementById('titleInput');
  const contentInput = document.getElementById('contentInput');
  titleInput.value = title.slice(0, 20);
  contentInput.value = body;

  updatePreview();
  updateStats();
  saveToHistory(titleInput.value, contentInput.value);
}

function styleSentence(sentence, cfg, state) {
  let s = sentence;
  if (cfg.question === 'medium' && Math.random() < 0.5) {
    s += '？';
  } else {
    s += '。';
  }
  if (cfg.tone === 'sharp') {
    s = s.replace('，', '，却');
  } else if (cfg.tone === 'wry') {
    s += ' 有点意思。';
  }
  if (cfg.emoji > state.count) {
    const emojiPool = ['😄', '😉', '🤔', '⚡', '🤨'];
    s += emojiPool[state.count % emojiPool.length];
    state.count++;
  }
  return s;
}

function updatePreview() {
  const preview = document.getElementById('preview');
  let title = document.getElementById('titleInput').value;
  let content = document.getElementById('contentInput').value;
  const sw = config.sensitiveWords || {};
  for (const w in sw) {
    const regex = new RegExp(w, 'g');
    content = content.replace(regex, `<span class="sensitive">${w}</span>`);
    title = title.replace(regex, `<span class="sensitive">${w}</span>`);
  }
  preview.innerHTML = `<strong>${title}</strong><br><br>${content.replace(/\n/g, '<br>')}`;
}

function updateStats() {
  const stats = document.getElementById('stats');
  const title = document.getElementById('titleInput').value;
  const content = document.getElementById('contentInput').value;
  const paragraphs = content.split(/\n+/).filter((p) => p.trim());
  const emojiRegex = /[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu;
  const emojiCount = (content.match(emojiRegex) || []).length;
  const exclCount = (content.match(/[!！]/g) || []).length;
  const swHits = detectSensitive(title + content);
  const paraWarn = paragraphs.some((p) => p.length > 90);
  const banned = /不是.*而是/;
  stats.innerHTML = `标题 ${title.length}/20 字；正文 ${content.length} 字；段落 ${paragraphs.length}；Emoji ${emojiCount}/3；感叹号 ${exclCount}/2`;
  if (paraWarn) stats.innerHTML += '；存在超长段落';
  if (swHits.length) stats.innerHTML += `；敏感词 ${swHits.map((s) => s.word).join('，')}`;
  if (banned.test(content)) stats.innerHTML += '；含禁用句式';
}

function detectSensitive(text) {
  const hits = [];
  const sw = config.sensitiveWords || {};
  for (const w in sw) {
    if (text.includes(w)) hits.push({ word: w, alt: sw[w] });
  }
  return hits;
}

function makeCompliant() {
  const titleEl = document.getElementById('titleInput');
  const contentEl = document.getElementById('contentInput');
  saveToHistory(titleEl.value, contentEl.value);
  let t = titleEl.value;
  let c = contentEl.value;
  const sw = config.sensitiveWords || {};
  for (const w in sw) {
    const regex = new RegExp(w, 'g');
    c = c.replace(regex, sw[w][0]);
    t = t.replace(regex, sw[w][0]);
  }
  c = c.replace(/不是(.*?)而是/g, '不只是$1更是');
  titleEl.value = t;
  contentEl.value = c;
  updatePreview();
  updateStats();
}

function copyMarkdown() {
  const title = document.getElementById('titleInput').value;
  const content = document.getElementById('contentInput').value;
  const md = `# ${title}\n\n${content}\n\n#话题标签`;
  navigator.clipboard.writeText(md);
}

function saveToHistory(title, content) {
  const history = JSON.parse(localStorage.getItem('xhsHistory') || '[]');
  history.unshift({ title, content, time: Date.now() });
  if (history.length > 10) history.pop();
  localStorage.setItem('xhsHistory', JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  const history = JSON.parse(localStorage.getItem('xhsHistory') || '[]');
  const list = document.getElementById('historyList');
  list.innerHTML = '';
  history.forEach((item) => {
    const li = document.createElement('li');
    li.textContent = new Date(item.time).toLocaleString() + ' - ' + item.title;
    li.addEventListener('click', () => {
      document.getElementById('titleInput').value = item.title;
      document.getElementById('contentInput').value = item.content;
      updatePreview();
      updateStats();
    });
    list.appendChild(li);
  });
}

/* 久做官网的全部交互。没有统计，没有 Cookie，不向任何地方发数据。 */
const $ = (s) => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 首屏：影子走满 45 分钟，天色跟着变。算法同应用的 src/stage/sky.ts ---------- */
const STOPS = [[0, '#9fcfe4'], [0.42, '#efd98f'], [0.78, '#f4ab5e'], [1, '#f0804f']];
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const lab = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const css = ([L, A, B]) => {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return `rgb(${rgb.map((c) => Math.round(Math.min(1, Math.max(0, gam(Math.max(0, c)))) * 255)).join(' ')})`;
};
function sky(p) {
  let i = 0;
  while (i < STOPS.length - 2 && p > STOPS[i + 1][0]) i += 1;
  const [[a, ca], [b, cb]] = [STOPS[i], STOPS[i + 1]];
  const [from, to] = [lab(ca), lab(cb)];
  const c = from.map((v, k) => v + (to[k] - v) * ((p - a) / (b - a)));
  const tone = (l, k) => css([c[0] * l, c[1] * k, c[2] * k]);
  return { glow: tone(1.05, 0.82), field: css(c), ground: tone(0.955, 1.06) };
}

const range = $('#dial-range');
if (range) {
  const FULL = 45;
  const root = $('#sky');
  const cv = $('#dial-canvas');
  const c = cv.getContext('2d');
  const frames = [];
  let at = 0;
  let raf = 0;

  const draw = (m) => {
    const i = Math.min(FULL, Math.floor(m));
    const t = m - i;
    const a = frames[i];
    const b = frames[Math.min(FULL, i + 1)];
    if (!a || !b) return;
    c.clearRect(0, 0, cv.width, cv.height);
    c.globalCompositeOperation = 'lighter'; // 两帧按比例相加，正好是平滑过渡
    c.globalAlpha = 1 - t;
    c.drawImage(a, 0, 0, cv.width, cv.height);
    if (t) {
      c.globalAlpha = t;
      c.drawImage(b, 0, 0, cv.width, cv.height);
    }
  };
  const show = (m) => {
    at = m;
    const whole = Math.round(m);
    const s = sky(m / FULL);
    for (const k in s) root.style.setProperty(`--${k}`, s[k]);
    range.style.setProperty('--p', `${(m / FULL) * 100}%`);
    range.value = whole;
    range.setAttribute('aria-valuetext', `坐了 ${whole} 分钟`);
    $('#dial-num').textContent = whole;
    const [line, sub] =
      whole >= FULL ? ['太阳下山了，动一动', '到这里，提醒卡片就弹出来了。']
      : whole === 0 ? ['天刚亮，影子从头走', '起身或做完一节，都会回到这里。']
      : [`影子再走 ${FULL - whole} 分钟，就该动了`, '坐得越久，影子走得越远，人也越塌。'];
    $('#dial-line').firstChild.data = line;
    $('#dial-sub').textContent = sub;
    draw(m);
  };
  const stop = () => cancelAnimationFrame(raf);
  const run = (to, ms) => {
    stop();
    const from = at;
    const t0 = performance.now();
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, now - t0) / ms);
      show(from + (to - from) * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };
  let touched = false;
  range.addEventListener('input', () => {
    touched = true;
    stop();
    show(Number(range.value));
  });

  show(0);
  Promise.all(
    Array.from({ length: FULL + 1 }, async (_, i) => {
      const im = new Image();
      im.src = `img/dial/${String(i).padStart(2, '0')}.webp`;
      await im.decode();
      frames[i] = im;
    }),
  ).then(() => {
    draw(at);
    cv.hidden = false;
    $('#dial-still').style.visibility = 'hidden';
    if (touched) show(Number(range.value));
    else if (still) show(27);
    else run(FULL, 7000);
  }).catch(() => {}); // 图没取全就留着第一张，滑杆和文字照常能用
}

/* ---------- 跟练录像：左边的步骤跟着走，点一下跳过去 ---------- */
const film = $('#film');
if (film) {
  const steps = [...document.querySelectorAll('[data-at]')];
  const mark = () => {
    const now = steps.findLast((b) => film.currentTime >= Number(b.dataset.at) - 0.05);
    steps.forEach((b) => b.setAttribute('aria-current', String(b === now)));
  };
  film.addEventListener('timeupdate', mark);
  film.addEventListener('seeked', mark);
  steps.forEach((b) => b.addEventListener('click', () => {
    film.currentTime = Number(b.dataset.at) + 0.02;
    film.play().catch(() => {});
  }));
  if (still) film.controls = true;
  else new IntersectionObserver(([e]) => (e.isIntersecting ? film.play().catch(() => (film.controls = true)) : film.pause()), { threshold: 0.25 }).observe(film);
}

/* ---------- 按部位挑动作 ---------- */
const chips = $('#parts');
if (chips && typeof PARTS !== 'undefined') {
  const el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  const pick = (p) => {
    [...chips.children].forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === p.zh)));
    const img = $('#move-img');
    img.src = `img/move/${p.demo}.webp`;
    img.alt = `木偶在示范「${p.name}」`;
    $('#move-name').textContent = p.name;
    $('#move-meta').textContent = `${p.sec} 秒，${p.pos}做`;
    $('#move-cue').replaceChildren(...p.cue.map((t) => el('li', t)));
    $('#move-count').textContent = `练${p.zh}的动作还有 ${p.more.length} 个`;
    $('#move-list').textContent = p.more.join('、');
  };
  chips.replaceChildren(...PARTS.map((p) => {
    const b = el('button', p.zh);
    b.type = 'button';
    b.addEventListener('click', () => pick(p));
    return b;
  }));
  pick(PARTS.find((p) => p.zh === '后背'));
}

/* ---------- 下载：点完说一声接下来会遇到什么 ---------- */
document.querySelectorAll('a[data-get]').forEach((a) =>
  a.addEventListener('click', () => {
    const win = a.dataset.get === 'win';
    document.querySelectorAll('.after-get').forEach((p) => {
      p.replaceChildren(
        win ? '开始下载 Windows 版。安装时系统可能会拦一下，' : '开始下载安卓版。安装时手机会问要不要允许，',
        Object.assign(document.createElement('a'), { href: win ? '#win' : '#android', textContent: '看看怎么装' }),
        '。',
      );
    });
  }),
);
if (/Android/i.test(navigator.userAgent)) $('.hero .btns')?.prepend($('.hero a[data-get="android"]'));

/* ---------- 意见反馈 ---------- */
const fb = $('#fb');
if (fb) {
  const mail = fb.dataset.mail.trim();
  const say = (t) => ($('#fb-status').textContent = t);
  const text = () => {
    const d = new FormData(fb);
    const model = d.get('model').trim();
    return [`类型：${d.get('kind')}`, `版本：久做 ${d.get('device') === '安卓版' ? '0.1.2' : '0.1.1'}，${d.get('device')}`, ...(model ? [`系统或机型：${model}`] : []), '', d.get('body').trim()].join('\n');
  };
  const ready = () => {
    if (fb.elements.body.value.trim()) return true;
    say('先写两句，再发出来。');
    fb.elements.body.focus();
    return false;
  };
  const copy = async (t) => {
    try {
      await navigator.clipboard.writeText(t);
      return true;
    } catch {
      return false;
    }
  };
  document.querySelectorAll('[data-has-mail]').forEach((n) => (n.hidden = !mail));
  document.querySelectorAll('[data-no-mail]').forEach((n) => (n.hidden = Boolean(mail)));
  if (mail) $('#fb-mail').textContent = mail;
  else $('#fb-copy').className = 'btn solid';

  fb.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!mail || !ready()) return;
    const t = text();
    const url = (body) => `mailto:${mail}?subject=${encodeURIComponent('久做反馈')}&body=${encodeURIComponent(body)}`;
    // 中文编码后很长，超过约 2000 个字符有的邮件软件打不开，改成复制后粘贴
    if (url(t).length < 1900) location.href = url(t);
    else if (await copy(t)) location.href = url('（反馈已经复制好了，请粘贴在这里）');
    else return say('内容太长，没法直接带进邮件。请手动复制后发送。');
    say('正在打开邮件软件。没反应的话，点「复制内容」，自己发到上面的邮箱。');
  });
  $('#fb-copy').addEventListener('click', async () => {
    if (!ready()) return;
    say((await copy(text())) ? '复制好了。' : '浏览器没让复制，请手动选中文字复制。');
  });
  $('#fb-addr')?.addEventListener('click', async () => say((await copy(mail)) ? '邮箱地址复制好了。' : '浏览器没让复制，请手动选中地址复制。'));
}

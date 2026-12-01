/* efeito: mosaico-de-pixels */
/*
 * O mosaico de pixels azuis da HeptaCore, desenhado em código num <canvas>.
 * Um fundo suave de quadrados em azuis bem claros (o canto de 13% do logo) e, por cima, o fluxo que
 * se junta: sete correntes de pixels (Hepta quer dizer sete) entram espalhadas pela esquerda, se encontram no centro (atrás
 * do card) e saem pela direita em três faixas paralelas, organizadas. Um pulso claro corre pelas
 * correntes de tempos em tempos, como um pedido andando sozinho.
 *
 * Como usar no HTML:
 *   <div class="mosaico" data-mosaico></div>
 *   Opcionais:
 *     data-celula="22"   o lado do quadrado, em px
 *     data-semente="7"   muda o desenho do fundo
 *     data-forma="fluxo" desenha as correntes (sem o atributo, só o fundo)
 *     data-anima         o fundo anda devagar e o pulso corre pelas correntes
 *   No hover (só com mouse), os quadrados perto do cursor se espalham e voltam com uma mola quando ele sai.
 *   A variável --fluxo-x do CSS (em %, padrão 50) muda o ponto em que as correntes se juntam.
 * Sem JavaScript, o elemento mostra o degradê do CSS (.mosaico). Com prefers-reduced-motion, nada se mexe.
 */
(() => {
  // a escala do azul da marca, do azul-50 ao azul-500 (design-system/tokens.css); o mosaico não chega no azul-600
  const CORES = ['#F3F7FF', '#E8EEFF', '#D0DEFF', '#ABC3FF', '#789CFF', '#4971FE'];
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

  function monta(el) {
    const celula = +el.dataset.celula || 22;
    const semente = +el.dataset.semente || 7;
    const temFluxo = el.dataset.forma === 'fluxo';
    const anima = 'anima' in el.dataset && !reduzido;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    el.prepend(canvas);
    const g = canvas.getContext('2d');

    const ondas = [0, 1, 2].map(i => ({ f: 0.6 + hash(i, 1, semente) * 1.6, fase: hash(i, 2, semente) * 6.28, a: 0.5 + hash(i, 3, semente) * 0.5, v: (hash(i, 4, semente) - 0.5) * 0.2 }));
    const soma = ondas.reduce((s, o) => s + o.a, 0);
    let L = 0, A = 0, t = 0, visivel = false, ultimo = 0;
    let celulas = []; // por quadrado: a distância até a corrente mais perto, qual corrente e em que ponto dela

    // o fundo: faixas bem claras, do azul-50 ao azul-200
    function fundo(x, y) {
      let v = 0;
      for (const o of ondas) v += o.a * Math.sin(x * o.f * 6.28 + o.fase + t * o.v + Math.sin(y * 1.6 + o.fase) * 0.35);
      v = (v / soma + 1) / 2;
      return Math.min(1.6, Math.max(0, v * 1.3 + Math.abs(x - 0.5) * 0.4 - 0.2));
    }

    // as correntes, em pontos de 0 a 1: sete entram (Hepta) e se juntam no centro, três saem paralelas
    function correntes(cx) {
      const entradas = [0.06, 0.2, 0.35, 0.5, 0.65, 0.8, 0.94].map((y0, k) => {
        const p = [];
        for (let s = 0; s <= 80; s++) {
          const u = s / 80, x = u * cx;
          const y = y0 + (0.5 - y0) * (u * u * (3 - 2 * u)); // desce ou sobe suave até o centro
          p.push([x, y + Math.sin(u * 7 + k) * 0.012 * (1 - u)]);
        }
        return p;
      });
      const saidas = [0.3, 0.5, 0.7].map(y1 => {
        const p = [];
        for (let s = 0; s <= 60; s++) {
          const u = s / 60, x = cx + u * (1 - cx);
          const abre = Math.min(1, u * 1.6); // sai do centro e abre nas três faixas
          p.push([x, 0.5 + (y1 - 0.5) * (abre * abre * (3 - 2 * abre))]);
        }
        return p;
      });
      return [...entradas, ...saidas];
    }

    function quadrado(x, y, lado, cor) {
      g.fillStyle = cor; g.beginPath(); g.roundRect(x + 1, y + 1, lado - 2, lado - 2, lado * 0.133); g.fill();
    }

    function desenha(agora) {
      g.fillStyle = CORES[0]; g.fillRect(0, 0, L, A);
      const max = CORES.length - 1;
      const seg = agora / 1000;
      for (const c of celulas) {
        let pos = fundo(c.cx / L, c.cy / A);
        if (c.d < 0.95) {
          // a corrente: mais forte no meio dela (até o azul-300 e o 400), apagando nas bordas
          const forca = Math.max(0, 1 - c.d / 0.95);
          pos = Math.max(pos, 1.8 + forca * 1.6 + c.ruido * 0.4);
          // o pulso: um trecho claro que percorre cada corrente, cada uma no seu tempo
          if (anima) {
            const fase = (seg * 0.22 + c.atraso) % 1.6;
            const perto = Math.max(0, 1 - Math.abs(c.u - fase) / 0.06);
            pos += perto * forca * 1.4;
          }
        }
        const base = Math.floor(pos), frac = pos - base;
        if (frac > 0.3 && frac < 0.7 && c.ruido > 0.35) {
          const m = c.lado / 2;
          [[0, 0], [m, 0], [0, m], [m, m]].forEach(([dx, dy], k) => {
            const tom = hash(c.i * 2 + (k & 1), c.j * 2 + (k >> 1), semente + 1) < frac ? base + 1 : base;
            quadrado(c.x + dx + c.ox * (1.05 + k * 0.05), c.y + dy + c.oy * (1.05 + k * 0.05), m, CORES[Math.min(tom, max)]);
          });
        } else {
          quadrado(c.x + c.ox, c.y + c.oy, c.lado, CORES[Math.min(max, Math.round(pos))]);
        }
      }
    }

    function medida() {
      const r = el.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      L = r.width; A = r.height;
      canvas.width = Math.round(L * dpr); canvas.height = Math.round(A * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      // a distância de cada quadrado até a corrente mais perto é calculada uma vez, aqui
      const cx = (+getComputedStyle(el).getPropertyValue('--fluxo-x') || 50) / 100;
      const linhas = temFluxo ? correntes(cx).map(p => p.map(([x, y]) => [x * L, y * A])) : [];
      celulas = [];
      for (let j = 0, y = 0; y < A; y += celula, j++) {
        for (let i = 0, x = 0; x < L; x += celula, i++) {
          const px = x + celula / 2, py = y + celula / 2;
          let d = 99, u = 0, qual = 0;
          linhas.forEach((p, k) => p.forEach(([lx, ly], s) => { const dd = Math.hypot(px - lx, py - ly) / celula; if (dd < d) { d = dd; u = k < 7 ? (s / 80) * 0.5 : 0.5 + (s / 60) * 0.5; qual = k; } }));
          celulas.push({ x, y, i, j, cx: px, cy: py, lado: celula, d, u, atraso: hash(qual, 9, semente) * 1.6, ruido: hash(i, j, semente), ox: 0, oy: 0 });
        }
      }
      desenha(performance.now());
    }

    // o hover: os quadrados perto do mouse se espalham, fugindo dele, e voltam com uma mola quando ele sai
    const RAIO = 190, FORCA = 16; // suave: os quadrados se afastam pouco, numa área larga
    let mouse = null, mexendo = false;
    function espalha() {
      let ativo = false;
      for (const c of celulas) {
        let alvoX = 0, alvoY = 0;
        if (mouse) {
          const dx = c.cx - mouse.x, dy = c.cy - mouse.y, d = Math.hypot(dx, dy);
          if (d < RAIO && d > 0.1) {
            const k = (0.5 - 0.5 * Math.cos(Math.PI * (1 - d / RAIO))) * FORCA * (0.8 + c.ruido * 0.4); // cada quadrado foge um pouco diferente
            alvoX = (dx / d) * k; alvoY = (dy / d) * k;
          }
        }
        c.ox += (alvoX - c.ox) * 0.07; c.oy += (alvoY - c.oy) * 0.07; // a mola lenta: vai e volta devagar
        if (Math.abs(c.ox) > 0.05 || Math.abs(c.oy) > 0.05 || alvoX || alvoY) ativo = true; else { c.ox = 0; c.oy = 0; }
      }
      return ativo;
    }

    // o fundo anda a uns 12 quadros por segundo; com o mouse em cima, o desenho vai a 60, para o espalhar ficar macio
    function quadro(agora) {
      if (!visivel && !mexendo) return;
      if (hover) mexendo = espalha();
      if (mexendo || (anima && agora - ultimo > 80)) { t = agora / 1000; ultimo = agora; desenha(agora); }
      if (visivel || mexendo) requestAnimationFrame(quadro); else mexendo = false;
    }

    new ResizeObserver(medida).observe(el);
    if (anima) new IntersectionObserver(([e]) => { const antes = visivel; visivel = e.isIntersecting; if (visivel && !antes) requestAnimationFrame(quadro); }).observe(el);

    // o hover vale só com mouse (no toque não existe) e sem o movimento reduzido. Ele escuta o painel inteiro,
    // porque o card fica por cima do mosaico.
    const hover = !reduzido && matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (hover) {
      const alvo = el.parentElement || el;
      const comeca = () => { if (!mexendo) { mexendo = true; requestAnimationFrame(quadro); } };
      alvo.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; comeca(); });
      alvo.addEventListener('pointerleave', () => { mouse = null; comeca(); });
    }
  }

  document.querySelectorAll('[data-mosaico]').forEach(monta);
})();
/* fim do efeito: mosaico-de-pixels */

/* efeito: retrato-em-mosaico */
/*
 * O retrato de uma pessoa em mosaico, nos 11 azuis da marca: cada célula da grade vira um quadrado
 * (o canto de 13% do logo) num tom que vai do azul-950 ao azul-50, conforme a luz daquele ponto da foto.
 * Os tons já vêm prontos no atributo data-retrato (um caractere de 0 a a por célula, linha por linha),
 * gerados uma vez a partir da foto. Assim o script não lê os pixels da imagem e funciona abrindo o
 * site com dois cliques.
 *
 * Como usar no HTML:
 *   <figure class="retrato" data-retrato="0123..." data-colunas="48" data-linhas="60">
 *     <img src="img/cofundador-victor.webp" alt="Victor, cofundador da HeptaCore" width="320" height="400" loading="lazy">
 *   </figure>
 * Ao entrar na tela, os pixels se juntam e formam a pessoa. No hover (só com mouse), eles se espalham
 * de leve e voltam. Sem JavaScript, a foto aparece num duotom azul feito no CSS (.retrato img).
 * Com prefers-reduced-motion, o retrato aparece pronto e não se mexe.
 */
(() => {
  const TONS = ['#060F34', '#0C1954', '#122378', '#182C9F', '#1E2AD6', '#4971FE', '#789CFF', '#ABC3FF', '#D0DEFF', '#E8EEFF', '#F3F7FF'];
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const comMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const suave = t => t * t * (3 - 2 * t);

  function monta(el) {
    const niveis = el.dataset.retrato;
    const C = +el.dataset.colunas || 48, Li = +el.dataset.linhas || 60;
    if (!niveis || niveis.length < C * Li) return;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    el.append(canvas);
    el.classList.add('retrato--pronto');
    const g = canvas.getContext('2d');
    const celulas = [];
    for (let j = 0; j < Li; j++) for (let i = 0; i < C; i++) celulas.push({ i, j, tom: parseInt(niveis[j * C + i], 36), atraso: hash(i, j) * 0.9 + (j / Li) * 0.5, ox: 0, oy: 0 });
    let L = 0, A = 0, lado = 0, inicio = reduzido ? -1e9 : null, mouse = null, rodando = false;

    function desenha(agora) {
      g.clearRect(0, 0, L, A);
      const tempo = inicio === null ? 0 : (agora - inicio) / 1000;
      for (const c of celulas) {
        const p = reduzido ? 1 : suave(Math.min(1, Math.max(0, (tempo - c.atraso) / 0.45)));
        if (p <= 0) continue;
        const x = c.i * lado + c.ox, y = c.j * lado + c.oy, s = (lado - 1) * (0.4 + 0.6 * p);
        g.globalAlpha = p;
        g.fillStyle = TONS[c.tom];
        g.beginPath(); g.roundRect(x + (lado - s) / 2, y + (lado - s) / 2, s, s, s * 0.133); g.fill();
      }
      g.globalAlpha = 1;
      return tempo < 1.6;
    }

    function espalha() {
      let ativo = false;
      for (const c of celulas) {
        let ax = 0, ay = 0;
        if (mouse) {
          const dx = (c.i + 0.5) * lado - mouse.x, dy = (c.j + 0.5) * lado - mouse.y, d = Math.hypot(dx, dy), R = lado * 9;
          if (d < R && d > 0.1) { const k = (0.5 - 0.5 * Math.cos(Math.PI * (1 - d / R))) * lado * 1.6; ax = dx / d * k; ay = dy / d * k; }
        }
        c.ox += (ax - c.ox) * 0.08; c.oy += (ay - c.oy) * 0.08;
        if (Math.abs(c.ox) > 0.05 || Math.abs(c.oy) > 0.05 || ax || ay) ativo = true; else { c.ox = 0; c.oy = 0; }
      }
      return ativo;
    }

    function quadro(agora) {
      const entrando = desenha(agora);
      const mexendo = comMouse && !reduzido ? espalha() : false;
      if (entrando || mexendo) requestAnimationFrame(quadro); else rodando = false;
    }
    const roda = () => { if (!rodando) { rodando = true; requestAnimationFrame(quadro); } };

    function medida() {
      const r = el.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      L = r.width; A = r.height; lado = L / C;
      canvas.width = Math.round(L * dpr); canvas.height = Math.round(A * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      desenha(performance.now());
    }
    new ResizeObserver(medida).observe(el);
    // os pixels se juntam quando o retrato entra na tela, uma vez
    if (!reduzido) new IntersectionObserver(([e], io) => { if (e.isIntersecting) { inicio = performance.now(); roda(); io.disconnect(); } }, { threshold: 0.3 }).observe(el);
    if (comMouse && !reduzido) {
      el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; roda(); });
      el.addEventListener('pointerleave', () => { mouse = null; roda(); });
    }
  }

  document.querySelectorAll('[data-retrato]').forEach(monta);
})();
/* fim do efeito: retrato-em-mosaico */
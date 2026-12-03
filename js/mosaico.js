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
 *     data-estilo="caracteres"  o campo de caracteres (decisão do usuário, 02/12/2026, no estilo dos campos ASCII da
 *                        Firecrawl): o mesmo fluxo, desenhado com os caracteres da rampa . : - = + * x X # em Space Mono.
 *                        Cada ponto troca de caractere a cada 110 ms (o ritmo medido na referência), o fundo fica
 *                        ralo e as correntes ficam densas. Aqui o data-celula é o tamanho da letra (padrão 12px).
 *                        O campo é desenhado a uns 30 quadros por segundo, com o fluxo andando contínuo, e cada
 *                        caractere troca com uma transição de 180 ms (o antigo some enquanto o novo aparece).
 *     data-forma="ondas" sem as correntes: só as ondas de caracteres, para o fundo de um painel
 *     data-cores="sobre-azul"  os caracteres em azul-claro transparente, sem fundo, para ficar sobre o painel azul
 *     data-vazio="esquerda" ou "direita"  o campo fica mais ralo desse lado, onde fica o texto
 *     data-continuo      a onda é medida pela posição na página, e não pelo topo do elemento: dois campos vizinhos
 *                        (com a mesma data-semente) formam uma onda só, sem emenda na divisa entre as seções
 *   No hover (só com mouse), os quadrados perto do cursor se espalham e voltam com uma mola quando ele sai.
 *   A variável --fluxo-x do CSS (em %, padrão 50) muda o ponto em que as correntes se juntam.
 * Sem JavaScript, o elemento mostra o degradê do CSS (.mosaico). Com prefers-reduced-motion, nada se mexe.
 */
(() => {
  // a escala do azul da marca, do azul-50 ao azul-500 (design-system/tokens.css); o mosaico não chega no azul-600
  const CORES = ['#F3F7FF', '#E8EEFF', '#D0DEFF', '#ABC3FF', '#789CFF', '#4971FE'];
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

  // o campo de caracteres: a rampa do mais leve ao mais denso, e o ritmo da troca medido na Firecrawl
  const RAMPA = ' .:-=+*xX#';
  const TROCA = 110;

  function monta(el) {
    const caracteres = el.dataset.estilo === 'caracteres';
    const letra = caracteres ? (+el.dataset.celula || 12) : 0;
    const celula = caracteres ? 22 : (+el.dataset.celula || 22); // no campo de caracteres, a largura das correntes continua a mesma do mosaico
    const passoX = caracteres ? Math.round(letra * 0.62) : celula;
    const passoY = caracteres ? Math.round(letra * 1.18) : celula;
    const fonteMono = (getComputedStyle(document.documentElement).getPropertyValue('--fonte-mono').trim() || '"Space Mono", monospace');
    const semente = +el.dataset.semente || 7;
    const temFluxo = el.dataset.forma === 'fluxo';
    const ondasSo = el.dataset.forma === 'ondas';
    const sobreAzul = el.dataset.cores === 'sobre-azul';
    const vazio = el.dataset.vazio || '';
    const continuo = 'continuo' in el.dataset;
    let topoNaPagina = 0;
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

    // o campo de caracteres: o mesmo valor de cada ponto vira um caractere da rampa e um azul da escala.
    // Cada ponto guarda o caractere de agora e o anterior: quando ele muda, o anterior some e o novo aparece em 180 ms.
    const FUNDE = 180;
    function desenhaCaracteres(agora) {
      if (sobreAzul) g.clearRect(0, 0, L, A); else { g.fillStyle = CORES[0]; g.fillRect(0, 0, L, A); }
      g.font = `${letra}px ${fonteMono}`; g.textBaseline = 'top';
      const seg = agora / 1000;
      const tique = anima ? Math.floor(agora / TROCA) : 0;
      const topo = RAMPA.length - 1;
      for (const c of celulas) {
        const x = c.cx / L, y = c.cy / A;
        // no campo contínuo, a altura é a da página (em telas de 700px), e a onda passa de uma seção para a outra sem emenda
        let pos = fundo(x, continuo ? (topoNaPagina + c.cy) / 700 : y);
        let forca = 0;
        if (ondasSo) pos = pos * 2.1 + 0.15;
        if (c.d < 0.95) {
          forca = Math.max(0, 1 - c.d / 0.95);
          pos = Math.max(pos, 1.8 + forca * 1.6 + c.ruido * 0.4);
          if (anima) {
            const fase = (seg * 0.22 + c.atraso) % 1.6;
            pos += Math.max(0, 1 - Math.abs(c.u - fase) / 0.06) * forca * 1.4;
          }
        }
        // o lado do texto fica mais ralo
        let fator = 1;
        if (vazio === 'esquerda') fator = 0.18 + 0.82 * Math.min(1, Math.max(0, (x - 0.42) / 0.2));
        else if (vazio === 'direita') fator = 0.18 + 0.82 * Math.min(1, Math.max(0, (0.58 - x) / 0.2));
        // o fundo fica ralo: só parte dos pontos mostra um caractere, sorteada a cada troca
        const pisca = continuo ? hash(c.i, Math.round((topoNaPagina + c.y) / passoY), semente + tique) : hash(c.i, c.j, semente + tique);
        let alvo = 0;
        const rareia = ondasSo ? 0.16 : 0.32; // nas ondas do fundo, bem menos pontos acesos
        if (!(forca === 0 && pisca > pos * rareia * fator)) {
          // a textura fica leve, como na referência: as correntes misturam + * x e só o miolo e o pulso chegam no X e no #
          alvo = Math.min(topo, Math.max(1, Math.round((pos / 4.6) * topo + (pisca - 0.5) * 2.4)));
          if (ondasSo) alvo = Math.min(5, alvo); // o fundo usa só os caracteres leves: . : - = +
        }
        if (c.ch === undefined) { c.ch = alvo; c.ant = 0; c.t0 = -1e9; }
        if (alvo !== c.ch) { c.ant = c.ch; c.ch = alvo; c.t0 = agora; }
        const k = anima ? Math.min(1, (agora - c.t0) / FUNDE) : 1;
        const pinta = (n, alfa) => {
          if (!n || alfa <= 0.02) return;
          if (sobreAzul) { g.globalAlpha = alfa * (0.14 + 0.26 * (n / 5)); g.fillStyle = '#D0DEFF'; }
          else { g.globalAlpha = alfa; g.fillStyle = CORES[Math.min(CORES.length - 1, 2 + Math.floor((n / topo) * 3.4))]; }
          g.fillText(RAMPA[n], c.x + c.ox, c.y + c.oy);
        };
        if (k < 1) pinta(c.ant, 1 - k);
        pinta(c.ch, k);
      }
      g.globalAlpha = 1;
    }

    function desenha(agora) {
      if (caracteres) return desenhaCaracteres(agora);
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
      topoNaPagina = r.top + window.scrollY;
      canvas.width = Math.round(L * dpr); canvas.height = Math.round(A * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      // a distância de cada quadrado até a corrente mais perto é calculada uma vez, aqui
      const cx = (+getComputedStyle(el).getPropertyValue('--fluxo-x') || 50) / 100;
      const linhas = temFluxo ? correntes(cx).map(p => p.map(([x, y]) => [x * L, y * A])) : [];
      celulas = [];
      for (let j = 0, y = 0; y < A; y += passoY, j++) {
        for (let i = 0, x = 0; x < L; x += passoX, i++) {
          const px = x + passoX / 2, py = y + passoY / 2;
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

    // o mosaico de quadrados anda a uns 12 quadros por segundo; o campo de caracteres, a uns 30, para o fluxo andar
    // contínuo e a troca dos caracteres ficar macia; com o mouse em cima, o desenho vai a 60
    const INTERVALO = caracteres ? 33 : 80;
    function quadro(agora) {
      if (!visivel && !mexendo) return;
      if (hover) mexendo = espalha();
      if (mexendo || (anima && agora - ultimo > INTERVALO)) { t = (agora / 1000) * (ondasSo ? 3 : 1); ultimo = agora; desenha(agora); }
      if (visivel || mexendo) requestAnimationFrame(quadro); else mexendo = false;
    }

    new ResizeObserver(medida).observe(el);
    // a letra do campo de caracteres é a Space Mono: desenha de novo quando a fonte terminar de carregar
    if (caracteres && document.fonts) document.fonts.ready.then(() => desenha(performance.now()));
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
 *
 * data-estilo="caracteres" (decisão do usuário, 02/12/2026, no estilo dos campos ASCII da Firecrawl): o retrato vira
 * um campo de caracteres em Space Mono. A grade é lida com o dobro de colunas, para a letra ficar na proporção certa,
 * e cada ponto vira um caractere da rampa . : + * x o X % #, mais denso onde a foto é escura, nos azuis da marca
 * (sem os traços - e =, que formavam listras no rosto).
 * Ao entrar na tela, os caracteres embaralham e assentam formando a pessoa; depois, poucos pontos trocam de caractere
 * a cada 110 ms, só o bastante para o retrato parecer vivo. Com o movimento reduzido, ele aparece pronto e parado.
 */
(() => {
  const TONS = ['#060F34', '#0C1954', '#122378', '#182C9F', '#1E2AD6', '#4971FE', '#789CFF', '#ABC3FF', '#D0DEFF', '#E8EEFF', '#F3F7FF'];
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const comMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const suave = t => t * t * (3 - 2 * t);

  // no retrato, a rampa fica sem os traços horizontais (- e =), que formavam listras no rosto
  const RAMPA = ' .:+*xoX%#';
  const TROCA = 110;

  function monta(el) {
    const niveis = el.dataset.retrato;
    const C = +el.dataset.colunas || 48, Li = +el.dataset.linhas || 60;
    if (!niveis || niveis.length < C * Li) return;
    if (el.dataset.estilo === 'caracteres') return montaCaracteres(el, niveis, C, Li);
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

  // o retrato em caracteres
  function montaCaracteres(el, niveis, C, Li) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    el.append(canvas);
    el.classList.add('retrato--pronto', 'retrato--caracteres');
    const g = canvas.getContext('2d');
    const fonteMono = (getComputedStyle(document.documentElement).getPropertyValue('--fonte-mono').trim() || '"Space Mono", monospace');
    const tom = (i, j) => parseInt(niveis[j * C + Math.min(C - 1, Math.max(0, i))], 36);
    // a grade fina (gerada com ferramentas/retrato/tons.mjs, 96 × 60) já vem na proporção da letra; a grade antiga,
    // de 48 colunas, é lida com o dobro de colunas, com o tom do meio entre as vizinhas
    const dobra = C < 80;
    const CC = dobra ? C * 2 : C;
    const celulas = [];
    for (let j = 0; j < Li; j++) for (let k = 0; k < CC; k++) {
      const i = dobra ? k >> 1 : k, t = dobra && (k & 1) ? (tom(i, j) + tom(i + 1, j)) / 2 : tom(i, j);
      const escuro = 1 - Math.pow(t / 10, 1.35); // 0 na luz, 1 na sombra; a curva puxa os tons do meio (a pele) para caracteres mais visíveis
      celulas.push({ k, j, t, nivel: Math.round(escuro * (RAMPA.length - 1)), atraso: hash(k, j) * 0.9 + (j / Li) * 0.5, ruido: hash(k + 7, j + 3), ox: 0, oy: 0, cx: 0, cy: 0 });
    }
    // o retrato em caracteres já aparece pronto, sem a montagem (pedido do usuário, 03/12/2026): a imagem por baixo já é o
    // retrato em caracteres, e a foto original nunca aparece
    let L = 0, A = 0, w = 0, h = 0, inicio = -1e9, mouse = null, rodando = false, visivel = false, ultimo = 0;

    function desenha(agora) {
      g.clearRect(0, 0, L, A);
      g.font = `${Math.round(h * 1.22)}px ${fonteMono}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const tempo = inicio === null ? 0 : (agora - inicio) / 1000;
      const tique = reduzido ? 0 : Math.floor(agora / TROCA);
      const topo = RAMPA.length - 1;
      // por baixo, a sombra da foto em tons claros: é ela que guarda os traços do rosto quando o caractere sozinho não dá conta
      for (const c of celulas) {
        const p = reduzido ? 1 : suave(Math.min(1, Math.max(0, (tempo - c.atraso) / 0.45)));
        if (p <= 0) continue;
        g.globalAlpha = p * 0.7;
        g.fillStyle = TONS[Math.min(10, Math.max(5, Math.round(c.t) + 4))];
        g.fillRect(c.cx - w / 2, c.cy - h / 2, w + 0.5, h + 0.5);
      }
      for (const c of celulas) {
        if (c.nivel === 0) continue;
        const p = reduzido ? 1 : suave(Math.min(1, Math.max(0, (tempo - c.atraso) / 0.45)));
        if (p <= 0) continue;
        let n = c.nivel;
        if (p < 1) n = 1 + Math.floor(hash(c.k + tique, c.j) * topo);           // entrando: embaralha antes de assentar
        else if (hash(c.k * 3 + tique, c.j) < 0.035) n = Math.min(topo, Math.max(1, n + (c.ruido < 0.5 ? -1 : 1))); // vivo: poucos pontos trocam
        // a troca é macia: o caractere anterior some enquanto o novo aparece, em 180 ms
        if (c.ch === undefined) { c.ch = n; c.ant = n; c.t0 = -1e9; }
        if (n !== c.ch) { c.ant = c.ch; c.ch = n; c.t0 = agora; }
        const k = reduzido ? 1 : Math.min(1, (agora - c.t0) / 180);
        // a cor acompanha o tom, mas nunca fica clara demais: a pele e as luzes ficam no azul-500 e no azul-400, e o rosto ganha volume
        g.fillStyle = TONS[Math.min(6, Math.max(0, Math.round(c.t * 0.62)))];
        if (k < 1) { g.globalAlpha = p * (1 - k); g.fillText(RAMPA[c.ant], c.cx + c.ox, c.cy + c.oy); }
        g.globalAlpha = p * k;
        g.fillText(RAMPA[c.ch], c.cx + c.ox, c.cy + c.oy);
      }
      g.globalAlpha = 1;
      return tempo < 1.6;
    }

    function espalha() {
      let ativo = false;
      for (const c of celulas) {
        let ax = 0, ay = 0;
        if (mouse) {
          const dx = c.cx - mouse.x, dy = c.cy - mouse.y, d = Math.hypot(dx, dy), R = h * 9;
          if (d < R && d > 0.1) { const f = (0.5 - 0.5 * Math.cos(Math.PI * (1 - d / R))) * h * 1.6; ax = dx / d * f; ay = dy / d * f; }
        }
        c.ox += (ax - c.ox) * 0.08; c.oy += (ay - c.oy) * 0.08;
        if (Math.abs(c.ox) > 0.05 || Math.abs(c.oy) > 0.05 || ax || ay) ativo = true; else { c.ox = 0; c.oy = 0; }
      }
      return ativo;
    }

    function quadro(agora) {
      const entrando = desenha(agora);
      const mexendo = comMouse && !reduzido ? espalha() : false;
      if (entrando || mexendo) { ultimo = agora; requestAnimationFrame(quadro); return; }
      if (visivel && !reduzido) { if (agora - ultimo >= 33) { ultimo = agora; desenha(agora); } requestAnimationFrame(quadro); return; }
      rodando = false;
    }
    const roda = () => { if (!rodando) { rodando = true; requestAnimationFrame(quadro); } };

    function medida() {
      const r = el.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      L = r.width; A = r.height; w = L / CC; h = A / Li;
      canvas.width = Math.round(L * dpr); canvas.height = Math.round(A * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const c of celulas) { c.cx = (c.k + 0.5) * w; c.cy = (c.j + 0.5) * h; }
      desenha(performance.now());
    }
    new ResizeObserver(medida).observe(el);
    if (document.fonts) document.fonts.ready.then(() => desenha(performance.now()));
    if (!reduzido) new IntersectionObserver(([e]) => {
      visivel = e.isIntersecting;
      if (visivel && inicio === null) inicio = performance.now();
      if (visivel) roda();
    }, { threshold: 0.3 }).observe(el);
    if (comMouse && !reduzido) {
      el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; roda(); });
      el.addEventListener('pointerleave', () => { mouse = null; roda(); });
    }
  }

  document.querySelectorAll('[data-retrato]').forEach(monta);
})();
/* fim do efeito: retrato-em-mosaico */
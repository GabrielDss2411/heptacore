/*
 * Comportamento do site · HeptaCore
 *
 * Primeiro vem o rastreamento, o destino do botão e o formulário. Depois, na área de
 * efeitos, entram os blocos do efeitos.md, começando pela base. O script encontra os
 * elementos por atributos data-, nunca por classes.
 */
(() => {
  // O destino do botão principal: o formulário do diagnóstico gratuito, com os parâmetros de campanha.
  const DESTINO = 'agendar.html';

  // [opcional] O endereço que recebe os formulários, num POST em JSON: '/api/formulario', o Worker
  // da planilha e do aviso por e-mail, ou o webhook da ferramenta de e-mail, do Make ou do n8n.
  // Enquanto estiver vazio, o formulário vai direto para a confirmação, em modo de teste, sem guardar nada.
  const FORM_ENDPOINT = '';
  const CONFIRMACAO_URL = 'obrigado.html';

  // Os parâmetros de campanha da URL seguem junto para o destino e para a confirmação
  const PARAMETROS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src', 'sck'];
  const campanha = () => {
    const atual = new URLSearchParams(location.search);
    const dados = {};
    PARAMETROS.forEach((p) => { if (atual.has(p)) dados[p] = atual.get(p); });
    return dados;
  };
  // Os endereços relativos partem da pasta do script.js (a raiz do site), para valer também nas páginas de subpastas, como site/artigos/
  const RAIZ = (document.currentScript && document.currentScript.src) || location.href;
  const comCampanha = (endereco) => {
    const url = new URL(endereco, RAIZ);
    Object.entries(campanha()).forEach(([p, v]) => url.searchParams.set(p, v));
    return url.toString();
  };

  // ---------------------------------------------------------- rastreamento

  // Os eventos vão para o dataLayer, e o Google Tag Manager repassa para o GA4 e o
  // pixel da Meta. A página não carrega nenhum código de rastreamento direto.
  window.dataLayer = window.dataLayer || [];
  const rastrear = (evento, dados = {}) => window.dataLayer.push({ event: evento, ...dados });

  // Botões com data-evento="destino" levam ao DESTINO, com os parâmetros de campanha
  document.querySelectorAll('[data-evento="destino"]').forEach((botao) => {
    if (!DESTINO) return;
    const url = new URL(comCampanha(DESTINO));
    // A porta de entrada (data-entrada="demanda") segue junto, para o formulário abrir com ela marcada
    if (botao.dataset.entrada) url.searchParams.set('entrada', botao.dataset.entrada);
    botao.href = url.toString();
  });
  // Todo elemento com data-evento registra o clique, com a seção de origem
  document.querySelectorAll('[data-evento]').forEach((el) => {
    el.addEventListener('click', () => rastrear(el.dataset.evento, { origem: el.dataset.origem }));
  });

  // ------------------------------------------------------------ formulário

  // <form data-form data-origem="agendar"> com os campos do diagnóstico, um elemento data-form-erro (escondido com
  // hidden) para a mensagem de erro e, fora do form, um elemento data-form-sucesso (escondido com hidden) com a
  // mensagem que aparece no lugar do formulário. Os dados vão em JSON para o FORM_ENDPOINT e nunca no endereço da página.
  // Sem o FORM_ENDPOINT, o envio fica em modo de teste: mostra a mensagem e não guarda nada.
  document.querySelectorAll('[data-form]').forEach((form) => {
    const erro = form.querySelector('[data-form-erro]');
    const sucesso = document.querySelector('[data-form-sucesso]');
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      form.setAttribute('data-enviando', '');
      if (erro) erro.hidden = true;
      const dados = {};
      new FormData(form).forEach((valor, chave) => { dados[chave] = dados[chave] ? [].concat(dados[chave], valor) : valor; });
      try {
        if (FORM_ENDPOINT) {
          const resposta = await fetch(FORM_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...dados, origem: form.dataset.origem, pagina: location.href.split('?')[0], ...campanha() }),
          });
          if (!resposta.ok) throw new Error('status ' + resposta.status);
        }
        rastrear('lead', { origem: form.dataset.origem });
        if (sucesso) {
          form.hidden = true;
          sucesso.hidden = false;
          sucesso.focus();
        } else {
          location.href = comCampanha(CONFIRMACAO_URL);
        }
      } catch {
        form.removeAttribute('data-enviando');
        if (erro) erro.hidden = false;
      }
    });
  });})();

/* ===== efeitos ===== */
/* efeito: base */
(() => {
  // A classe js liga o estado inicial dos efeitos. Com o script.js atrasado até a primeira interação,
  // ela entra agora, e a página apareceu pronta até aqui.
  document.documentElement.classList.add('js');
  // Se as bibliotecas de animação não carregarem, o conteúdo escondido para animar aparece mesmo
  // assim. Depois que as fontes carregam, as medidas da rolagem são refeitas.
  const aoCarregar = () => {
    if (!window.gsap) { document.documentElement.classList.remove('js'); return; }
    if (window.ScrollTrigger && document.fonts) document.fonts.ready.then(() => window.ScrollTrigger.refresh());
  };
  if (document.readyState === 'complete') aoCarregar(); else window.addEventListener('load', aoCarregar, { once: true });
  // Com mais de um efeito preso na página, as medidas da rolagem seguem a ordem da página, e não a ordem
  // em que os efeitos foram criados. Sem isso, um efeito preso mais abaixo é medido antes do espaço que o
  // de cima acrescenta, e prende antes da hora.
  if (window.ScrollTrigger) {
    window.ScrollTrigger.addEventListener('refreshInit', () => window.ScrollTrigger.sort((a, b) => {
      if (!a.trigger || !b.trigger || a.trigger === b.trigger) return 0;
      return a.trigger.compareDocumentPosition(b.trigger) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    }));
  }
  // Com os scripts atrasados, o que já está na tela fica no lugar: as entradas da primeira tela
  // terminam na hora, e só o que vem abaixo anima na rolagem. Isso acontece no quadro seguinte, depois
  // dos efeitos que esperam as fontes e antes de a tela ser desenhada.
  if (window.CriativiaAtrasado && window.gsap) {
    requestAnimationFrame(() => {
      const { gsap, ScrollTrigger } = window;
      if (ScrollTrigger) {
        ScrollTrigger.refresh();
        ScrollTrigger.getAll().forEach((st) => {
          if (st.vars.scrub || st.vars.pin || !st.trigger || st.progress > 0 || !st.vars.onEnter) return;
          const r = st.trigger.getBoundingClientRect();
          if (r.top < innerHeight && r.bottom > 0) st.vars.onEnter(st);
        });
      }
      for (let volta = 0; volta < 5; volta++) {
        const andando = gsap.globalTimeline.getChildren(false, true, true).filter((a) => !a.paused() && a.repeat() === 0 && a.progress() < 1);
        if (!andando.length) break;
        andando.forEach((a) => a.progress(1));
      }
    });
  }
})();
/* fim do efeito: base */

/* efeito: entrada-ao-rolar */
(() => {
  const { gsap, ScrollTrigger } = window;
  const blocos = document.querySelectorAll('[data-entra]');
  if (!gsap || !ScrollTrigger || !blocos.length) return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    ScrollTrigger.batch(blocos, {
      start: 'top 80%',
      onEnter: (lote) => gsap.fromTo(lote, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.8, ease: 'expo.out', stagger: 0.08, overwrite: true }),
      onLeaveBack: (lote) => gsap.to(lote, { opacity: 0, y: 14, duration: 0.3, ease: 'power1.in', stagger: 0.03, overwrite: true })
    });
  });
})();
/* fim do efeito: entrada-ao-rolar */

/* efeito: entrada-em-cascata */
(() => {
  const { gsap, ScrollTrigger } = window;
  const grupos = [...document.querySelectorAll('[data-cascata]')];
  if (!gsap || !ScrollTrigger || !grupos.length) return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    const entradas = grupos.map((grupo) => {
      const tl = gsap.timeline({ paused: true }).fromTo(grupo.children,
        { opacity: 0, y: 14, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.8, ease: 'expo.out', stagger: 0.07 });
      ScrollTrigger.create({
        trigger: grupo, start: 'top 80%',
        onEnter: () => tl.timeScale(1).play(),
        onLeaveBack: () => tl.timeScale(2.5).reverse()
      });
      return tl;
    });
    return () => entradas.forEach((tl) => tl.progress(1).kill());
  });
})();
/* fim do efeito: entrada-em-cascata */

/* efeito: mensagens-que-chegam */
(() => {
  const blocos = [...document.querySelectorAll('[data-conversa]')];
  if (!blocos.length) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const conversas = blocos.map((el) => {
    const msgs = [...el.querySelectorAll('[data-mensagem]')];
    // Os três pontos entram em cada mensagem recebida, no lugar onde o balão vai aparecer
    msgs.forEach((m) => {
      if (m.dataset.mensagem !== 'recebida') return;
      const pontos = document.createElement('span');
      pontos.className = 'mensagens__digitando';
      pontos.setAttribute('aria-hidden', 'true');
      pontos.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
      m.appendChild(pontos);
    });
    return { el, msgs, timers: [], tocou: false };
  });
  const chegaTudo = (c) => { c.tocou = true; c.msgs.forEach((m) => m.setAttribute('data-mensagem-estado', 'chegou')); };
  if (!('IntersectionObserver' in window)) { conversas.forEach(chegaTudo); return; }
  const depois = (c, ms, fn) => c.timers.push(setTimeout(fn, ms));
  const tocar = (c) => {
    if (c.tocou) return;
    c.tocou = true;
    let t = 250;
    c.msgs.forEach((m) => {
      const recebida = m.dataset.mensagem === 'recebida';
      // Os três pontos duram conforme o tamanho da mensagem, entre 0,7 e 1,6 segundo
      const espera = parseInt(m.dataset.mensagemEspera, 10) || (recebida ? Math.min(1600, Math.max(700, m.textContent.trim().length * 22)) : 550);
      if (recebida) depois(c, t, () => m.setAttribute('data-mensagem-estado', 'digitando'));
      t += espera;
      depois(c, t, () => m.setAttribute('data-mensagem-estado', 'chegou'));
      t += 300;
    });
  };
  const voltar = (c) => {
    c.timers.forEach(clearTimeout);
    c.timers = [];
    c.tocou = false;
    c.msgs.forEach((m) => m.removeAttribute('data-mensagem-estado'));
  };
  // Com os scripts atrasados até a primeira interação, a conversa que já está na tela aparece inteira
  const pular = new Set();
  if (window.CriativiaAtrasado) {
    conversas.forEach((c) => {
      const r = c.el.getBoundingClientRect();
      if (r.top >= innerHeight || r.bottom <= 0) return;
      c.el.setAttribute('data-mensagens-instante', '');
      chegaTudo(c);
      pular.add(c.el);
    });
    requestAnimationFrame(() => requestAnimationFrame(() => pular.forEach((el) => el.removeAttribute('data-mensagens-instante'))));
  }
  const porBloco = new Map(conversas.map((c) => [c.el, c]));
  // Toca quando a conversa passa de 80% da tela e volta ao começo quando ela desce desse ponto
  const ver = new IntersectionObserver((es) => es.forEach((e) => {
    const c = porBloco.get(e.target);
    if (pular.delete(e.target) && !e.isIntersecting) return;
    if (e.isIntersecting) tocar(c);
    else if (e.boundingClientRect.top > 0) voltar(c);
  }), { rootMargin: '0px 0px -20% 0px' });
  conversas.forEach((c) => ver.observe(c.el));
})();
/* fim do efeito: mensagens-que-chegam */

/* cabecalho: fixo no topo, com a cor da seção que passa embaixo dele */
(() => {
  const cabecalho = document.querySelector('[data-cabecalho]');
  if (!cabecalho) return;
  const azuis = [...document.querySelectorAll('.tema-azul')];
  const atualizar = () => {
    // no topo da página, sem fundo (aparece o hero); depois, a cor sólida da seção de baixo
    cabecalho.toggleAttribute('data-rolado', window.scrollY > 8);
    const linha = cabecalho.getBoundingClientRect().bottom;
    const sobreAzul = azuis.some((s) => { const r = s.getBoundingClientRect(); return r.top < linha && r.bottom > linha; });
    if (sobreAzul) cabecalho.setAttribute('data-fundo', 'azul'); else cabecalho.removeAttribute('data-fundo');
  };
  atualizar();
  addEventListener('scroll', atualizar, { passive: true });
  addEventListener('resize', atualizar);
})();
/* fim do cabecalho */

/* efeito: ilustracoes-vivas */
/*
 * As ilustrações vivas (efeito próprio do projeto, pedido do usuário em 02/12/2026, no estilo dos cards da Firecrawl):
 * os cards de interface e os gráficos se mexem sozinhos enquanto estão na tela, como um sistema trabalhando.
 * O ritmo vem da medição da referência (efeitos.md): a faixa de destaque passa em 1000 ms, linear; a linha entra
 * em 400 ms, desacelerando; o status assenta com a mola de 700 ms.
 *   data-viva="lista"    as linhas de um .ui__lista são processadas uma a uma, e o ciclo recomeça
 *   data-viva="conversa" a conversa de WhatsApp (data-conversa) se repete enquanto o card está na tela
 *   data-viva="numeros"  os números de um .ui__numeros contam do zero e depois sobem de vez em quando
 *   data-viva="barras"   as barras crescem do zero com os números contando, e um brilho atravessa de tempos em tempos
 *   data-viva="tarefas"  as caixinhas das tarefas marcam uma a uma
 *   data-viva="site"     as linhas do site de exemplo cintilam e o botão é clicado
 * Fora da tela, tudo para. Com prefers-reduced-motion, nada se mexe e tudo fica no estado final.
 */
(() => {
  const vivas = [...document.querySelectorAll('[data-viva]')];
  if (!vivas.length || matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const conta = (el, ate, ms) => {
    const de = 0, t0 = performance.now();
    const passo = (t) => { const k = Math.min(1, (t - t0) / ms); el.textContent = Math.round(de + (ate - de) * (1 - Math.pow(1 - k, 3))) + (el.dataset.vivaSufixo || ''); if (k < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  };
  const ciclos = {
    // as linhas são processadas uma a uma: a faixa passa, o status mostra os três pontos e depois assenta
    lista(el, depois) {
      const linhas = [...el.children];
      linhas.forEach((l) => l.setAttribute('data-viva-estado', 'espera'));
      linhas.forEach((l, i) => {
        depois(250 + i * 650, () => l.setAttribute('data-viva-estado', 'processando'));
        depois(250 + i * 650 + 900, () => l.setAttribute('data-viva-estado', 'pronto'));
      });
      return 250 + linhas.length * 650 + 3400;
    },
    // a conversa volta ao começo e chega de novo, com os três pontos nas mensagens recebidas
    conversa(el, depois) {
      const msgs = [...el.querySelectorAll('[data-mensagem]')];
      msgs.forEach((m) => m.removeAttribute('data-mensagem-estado'));
      let t = 400;
      msgs.forEach((m) => {
        const recebida = m.dataset.mensagem === 'recebida';
        const espera = parseInt(m.dataset.mensagemEspera, 10) || (recebida ? Math.min(1600, Math.max(700, m.textContent.trim().length * 22)) : 550);
        if (recebida) depois(t, () => m.setAttribute('data-mensagem-estado', 'digitando'));
        t += espera;
        depois(t, () => m.setAttribute('data-mensagem-estado', 'chegou'));
        t += 300;
      });
      return t + 4200;
    },
    // os números contam do zero; depois, de vez em quando, um pedido entra e outro sai
    numeros(el, depois) {
      const bs = [...el.querySelectorAll('b')];
      bs.forEach((b) => { b.dataset.vivaValor ??= b.textContent.trim(); conta(b, +b.dataset.vivaValor, 700); });
      [2200, 3800, 5400].forEach((t, k) => depois(t, () => {
        const b = bs[k % 2 === 0 ? 0 : bs.length - 1];
        b.textContent = +b.textContent + 1;
        b.setAttribute('data-viva-pulo', ''); depois(t + 420, () => b.removeAttribute('data-viva-pulo'));
      }));
      return 7000;
    },
    // as barras crescem do zero com o número contando; depois, um brilho atravessa cada barra
    barras(el, depois) {
      [...el.querySelectorAll('li')].forEach((li, i) => {
        const b = li.querySelector('b'), barra = li.querySelector('i');
        b.dataset.vivaValor ??= parseInt(b.textContent, 10); b.dataset.vivaSufixo = '%';
        barra.setAttribute('data-viva-estado', 'vazia');
        depois(120 + i * 180, () => { barra.setAttribute('data-viva-estado', 'cheia'); conta(b, +b.dataset.vivaValor, 900); });
        [2600, 6200].forEach((t) => depois(t + i * 220, () => { barra.setAttribute('data-viva-brilho', ''); depois(t + i * 220 + 1000, () => barra.removeAttribute('data-viva-brilho')); }));
      });
      return 9000;
    },
    // as caixinhas das tarefas marcam uma a uma, como trabalho repetido que volta todo dia
    tarefas(el, depois) {
      const caixas = [...el.querySelectorAll('li')];
      caixas.forEach((li) => li.removeAttribute('data-viva-estado'));
      caixas.forEach((li, i) => {
        depois(300 + i * 700, () => li.setAttribute('data-viva-estado', 'processando'));
        depois(300 + i * 700 + 1000, () => li.setAttribute('data-viva-estado', 'pronto'));
      });
      return 300 + caixas.length * 700 + 3000;
    },
    // o site de exemplo: as linhas cintilam como se carregassem, e o botão é clicado
    site(el, depois) {
      el.setAttribute('data-viva-estado', 'carregando');
      depois(1400, () => el.setAttribute('data-viva-estado', 'pronto'));
      depois(2600, () => el.setAttribute('data-viva-clique', ''));
      depois(3000, () => el.removeAttribute('data-viva-clique'));
      return 6000;
    },
  };
  const estado = new Map();
  const roda = (el) => {
    const s = estado.get(el);
    s.timers.forEach(clearTimeout); s.timers = [];
    const depois = (ms, fn) => s.timers.push(setTimeout(fn, ms));
    const dura = ciclos[el.dataset.viva](el, depois);
    depois(dura, () => roda(el));
  };
  const para = (el) => { const s = estado.get(el); s.timers.forEach(clearTimeout); s.timers = []; };
  vivas.forEach((el) => { if (ciclos[el.dataset.viva]) { estado.set(el, { timers: [] }); el.setAttribute('data-viva-ligada', ''); } });
  const olho = new IntersectionObserver((es) => es.forEach((e) => { if (!estado.has(e.target)) return; if (e.isIntersecting) roda(e.target); else para(e.target); }), { threshold: 0.35 });
  estado.forEach((_, el) => olho.observe(el));
})();
/* fim do efeito: ilustracoes-vivas */

/* efeito: perguntas-em-sanfona */
(() => {
  const CURVA = 'cubic-bezier(0.16, 1, 0.3, 1)';
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('[data-sanfona] details').forEach((item) => {
    const pergunta = item.querySelector('summary');
    const resposta = item.querySelector('[data-resposta]');
    if (!pergunta || !resposta) return;
    let anim = null;
    // A página muda de altura, então as medidas da rolagem são refeitas
    const fim = () => { anim = null; if (window.ScrollTrigger) window.ScrollTrigger.refresh(); };
    pergunta.addEventListener('click', (ev) => {
      if (reduzir.matches || !resposta.animate) return;
      ev.preventDefault();
      const fechar = item.open && !item.hasAttribute('data-fechando');
      const de = item.open ? resposta.offsetHeight : 0;
      if (anim) anim.cancel();
      if (fechar) {
        item.setAttribute('data-fechando', '');
        anim = resposta.animate([{ height: de + 'px' }, { height: '0px' }], { duration: 200, easing: CURVA });
        anim.onfinish = () => { item.open = false; item.removeAttribute('data-fechando'); fim(); };
      } else {
        item.removeAttribute('data-fechando');
        item.open = true;
        anim = resposta.animate([{ height: de + 'px' }, { height: resposta.offsetHeight + 'px' }], { duration: 240, easing: CURVA });
        anim.onfinish = fim;
      }
    });
  });
})();
/* fim do efeito: perguntas-em-sanfona */

/* efeito: validacao-de-formulario */
(() => {
  const formularios = document.querySelectorAll('form[data-form-valida]');
  if (!formularios.length) return;
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
  const ICONE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  let contador = 0;
  // A mensagem em português de cada tipo de erro. Cada campo pode trocar a dele com
  // data-form-valida-vazio, data-form-valida-formato e data-form-valida-curto.
  const mensagem = (c) => {
    const v = c.validity;
    const propria = (nome) => c.getAttribute('data-form-valida-' + nome);
    if (v.valueMissing) return propria('vazio') || (c.type === 'checkbox' ? 'Marque esta opção para continuar.' : c.tagName === 'SELECT' ? 'Escolha uma opção.' : 'Preencha este campo.');
    if (v.typeMismatch || v.patternMismatch) return propria('formato') || (c.type === 'email' ? 'Confira o e-mail, como nome@exemplo.com.br.' : 'Confira o formato deste campo.');
    if (v.tooShort) return propria('curto') || ('Escreva pelo menos ' + c.minLength + ' caracteres.');
    if (v.tooLong) return 'Escreva no máximo ' + c.maxLength + ' caracteres.';
    if (v.rangeUnderflow) return 'Use um valor a partir de ' + c.min + '.';
    if (v.rangeOverflow) return 'Use um valor até ' + c.max + '.';
    return c.validationMessage;
  };
  formularios.forEach((form) => {
    // Com o script, os balões do navegador dão lugar às mensagens embaixo de cada campo
    form.noValidate = true;
    const campos = [...form.elements].filter((c) => c.matches('input, select, textarea') && c.willValidate && !/^(hidden|submit|button|reset|image)$/.test(c.type));
    const estados = new Map();
    const validar = (campo) => {
      const { caixa, msg } = estados.get(campo);
      const texto = campo.validity.valid ? '' : mensagem(campo);
      if (msg.textContent !== texto) msg.textContent = texto;
      if (texto) campo.setAttribute('aria-invalid', 'true'); else campo.removeAttribute('aria-invalid');
      caixa.setAttribute('data-form-valida-estado', texto ? 'erro' : (campo.value ? 'ok' : 'vazio'));
      return !texto;
    };
    campos.forEach((campo) => {
      const caixa = campo.parentElement;
      let msg = caixa.querySelector('[data-form-valida-msg]');
      if (!msg) {
        msg = document.createElement('p');
        msg.className = 'form-valida__msg';
        msg.setAttribute('data-form-valida-msg', '');
        caixa.appendChild(msg);
      }
      if (!msg.id) msg.id = 'form-valida-msg-' + (++contador);
      msg.setAttribute('aria-live', 'polite');
      const ligados = (campo.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
      if (ligados.indexOf(msg.id) === -1) ligados.push(msg.id);
      campo.setAttribute('aria-describedby', ligados.join(' '));
      if (campo.type !== 'checkbox' && campo.type !== 'radio') {
        const ok = document.createElement('span');
        ok.className = 'form-valida__ok';
        ok.setAttribute('aria-hidden', 'true');
        ok.innerHTML = ICONE;
        campo.insertAdjacentElement('afterend', ok);
      }
      const estado = { tocado: false, mexeu: false, caixa, msg };
      estados.set(campo, estado);
      // Enquanto a pessoa digita pela primeira vez, nada aparece. Depois, a mensagem acompanha.
      campo.addEventListener('input', () => { estado.mexeu = true; if (estado.tocado) validar(campo); });
      campo.addEventListener('blur', () => { if (estado.mexeu && !estado.tocado) { estado.tocado = true; validar(campo); } });
      campo.addEventListener('change', () => {
        if (campo.type === 'checkbox' || campo.type === 'radio' || campo.tagName === 'SELECT') { estado.tocado = true; validar(campo); }
      });
    });
    // No envio, confere tudo. Se algo estiver errado, nada é enviado e o foco vai para o primeiro erro.
    form.addEventListener('submit', (e) => {
      let primeiro = null;
      campos.forEach((campo) => {
        estados.get(campo).tocado = true;
        if (!validar(campo) && !primeiro) primeiro = campo;
      });
      if (!primeiro) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      primeiro.focus();
      if (reduzir.matches) return;
      const caixa = estados.get(primeiro).caixa;
      caixa.removeAttribute('data-form-valida-treme');
      void caixa.offsetWidth;
      caixa.setAttribute('data-form-valida-treme', '');
    }, true);
  });
})();
/* fim do efeito: validacao-de-formulario */
/* ===== fim dos efeitos ===== */

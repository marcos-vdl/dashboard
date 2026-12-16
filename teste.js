// =============================================================
//  CORRIDA MALUCA — script comum a todas as páginas
//  Cada página diz quem ela é no <body>:
//    data-modo="corrida"  data-unidade="Goiânia"   (Goiânia, Imperatriz, Araguaína)
//    data-modo="podio"    data-unidade="Palmas"
//    data-modo="geral"                             (Visão geral)
//  A regra de pontos e a leitura da planilha são as mesmas de antes.
// =============================================================

const MESES  = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const META_CHEGADA    = 200;
const DIA_FECHAMENTO  = 26;            // o mês vai do dia 27 do mês anterior até o dia 26
const UNIDADES        = ['Goiânia', 'Palmas', 'Imperatriz', 'Araguaína'];
const INTERVALO_SYNC  = 5 * 60 * 1000;
const MAX_NA_PISTA    = 5;

const SHEET_ID = '1jDGvhbAbMg-RNN8LRbZEGYDyIAo81FB_scD9KR7BFWo';
const API_KEY  = 'AIzaSyC_NJvbuw7FDrI1oTfSejrHvnImz8f0uqA';

const CORES_UNIDADE = { 'Goiânia': '#2f6fe4', 'Palmas': '#f2a900', 'Imperatriz': '#12a150', 'Araguaína': '#e10600' };
const EQUIPES_PALMAS = [
    { id: 'VAREJO / FOOD',           nome: 'Varejo',     e: '🛒', cor: '#2f6fe4' },
    { id: 'AUTOCENTER / POSTO',      nome: 'Autocenter', e: '🔧', cor: '#e10600' },
    { id: 'ATACADO / DISTRIBUIDORA', nome: 'Atacado',    e: '📦', cor: '#f2a900' },
    { id: 'FARMA / AGRO',            nome: 'Farma',      e: '💊', cor: '#12a150' }
];
const PALETA = ['#e08a00', '#d6336c', '#7048e8', '#0ca5a5', '#e8590c', '#3b5bdb', '#2b8a3e', '#c2255c', '#1098ad', '#9c36b5', '#5c940d', '#d9480f', '#4263eb', '#a61e4d'];
// Só carros que aparecem em qualquer Windows (🛻 e 🛺 viram um quadrado em versões mais antigas).
const CARROS = ['🚕', '🚓', '🏎️', '🚙', '🚐', '🚚', '🚗', '🏍️', '🛵', '🚒', '🚑', '🚜'];
const TIPOS  = [['Interno (1 pt)', '#20a464', 1, 'i'], ['Meio período (5 pts)', '#f2a900', 5, 'm'], ['Dia inteiro (10 pts)', '#2f6fe4', 10, 'd']];
const NIVEIS = [['🥉 Bronze', 0], ['🥈 Prata', 1500], ['🥇 Ouro', 3000], ['💎 Diamante', 4500]];

let dadosGlobais        = [];
let pessoasCoresGlobais = {};
let currentTab          = '';
let charts              = [];

// =============================================================
//  UTILITÁRIOS
// =============================================================

function formatarNome(raw) {
    return raw.toLowerCase().split(' ').filter(Boolean).map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
}

function getPoints(qtdInterno, qtdMeio, qtdDia) {
    return (qtdInterno * 1) + (qtdMeio * 5) + (qtdDia * 10);
}

const $    = (id) => document.getElementById(id);
const esc  = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ddmm = (dt) => `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ler   = (k, padrao) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : padrao; } catch (_) { return padrao; } };
const salvar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* sem espaço: segue sem guardar */ } };

function limparCharts() {
    charts.forEach(c => { try { c.destroy(); } catch (_) {} });
    charts = [];
}
function novoChart(el, cfg) {
    if (!window.Chart || !el) return null;
    const c = new Chart(el, cfg);
    charts.push(c);
    return c;
}

// =============================================================
//  MÊS DO CICLO (regra do dia 26)
//  27/11 a 26/12 = dezembro; no dia 27/12 já é janeiro.
// =============================================================

function mesDoCiclo(dt) {
    const d      = new Date(dt.getFullYear(), dt.getMonth() + (dt.getDate() > DIA_FECHAMENTO ? 1 : 0), 1);
    const inicio = new Date(d.getFullYear(), d.getMonth() - 1, DIA_FECHAMENTO + 1);
    const fim    = new Date(d.getFullYear(), d.getMonth(), DIA_FECHAMENTO);
    const dias   = Math.round((fim - inicio) / 864e5) + 1;
    const hoje0  = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    const dia    = Math.max(1, Math.min(dias, Math.round((hoje0 - inicio) / 864e5) + 1));
    return { mes: d.getMonth(), ano: d.getFullYear(), inicio, fim, dias, dia };
}

// Ciclo do mês que a tela mostra. Se a planilha ainda não tem o mês novo,
// mostra o mês anterior como fechado.
function cicloDoMes(mes) {
    const atual = mesDoCiclo(new Date());
    if (mes === atual.mes) return { ...atual, fechado: false };
    let dt = new Date(atual.inicio.getFullYear(), atual.inicio.getMonth(), atual.inicio.getDate() - 1);
    for (let i = 0; i < 12; i++) {
        const c = mesDoCiclo(dt);
        if (c.mes === mes) return { ...c, dia: c.dias, fechado: true };
        dt = new Date(c.inicio.getFullYear(), c.inicio.getMonth(), c.inicio.getDate() - 1);
    }
    return { ...atual, fechado: false };
}
const dataDoDia = (c, n) => new Date(c.inicio.getFullYear(), c.inicio.getMonth(), c.inicio.getDate() + n - 1);

// =============================================================
//  LEITURA DA PLANILHA (igual a antes; só guarda também a data da coluna A, se houver)
// =============================================================

function lerData(v) {
    if (v === undefined || v === null || v === '') return null;
    if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(String(v))) {        // número de série do Sheets
        const n = Number(v);
        if (n > 30000 && n < 80000) return new Date(Math.round((n - 25569) * 864e5) + new Date().getTimezoneOffset() * 6e4);
        return null;
    }
    const s = String(v).trim();
    let m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(s);
    if (m) return new Date(+(m[3].length === 2 ? '20' + m[3] : m[3]), +m[2] - 1, +m[1]);
    m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    return null;
}

function parseAPIData(values, unidadeForcar) {
    if (!values || values.length <= 1) return [];

    return values.slice(1).map(row => {
        if (!row || row.length < 2) return null;

        const pessoaRaw = row[1]?.toString().trim().toUpperCase() || '';
        if (!pessoaRaw) return null;

        const unidade = unidadeForcar ||
            UNIDADES.find(u => u.toLowerCase() === (row[6]?.toString().trim().toLowerCase() || '')) ||
            UNIDADES[0];

        const equipe = unidadeForcar ? (row[6]?.toString().trim().toUpperCase() || '') : '';

        // Coluna C: data do período (ex: 26/12/2026) ou nome do mês (ex: Dez).
        // Data segue a regra do dia 26: até 26/12 é dezembro; 27/12 já é janeiro.
        const dataPeriodo = lerData(row[2]);
        let mesIndex, ano = null;
        if (dataPeriodo) {
            const c = mesDoCiclo(dataPeriodo);
            mesIndex = c.mes;
            ano = c.ano;
        } else {
            const mesRaw = (row[2] || '').toString().toLowerCase().trim();
            mesIndex = MESES.findIndex(m => mesRaw.includes(m.toLowerCase()));
            if (mesIndex === -1) mesIndex = mesDoCiclo(new Date()).mes;
        }

        const qtdInterno = Number(row[3]) || 0;
        const qtdMeio    = Number(row[4]) || 0;
        const qtdDia     = Number(row[5]) || 0;

        return {
            pessoa: pessoaRaw,
            mes: mesIndex,
            ano,
            unidade,
            equipe,
            data: lerData(row[0]),
            pontos: getPoints(qtdInterno, qtdMeio, qtdDia),
            qtdInterno,
            qtdMeio,
            qtdDia
        };
    }).filter(d => d && d.pessoa);
}

async function fetchAbaPlanilha(unidade) {
    const aba = unidade === 'Geral' ? 'TOTAL' : unidade;
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(aba)}!A1:G300?key=${API_KEY}`;
    const res  = await fetch(url);
    const json = await res.json();
    if (!json.values || json.values.length <= 1) return [];
    const dados = parseAPIData(json.values, unidade === 'Geral' ? null : unidade);
    // Só o ano mais recente da planilha (na virada do ano, janeiro novo não se mistura com o antigo).
    const anos = dados.map(d => d.ano).filter(a => a !== null);
    if (!anos.length) return dados;
    const anoAtual = Math.max(...anos);
    return dados.filter(d => d.ano === null || d.ano === anoAtual);
}

// Cor e carro pelo nome (não pela ordem da planilha), sem repetir dentro da unidade.
function atribuirCores(dados) {
    const porUnidade = {};
    dados.forEach(d => {
        porUnidade[d.unidade] = porUnidade[d.unidade] || new Map();
        if (!porUnidade[d.unidade].has(d.pessoa)) porUnidade[d.unidade].set(d.pessoa, d.equipe);
    });
    Object.entries(porUnidade).forEach(([unidade, mapa]) => {
        const usadasCor = new Set(), usadosCarro = new Set();
        [...mapa.keys()].sort().forEach(pessoa => {
            if (pessoasCoresGlobais[pessoa]) return;
            let k = hash(pessoa) % PALETA.length;
            for (let i = 0; i < PALETA.length && usadasCor.has(PALETA[k]); i++) k = (k + 1) % PALETA.length;
            let c = hash(pessoa + '*') % CARROS.length;
            for (let i = 0; i < CARROS.length && usadosCarro.has(CARROS[c]); i++) c = (c + 1) % CARROS.length;
            usadasCor.add(PALETA[k]); usadosCarro.add(CARROS[c]);
            pessoasCoresGlobais[pessoa] = { id: pessoa, cor: PALETA[k], emoji: CARROS[c], nome: formatarNome(pessoa), unidade, equipe: mapa.get(pessoa) };
        });
    });
}
const info = (p) => pessoasCoresGlobais[p] || { id: p, nome: formatarNome(p), emoji: '👤', cor: '#64748b', unidade: '', equipe: '' };

// =============================================================
//  CONTAS (as mesmas de antes)
// =============================================================

const getMesReferencia = (dados) => dados.length ? Math.max(...dados.map(d => d.mes)) : mesDoCiclo(new Date()).mes;
// Pontos por pessoa no mês (ou no ano, sem mês). Só entra quem tem linha no período.
function pontosPorPessoa(dados, mes) {
    const r = {};
    dados.filter(d => mes === undefined || d.mes === mes).forEach(d => { r[d.pessoa] = (r[d.pessoa] || 0) + d.pontos; });
    return r;
}
const somaTipo = (f) => f.reduce((s, d) => ({ i: s.i + d.qtdInterno, m: s.m + d.qtdMeio, d: s.d + d.qtdDia }), { i: 0, m: 0, d: 0 });
const ordenar  = (pts, n) => Object.entries(pts).map(([id, v]) => ({ id, pts: v })).sort((a, b) => b.pts - a.pts).slice(0, n || 9999);
const nivelDe  = (t) => {
    let k = 0;
    NIVEIS.forEach((n, i) => { if (t >= n[1]) k = i; });
    const prox = NIVEIS[k + 1];
    return { nome: NIVEIS[k][0], prox, pct: prox ? (t - NIVEIS[k][1]) / (prox[1] - NIVEIS[k][1]) * 100 : 100 };
};

// =============================================================
//  HISTÓRICO DIA A DIA (replay)
//  1) Se a coluna A tiver a data de cada linha, monta o mês inteiro por ela.
//  2) Senão, cada navegador guarda os pontos de cada dia em que o painel sincronizou.
// =============================================================

function historicoDiario(unidade, dados, mes, c) {
    const doMes  = dados.filter(d => d.mes === mes);
    const pessoas = [...new Set(doMes.map(d => d.pessoa))];
    const pts = {};
    pessoas.forEach(p => { pts[p] = Array(c.dia).fill(0); });

    if (doMes.length && doMes.every(d => d.data)) {
        doMes.forEach(d => {
            const dia = Math.max(1, Math.min(c.dia, Math.floor((d.data - c.inicio) / 864e5) + 1));
            for (let i = dia - 1; i < c.dia; i++) pts[d.pessoa][i] += d.pontos;
        });
        return { pts, fonte: 'datas', guardados: c.dia };
    }

    const chave = `corrida2:hist:${unidade}:${c.ano}-${mes}`;
    const guardado = ler(chave, {});
    if (!c.fechado) {
        guardado[c.dia] = pontosPorPessoa(dados, mes);
        salvar(chave, guardado);
    }
    const final = pontosPorPessoa(dados, mes);
    let anterior = null;
    for (let d = 1; d <= c.dia; d++) {
        const snap = guardado[d] || (d === c.dia ? final : null);
        pessoas.forEach(p => { pts[p][d - 1] = snap ? (snap[p] || 0) : (anterior ? anterior[p] || 0 : 0); });
        if (snap) anterior = snap;
    }
    return { pts, fonte: 'navegador', guardados: Object.keys(guardado).length };
}

// =============================================================
//  FEED (compara com a sincronização anterior; fica guardado no navegador)
// =============================================================

function compararComAnterior(chave, mes, ranking, avisar) {
    let st = ler(`corrida2:feed:${chave}`, null);
    if (!st || st.mes !== mes) st = { mes, anterior: null, eventos: [], celebrados: [] };
    const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const evento = (titulo, sub, e, cor) => {
        st.eventos.unshift({ titulo, sub, e, cor, hora });
        if (avisar) toast(`${e} ${titulo}`, cor);
    };
    if (st.anterior) {
        ranking.forEach((r, i) => {
            const a = st.anterior.findIndex(x => x.id === r.id);
            if (a > i && st.anterior[i]) evento(`${info(r.id).nome} passou ${info(st.anterior[i].id).nome}`, `agora em ${i + 1}º com ${r.pts} pts`, '💨', info(r.id).cor);
            const antes = (st.anterior.find(x => x.id === r.id) || {}).pts || 0;
            if (r.pts > antes && r.pts >= META_CHEGADA && antes < META_CHEGADA && !st.celebrados.includes(r.id)) {
                st.celebrados.push(r.id);
                evento(`${info(r.id).nome} cruzou a chegada!`, `${r.pts} pts em ${LONGOS[mes]}`, '🏁', info(r.id).cor);
                if (avisar) confete(info(r.id).cor);
            }
        });
    } else if (ranking.length > 1) {
        evento(`${info(ranking[0].id).nome} lidera ${LONGOS[mes]}`, `${ranking[0].pts - ranking[1].pts} pts à frente de ${info(ranking[1].id).nome}`, '👑', info(ranking[0].id).cor);
        ranking.filter(r => r.pts >= META_CHEGADA).forEach(r => st.celebrados.push(r.id));
    }
    st.anterior = ranking.map(r => ({ id: r.id, pts: r.pts }));
    st.eventos = st.eventos.slice(0, 12);
    salvar(`corrida2:feed:${chave}`, st);
    return st.eventos;
}

function htmlFeed(eventos) {
    if (!eventos.length) return '<p class="mut">Nada novo desde a última sincronização.</p>';
    return eventos.map(x => `<div class="ev" style="--c:${x.cor}"><span class="e">${x.e}</span><span><b>${esc(x.titulo)}</b><small>${esc(x.sub)} · ${x.hora}</small></span></div>`).join('');
}

function toast(txt, cor) {
    const t = $('toast');
    if (!t) return;
    t.style.setProperty('--c', cor);
    t.textContent = txt;
    t.classList.add('show');
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove('show'), 4000);
}

function confete(cor) {
    const box = document.querySelector('.hero');
    if (!box || semMovimento()) return;
    for (let i = 0; i < 70; i++) {
        const c = document.createElement('i');
        c.style.cssText = `position:absolute;top:-10px;left:${Math.random() * 100}%;width:8px;height:12px;background:${[cor, '#fff', '#ffd400', '#e10600'][i % 4]};border-radius:2px;z-index:5;pointer-events:none`;
        box.appendChild(c);
        c.animate([{ transform: 'translateY(0) rotate(0)' }, { transform: `translateY(${box.clientHeight + 20}px) rotate(${Math.random() * 720}deg)` }],
            { duration: 1500 + Math.random() * 1200 }).onfinish = () => c.remove();
    }
}

// =============================================================
//  PEÇAS COMUNS DAS TELAS
// =============================================================

// Mês mostrado na tela: o escolhido na lista, ou o mais recente da planilha.
function mesDaTela(dados) {
    const ref   = getMesReferencia(dados);
    const meses = [...new Set(dados.map(d => d.mes))].sort((a, b) => a - b);
    const mes   = tela.mes !== null && meses.includes(tela.mes) ? tela.mes : ref;
    return { mes, ref, meses, atual: mes === ref };
}
function seletorMes(m) {
    return `<label class="chip mes-sel">📅 <select id="selMesTela" aria-label="Ver outro mês">${m.meses.map(i =>
        `<option value="${i}" ${i === m.mes ? 'selected' : ''}>${LONGOS[i]}${i === m.ref ? ' (atual)' : ''}</option>`).join('')}</select></label>`;
}
function ligarSeletorMes() {
    $('selMesTela')?.addEventListener('change', (e) => {
        clearTimeout(replay.tocando); replay.tocando = null; replay.pendente = false;
        const v = +e.target.value;
        tela.mes = v === getMesReferencia(dadosGlobais) ? null : v;
        const aviso = tela.avisar; tela.avisar = false;
        renderizar(dadosGlobais);
        tela.avisar = aviso;
    });
}
const feedOutroMes = (m) => `<p class="mut">O feed acompanha o mês atual. Volte para ${LONGOS[m.ref]} na lista do topo para ver.</p>`;

function heroCab(titulo, sub, chips) {
    return `<div class="hero-head"><div><h2>${titulo}</h2><div class="sub">${sub}</div></div><div class="chips">${chips}</div></div>`;
}
function chipsCiclo(c) {
    if (c.fechado) return `<span class="chip">🏁 Mês fechado em ${ddmm(c.fim)}</span>`;
    const falta = c.dias - c.dia;
    return `<span class="chip live" id="chipModo">AO VIVO</span><span class="chip">⏱ ${falta > 0 ? `${falta} dias para fechar (${ddmm(c.fim)})` : 'Último dia do mês'}</span>`;
}
const subCiclo = (c) => `De <b>${ddmm(c.inicio)}</b> a <b>${ddmm(c.fim)}</b> · chegada em <b>${META_CHEGADA} pts</b> · interno 1 · meio período 5 · dia inteiro 10`;

function conquistas(dados, id, mes) {
    const porMes = MESES.map((_, i) => dados.filter(d => d.pessoa === id && d.mes === i).reduce((s, d) => s + d.pontos, 0));
    const t = somaTipo(dados.filter(d => d.pessoa === id && d.mes === mes));
    const podios = [mes - 1, mes - 2, mes - 3].filter(x => x >= 0);
    const tresPodios = podios.length === 3 && podios.every(x => ordenar(pontosPorPessoa(dados, x), 3).some(r => r.id === id && r.pts > 0));
    const pessoas = [...new Set(dados.map(d => d.pessoa))];
    const maisDia = pessoas.every(p => p === id || somaTipo(dados.filter(d => d.pessoa === p && d.mes === mes)).d <= t.d);
    return [
        { n: '🏁 Cruzou a chegada', ok: porMes[mes] >= META_CHEGADA },
        { n: '🎯 Metade do caminho', ok: porMes[mes] >= META_CHEGADA / 2 },
        { n: '📈 Recorde pessoal', ok: mes > 0 && porMes[mes] > Math.max(...porMes.slice(0, mes)) },
        { n: '🔥 3 meses no pódio', ok: tresPodios },
        { n: '🏃 Mais dias inteiros', ok: maisDia && t.d > 0 }
    ];
}

function deltaHtml(dados, id, mes, c) {
    if (mes === 0) return '';
    const ant  = dados.filter(d => d.pessoa === id && d.mes === mes - 1).reduce((s, d) => s + d.pontos, 0);
    const agora = dados.filter(d => d.pessoa === id && d.mes === mes).reduce((s, d) => s + d.pontos, 0);
    const dif  = agora - Math.round(ant * c.dia / c.dias);   // mesmo ponto do mês passado (proporcional)
    const cls  = dif > 0 ? 'up' : dif < 0 ? 'down' : 'eq';
    return `<span class="delta ${cls}">${dif > 0 ? '▲' : dif < 0 ? '▼' : '='} ${Math.abs(dif)}</span> <span class="mut">vs mesmo ponto de ${LONGOS[mes - 1]}</span>`;
}

function cardsPilotos(dados, mes, c) {
    return ordenar(pontosPorPessoa(dados, mes), MAX_NA_PISTA).map((r, idx) => {
        const p   = info(r.id);
        const ano = dados.filter(d => d.pessoa === r.id).reduce((s, d) => s + d.pontos, 0);
        const nv  = nivelDe(ano);
        const pct = Math.min(100, Math.round(r.pts / META_CHEGADA * 100));
        return `<article class="card pil" style="--c:${p.cor}">
            <div class="pil-top"><div class="ring" style="--p:${pct}"><div>${pct}%</div></div>
                <div><h3>${idx + 1}º · ${p.emoji} ${esc(p.nome)}</h3><div class="pts">${r.pts} pts</div>${deltaHtml(dados, r.id, mes, c)}</div></div>
            <div class="linha"><span>Falta para a chegada</span><b>${Math.max(0, META_CHEGADA - r.pts)} pts</b></div>
            <div class="linha"><span>${c.fechado ? 'Fechou o mês com' : `Projeção até ${ddmm(c.fim)}`}</span><b>${c.fechado ? r.pts : Math.round(r.pts / c.dia * c.dias)} pts</b></div>
            <div class="linha"><span>Total no ano</span><b>${ano} pts</b></div>
            <div class="nivel"><b>${nv.nome}</b><span class="barra"><i style="width:${nv.pct}%"></i></span><span class="mut">${nv.prox ? `${nv.prox[1] - ano} p/ ${nv.prox[0].split(' ')[1]}` : 'máximo'}</span></div>
            <div class="badges">${conquistas(dados, r.id, mes).map(b => `<span class="bdg ${b.ok ? '' : 'off'}">${b.n}</span>`).join('')}</div>
        </article>`;
    }).join('');
}

function listaRanking(rk, sub, opcoes = {}) {
    if (!rk.length) return '<p class="mut">Sem dados.</p>';
    const max = Math.max(META_CHEGADA, ...rk.map(r => r.pts));
    return `<ol class="rk${opcoes.curta ? ' curta' : ''}">${rk.map((r, i) => {
        const p = info(r.id);
        return `<li style="--c:${p.cor}"><span class="p">${['🥇', '🥈', '🥉'][i] || i + 1}</span><span class="s"></span>
            <span class="n">${p.emoji} ${esc(p.nome)}<small>${esc(sub(p))}</small></span>
            <span class="bar"><i style="width:${Math.min(100, r.pts / max * 100)}%"></i></span>
            <span class="v">${r.pts}${r.pts >= META_CHEGADA && !opcoes.ano ? ' 🏁' : ''}</span></li>`;
    }).join('')}</ol>`;
}

function podioGrande(rk, sub) {
    return `<div class="podio-g">${[1, 0, 2].map(i => {
        const r = rk[i];
        if (!r) return '<div></div>';
        const p = info(r.id);
        return `<div class="pd p${i + 1}" style="--c:${p.cor}" data-ordem="${3 - i}">
            <div class="med">${['🥇', '🥈', '🥉'][i]}</div><div class="av">${p.emoji}</div>
            <div class="nm">${esc(p.nome)}</div><div class="eqp">${esc(sub(p))}</div>
            <div class="bl"><b>${r.pts}</b><span>pts · ${i + 1}º lugar</span></div></div>`;
    }).join('')}</div>`;
}
function animarPodio() {
    if (semMovimento()) return;
    document.querySelectorAll('.pd').forEach(el => el.animate(
        [{ opacity: 0, transform: 'translateY(40px)' }, { opacity: 1, transform: 'none' }],
        { duration: 700, delay: (+el.dataset.ordem - 1) * 900, fill: 'backwards', easing: 'cubic-bezier(.3,1,.4,1)' }));
}

function podioPequeno(dados, mes) {
    if (mes < 1) return '';
    const rk = ordenar(pontosPorPessoa(dados, mes - 1), 3).filter(r => r.pts > 0);
    if (!rk.length) return '';
    const alt = [150, 110, 80];
    return `<div class="card"><div class="ch-head"><h3>Pódio de ${LONGOS[mes - 1]}</h3></div><div class="podio">${[1, 0, 2].filter(i => rk[i]).map(i => {
        const p = info(rk[i].id);
        return `<div class="deg" style="--c:${p.cor}"><div class="em">${['🥇', '🥈', '🥉'][i]}</div><b>${esc(p.nome)}</b><small>${rk[i].pts} pts</small><div class="bloco" style="height:${alt[i]}px">${i + 1}º</div></div>`;
    }).join('')}</div></div>`;
}

// ---- Gráficos ----
function baseCharts() {
    if (!window.Chart) return;
    Chart.defaults.font.family = 'Barlow, system-ui, sans-serif';
    Chart.defaults.font.size = 13;
    Chart.defaults.color = getComputedStyle(document.body).color;
    Chart.defaults.borderColor = 'rgba(128,128,128,.18)';
    Chart.defaults.plugins.legend.labels.usePointStyle = true;
}
function chartEvolucao(el, series, mesFinal, comMeta, acumulado) {
    const meses = MESES.slice(0, mesFinal + 1);
    const ds = series.map(s => {
        let acc = 0;
        return { label: s.nome, data: meses.map((_, i) => { const v = s.valor(i); acc += v; return acumulado ? acc : v; }),
            borderColor: s.cor, backgroundColor: s.cor, tension: .35, pointRadius: 3, borderWidth: 3 };
    });
    if (comMeta && !acumulado) ds.push({ label: 'Chegada 200', data: meses.map(() => META_CHEGADA), borderColor: '#e10600', borderDash: [6, 6], pointRadius: 0, borderWidth: 2 });
    return novoChart(el, { type: 'line', data: { labels: meses, datasets: ds },
        options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true } } } });
}
function chartPontosPorTipo(el, nomes, tipos) {
    return novoChart(el, {
        type: 'bar',
        data: { labels: nomes, datasets: TIPOS.map(([l, c, peso, k]) => ({ label: l, data: tipos.map(t => t[k] * peso), backgroundColor: c })) },
        options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true }, y: { stacked: true } } }
    });
}

// ---- Análise individual ----
function blocoIndividual(comUnidade) {
    return `<div class="card">
        <div class="ch-head"><h3>Análise individual</h3><div class="ctl">
            ${comUnidade ? `<select id="selUniInd" aria-label="Unidade"><option value="">Todas as unidades</option>${UNIDADES.map(u => `<option>${u}</option>`).join('')}</select>` : ''}
            <select id="selInd" aria-label="Analista"></select></div></div>
        <div class="ind" id="indStats"></div>
        <div class="chart" style="height:220px"><canvas id="chInd" aria-label="OS por tipo do analista, mês atual e anterior"></canvas></div>
    </div>`;
}
function ligarIndividual(dados, mes, comUnidade) {
    const sel = $('selInd');
    let chInd = null;
    const encher = (u) => {
        const f = u ? dados.filter(d => d.unidade === u) : dados;
        sel.innerHTML = ordenar(pontosPorPessoa(f)).map(r => `<option value="${esc(r.id)}">${esc(info(r.id).nome)}${comUnidade && !u ? ' · ' + esc(info(r.id).unidade) : ''}</option>`).join('');
    };
    const desenhar = () => {
        const id = sel.value;
        if (!id) return;
        const t  = somaTipo(dados.filter(d => d.pessoa === id && d.mes === mes));
        const ta = somaTipo(dados.filter(d => d.pessoa === id && d.mes === mes - 1));
        const tot = t.i + t.m + t.d || 1;
        $('indStats').innerHTML = [['Interno', t.i, '#20a464'], ['Meio', t.m, '#f2a900'], ['Dia', t.d, '#2f6fe4']]
            .map(([n, v, c]) => `<div><b style="color:${c}">${v}</b><span>${n} · ${Math.round(v / tot * 100)}% das OS</span></div>`).join('');
        if (chInd) { chInd.destroy(); charts = charts.filter(c => c !== chInd); }
        chInd = novoChart($('chInd'), {
            type: 'bar',
            data: { labels: ['Interno', 'Meio', 'Dia'], datasets: [
                { label: MESES[mes - 1] || '', data: [ta.i, ta.m, ta.d], backgroundColor: 'rgba(128,128,128,.35)', borderRadius: 6 },
                { label: MESES[mes], data: [t.i, t.m, t.d], backgroundColor: info(id).cor, borderRadius: 6 }] },
            options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true } } }
        });
    };
    encher('');
    $('selUniInd')?.addEventListener('change', (e) => { encher(e.target.value); desenhar(); });
    sel.addEventListener('change', desenhar);
    desenhar();
}

// =============================================================
//  TELA: CORRIDA (Goiânia, Imperatriz, Araguaína)
// =============================================================

let replay = { tocando: null, vel: 1, dia: 0, ordem: null, pendente: false };

function telaCorrida(unidade, dados) {
    const m   = mesDaTela(dados);
    const mes = m.mes;
    const c   = cicloDoMes(mes);
    const hist = historicoDiario(unidade, dados, mes, c);
    const semHistorico = hist.fonte === 'navegador' && c.fechado && hist.guardados === 0;
    const rkMes = ordenar(pontosPorPessoa(dados, mes), MAX_NA_PISTA);
    const faixas = rkMes.map(r => r.id);                 // cada piloto na sua faixa
    const eventos = m.atual ? compararComAnterior(unidade, mes, ordenar(pontosPorPessoa(dados, mes)), tela.avisar) : null;
    const pontosDoDia = (d) => Object.fromEntries(Object.entries(hist.pts).map(([p, a]) => [p, a[d - 1] || 0]));
    const INI = 6, FIM = 86;

    $('app').innerHTML = `
    <section class="wrap" style="margin-top:4px">
        <div class="hero">
            ${heroCab(`CORRIDA DE ${LONGOS[mes].toUpperCase()}`, subCiclo(c), seletorMes(m) + chipsCiclo(c))}
            <div class="grade">
                <div class="torre" aria-label="Classificação"><div class="torre-h"><span>POS · PILOTO</span><span>PTS · DIF</span></div><ol id="torre"></ol></div>
                <div>
                    <div class="track" id="pista" style="--ini:${INI}%;--fim:${FIM}%">
                        <div class="largada"></div>
                        <div class="marks">${[50, 100, 150].map(v => `<div class="mark" style="left:${v / META_CHEGADA * 100}%"><span>${v} pts</span></div>`).join('')}</div>
                        <div class="chegada"></div>
                        ${faixas.map((_, i) => `<div class="lane"><span class="num">${i + 1}</span></div>`).join('')}
                    </div>
                    <div class="replay" ${semHistorico ? 'hidden' : ''}>
                        <button class="play" id="btnPlay" aria-label="Ver replay do mês">▶</button>
                        <div class="dia" id="diaLbl"></div>
                        <input type="range" id="scrub" min="1" max="${c.dia}" value="${c.dia}" aria-label="Dia da corrida">
                        <div class="vel" id="vel">${[1, 2, 4].map(v => `<button data-v="${v}" class="${v === replay.vel ? 'on' : ''}">${v}x</button>`).join('')}</div>
                    </div>
                    <div class="ticker"><b class="tl">CORRIDA</b><span id="tickTxt">${semHistorico
                        ? `Resultado final de ${LONGOS[mes]} (fechou em ${ddmm(c.fim)}). O replay dia a dia aparece nos meses em que o painel ficou aberto, ou se a coluna A tiver a data de cada OS.`
                        : hist.fonte === 'navegador' && hist.guardados < 3
                        ? `O replay vai se formando: este navegador guarda os pontos de cada dia (${hist.guardados} dia${hist.guardados === 1 ? '' : 's'} até agora).`
                        : 'Aperte ▶ para ver o replay do mês, dia a dia.'}</span></div>
                </div>
            </div>
            <div class="foot" id="raceFoot"></div>
        </div>
    </section>
    <section class="wrap secao"><h2>O que aconteceu na corrida</h2><p class="mut">Ultrapassagens, recordes e chegadas, comparando cada sincronização com a anterior.</p><div class="feed">${eventos ? htmlFeed(eventos) : feedOutroMes(m)}</div></section>
    <section class="wrap secao"><h2>Pilotos</h2><p class="mut">Posição, quanto falta para a chegada, comparação com o mês passado, nível do ano e conquistas.</p><div class="pilotos">${cardsPilotos(dados, mes, c)}</div></section>
    <section class="wrap secao"><h2>Gráficos</h2><p class="mut">Pontos por mês, de onde eles vêm e a análise de cada analista.</p>
        <div class="g2">
            <div class="card"><div class="ch-head"><h3>Evolução no ano</h3><div class="seg" id="segEvo"><button class="on" data-v="0">Pontos</button><button data-v="1">Acumulado</button></div></div>
                <div class="chart"><canvas id="chEvo" aria-label="Pontos por mês de cada analista"></canvas></div></div>
            ${blocoIndividual(false)}
        </div>
        <div class="g2" style="margin-top:14px">
            <div class="card"><div class="ch-head"><h3>De onde vêm os pontos (mês)</h3></div><div class="chart" style="height:260px"><canvas id="chTipo" aria-label="Pontos por tipo de OS de cada analista"></canvas></div></div>
            ${podioPequeno(dados, mes)}
        </div>
    </section>`;

    // ---- pista + torre ----
    const desenharDia = (d, narrar) => {
        const rk = ordenar(pontosDoDia(d), MAX_NA_PISTA);
        const aoVivo = d === c.dia;
        const chip = $('chipModo');
        if (chip) { chip.textContent = aoVivo ? 'AO VIVO' : 'REPLAY'; chip.className = aoVivo ? 'chip live' : 'chip'; }
        $('diaLbl').innerHTML = `${aoVivo ? (c.fechado ? 'FINAL' : 'HOJE') : 'DIA ' + d}<small>${ddmm(dataDoDia(c, d))} · dia ${d} de ${c.dias}</small>`;
        $('scrub').value = d;
        const pista = $('pista');
        const lanes = pista.querySelectorAll('.lane');
        rk.forEach((r, idx) => {
            const p = info(r.id);
            let car = pista.querySelector(`.car[data-id="${CSS.escape(r.id)}"]`);
            if (!car) {
                const faixa = faixas.indexOf(r.id);
                if (faixa < 0) return;
                car = document.createElement('div');
                car.className = 'car';
                car.dataset.id = r.id;
                car.style.setProperty('--c', p.cor);
                car.innerHTML = '<i class="rastro"></i><span class="emo"></span><span class="tag"><b></b><small></small></span>';
                car.querySelector('.emo').textContent = p.emoji;
                lanes[faixa].appendChild(car);
            }
            car.style.left = (INI + Math.min(r.pts / META_CHEGADA, 1) * (FIM - INI)) + '%';
            car.querySelector('b').textContent = `${p.nome} · ${r.pts}`;
            car.querySelector('small').textContent = r.pts >= META_CHEGADA ? 'cruzou a chegada!' : `faltam ${META_CHEGADA - r.pts} pts`;
            car.classList.toggle('lider', idx === 0 && r.pts > 0);
            car.classList.toggle('chegou', r.pts >= META_CHEGADA);
        });
        const ol = $('torre');
        const antes = {};
        ol.querySelectorAll('li').forEach(li => { antes[li.dataset.id] = li.getBoundingClientRect().top; });
        ol.innerHTML = rk.map((r, i) => `<li data-id="${esc(r.id)}" class="${i === 0 ? 'l' : ''}" style="--c:${info(r.id).cor}"><span class="p">${i + 1}</span><span class="s"></span><span class="n">${esc(info(r.id).nome)}</span><span class="g"><b>${r.pts}</b><small>${i === 0 ? '' : '-' + (rk[i - 1].pts - r.pts)}</small></span></li>`).join('');
        ol.querySelectorAll('li').forEach(li => {
            const a = antes[li.dataset.id];
            if (a === undefined) return;
            const dy = a - li.getBoundingClientRect().top;
            if (!dy) return;
            li.style.transition = 'none';
            li.style.transform = `translateY(${dy}px)`;
            if (dy > 0) li.classList.add('subiu');
            requestAnimationFrame(() => requestAnimationFrame(() => { li.style.transition = ''; li.style.transform = ''; }));
            setTimeout(() => li.classList.remove('subiu'), 1500);
        });
        if (narrar && replay.ordem) {
            rk.forEach((r, i) => {
                if (replay.ordem.indexOf(r.id) > i && replay.ordem[i]) {
                    narra(`💨 ${ddmm(dataDoDia(c, d))}: ${info(r.id).nome} passa ${info(replay.ordem[i]).nome} e assume o ${i + 1}º lugar`);
                    const car = pista.querySelector(`.car[data-id="${CSS.escape(r.id)}"]`);
                    if (car) { car.classList.remove('voa'); void car.offsetWidth; car.classList.add('voa'); }
                }
            });
        }
        replay.ordem = rk.map(r => r.id);
        // Rodapé: números da unidade (equipe toda), não de uma pessoa.
        const todos  = Object.values(pontosDoDia(d));
        const total  = todos.reduce((s, v) => s + v, 0);
        const qtd    = Math.max(1, todos.length);
        const antTot = mes > 0 ? dados.filter(x => x.mes === mes - 1).reduce((s, x) => s + x.pontos, 0) : 0;
        const mesmoPonto = Math.round(antTot * d / c.dias);
        const dif    = total - mesmoPonto;
        const os     = somaTipo(dados.filter(x => x.mes === mes));
        const cards = [
            [`${total} pts`, `Pontos de ${unidade} no mês`],
            [`${Math.round(total / Math.max(1, d) * c.dias)} pts`, c.fechado ? 'Fechamento da unidade' : `Projeção da unidade até ${ddmm(c.fim)} no ritmo atual`],
            [`${Math.round(total / qtd)} pts`, `Média por analista (${todos.length} analistas)`]
        ];
        if (mes > 0) cards.push([`${dif > 0 ? '▲' : dif < 0 ? '▼' : '='} ${Math.abs(dif)} pts`, `${dif >= 0 ? 'À frente' : 'Atrás'} de ${LONGOS[mes - 1]} no mesmo ponto do mês (${mesmoPonto} pts)`]);
        cards.push([`${os.i + os.m + os.d} OS`, `No mês: ${os.i} internas, ${os.m} de meio período, ${os.d} de dia inteiro`]);
        $('raceFoot').innerHTML = cards.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');
    };

    const parar = () => {
        clearTimeout(replay.tocando); replay.tocando = null;
        const b = $('btnPlay'); if (b) b.textContent = '▶';
        if (replay.pendente) { replay.pendente = false; atualizar(); }
    };
    const tocar = (aoFim) => {
        clearTimeout(replay.tocando);
        $('btnPlay').textContent = '❚❚';
        let d = replay.dia >= c.dia ? 1 : replay.dia;
        replay.ordem = null;
        narra(`🚦 Largada em ${ddmm(c.inicio)}! Corrida de ${LONGOS[mes]} em ${unidade}.`);
        replay.dia = d; desenharDia(d, false);
        const passo = () => {
            if (d >= c.dia) {
                const rk = ordenar(pontosDoDia(c.dia), 1);
                narra(c.fechado ? `🏁 Final: ${info(rk[0].id).nome} venceu ${LONGOS[mes]} com ${rk[0].pts} pts.`
                    : `🏁 Hoje, ${ddmm(new Date())}: ${info(rk[0].id).nome} lidera com ${rk[0].pts} pts. Faltam ${c.dias - c.dia} dias.`);
                replay.tocando = null;
                $('btnPlay').textContent = '▶';
                if (replay.pendente) { replay.pendente = false; setTimeout(atualizar, 3000); }
                aoFim && aoFim();
                return;
            }
            d++; replay.dia = d; desenharDia(d, true);
            replay.tocando = setTimeout(passo, 1100 / replay.vel);
        };
        replay.tocando = setTimeout(passo, 1100 / replay.vel);
    };
    tela.tocar = semHistorico ? null : tocar;
    ligarSeletorMes();

    replay.dia = c.dia; replay.ordem = null;
    desenharDia(c.dia, false);
    $('btnPlay').addEventListener('click', () => replay.tocando ? parar() : tocar());
    $('scrub').addEventListener('input', (e) => { clearTimeout(replay.tocando); replay.tocando = null; $('btnPlay').textContent = '▶'; replay.ordem = null; replay.dia = +e.target.value; desenharDia(replay.dia, false); });
    $('vel').addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        replay.vel = +b.dataset.v;
        $('vel').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    });

    // ---- gráficos ----
    baseCharts();
    const pessoas = ordenar(pontosPorPessoa(dados)).map(r => r.id);
    let evo = null;
    const evolucao = (acc) => {
        if (evo) { evo.destroy(); charts = charts.filter(x => x !== evo); }
        evo = chartEvolucao($('chEvo'), pessoas.map(p => ({ nome: info(p).nome, cor: info(p).cor, valor: (i) => dados.filter(d => d.pessoa === p && d.mes === i).reduce((s, d) => s + d.pontos, 0) })), mes, true, acc);
    };
    evolucao(false);
    $('segEvo').addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        $('segEvo').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
        evolucao(b.dataset.v === '1');
    });
    chartPontosPorTipo($('chTipo'), pessoas.map(p => info(p).nome), pessoas.map(p => somaTipo(dados.filter(d => d.pessoa === p && d.mes === mes))));
    ligarIndividual(dados, mes, false);
}

function narra(txt) {
    const t = $('tickTxt');
    if (!t) return;
    t.textContent = txt;
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
}

// =============================================================
//  TELA: PALMAS (pódio + equipes + ranking, sem pista)
// =============================================================

function telaPodio(unidade, dados) {
    const m   = mesDaTela(dados);
    const mes = m.mes;
    const c   = cicloDoMes(mes);
    const rk  = ordenar(pontosPorPessoa(dados, mes));
    const eventos = m.atual ? compararComAnterior(unidade, mes, rk, tela.avisar) : null;
    const equipeDe = (p) => EQUIPES_PALMAS.find(e => e.id === p.equipe) || { id: p.equipe, nome: p.equipe ? formatarNome(p.equipe) : 'Sem equipe', e: '👥', cor: '#64748b' };
    const subEquipe = (p) => `${equipeDe(p).e} ${equipeDe(p).nome}`;
    const idsEquipes = [...new Set(dados.map(d => d.equipe))];
    const equipes = [...EQUIPES_PALMAS.filter(e => idsEquipes.includes(e.id)), ...idsEquipes.filter(id => !EQUIPES_PALMAS.some(e => e.id === id)).map(id => equipeDe({ equipe: id }))]
        .map(e => {
            const membros = rk.filter(r => info(r.id).equipe === e.id);
            const total = membros.reduce((s, r) => s + r.pts, 0);
            return { ...e, membros, total, media: membros.length ? Math.round(total / membros.length) : 0 };
        }).filter(e => e.membros.length).sort((a, b) => b.media - a.media);
    const chegaram = rk.filter(r => r.pts >= META_CHEGADA).length;

    $('app').innerHTML = `
    <section class="wrap" style="margin-top:4px">
        <div class="hero">
            ${heroCab(`PÓDIO DE ${LONGOS[mes].toUpperCase()}`, subCiclo(c), seletorMes(m) + chipsCiclo(c))}
            ${podioGrande(rk, subEquipe)}
            <div class="cola">${rk.slice(3, 8).map((r, i) => `<span>${i + 4}º ${esc(info(r.id).nome)} · <b>${r.pts}</b></span>`).join('')}</div>
            <div class="foot">
                <div><b>${rk.reduce((s, r) => s + r.pts, 0)} pts</b><span>Total de ${unidade} no mês</span></div>
                ${equipes[0] ? `<div><b>${equipes[0].e} ${esc(equipes[0].nome)}</b><span>Equipe na frente (média de ${equipes[0].media} pts por analista)</span></div>` : ''}
                <div><b>${chegaram} de ${rk.length}</b><span>Analistas que já passaram dos 200</span></div>
                ${rk[3] ? `<div><b>${rk[2].pts - rk[3].pts} pts</b><span>Distância do 4º para o pódio</span></div>` : ''}
            </div>
        </div>
    </section>
    <section class="wrap secao"><h2>O que aconteceu no mês</h2><p class="mut">Quem passou quem e quem chegou aos 200, a cada sincronização.</p><div class="feed">${eventos ? htmlFeed(eventos) : feedOutroMes(m)}</div></section>
    <section class="wrap secao"><h2>Equipes</h2><p class="mut">A ordem é pela média por analista, para equipe pequena competir de igual com equipe grande.</p>
        <div class="equipes">${equipes.map((e, k) => `<div class="card eqc" style="--c:${e.cor}">
            <h3><span>${k + 1}º · ${e.e} ${esc(e.nome)}</span><b>${e.total}</b></h3>
            <div class="mut">${e.membros.length} analista${e.membros.length > 1 ? 's' : ''} · média ${e.media} pts · puxando: ${esc(info(e.membros[0].id).nome)}</div>
            ${listaRanking(e.membros, p => `${rk.findIndex(r => r.id === p.id) + 1}º em ${unidade}`, { curta: true })}
        </div>`).join('')}</div>
    </section>
    <section class="wrap secao"><h2>Ranking completo</h2><p class="mut">Todos os analistas no mês; a barra mostra quanto falta para os 200.</p>
        <div class="card">${listaRanking(rk, subEquipe)}</div>
    </section>
    <section class="wrap secao"><h2>Gráficos</h2><p class="mut">Pontos por mês de cada equipe, de onde eles vêm e a análise de cada analista.</p>
        <div class="g2">
            <div class="card"><div class="ch-head"><h3>Evolução das equipes</h3></div><div class="chart"><canvas id="chEvo" aria-label="Pontos por mês de cada equipe"></canvas></div></div>
            ${blocoIndividual(false)}
        </div>
        <div class="g2" style="margin-top:14px">
            <div class="card"><div class="ch-head"><h3>Totais gerais em pontos</h3><div class="ctl">
                <select id="fEq" aria-label="Equipe"><option value="">Todas as equipes</option>${equipes.map(e => `<option value="${esc(e.id)}">${e.e} ${esc(e.nome)}</option>`).join('')}</select></div></div>
                <div id="totais"></div></div>
            <div class="card"><div class="ch-head"><h3>De onde vêm os pontos (mês)</h3></div><div class="chart" style="height:300px"><canvas id="chTipo" aria-label="Pontos por tipo de OS de cada equipe"></canvas></div></div>
        </div>
    </section>`;

    animarPodio();
    ligarSeletorMes();
    baseCharts();
    chartEvolucao($('chEvo'), equipes.map(e => ({ nome: e.nome, cor: e.cor, valor: (i) => dados.filter(d => d.equipe === e.id && d.mes === i).reduce((s, d) => s + d.pontos, 0) })), mes, false, false);
    chartPontosPorTipo($('chTipo'), equipes.map(e => e.nome), equipes.map(e => somaTipo(dados.filter(d => d.equipe === e.id && d.mes === mes))));
    const totais = () => {
        const f = $('fEq').value;
        const lista = ordenar(pontosPorPessoa(f ? dados.filter(d => d.equipe === f) : dados));
        $('totais').innerHTML = `<p class="mut" style="margin:0 0 6px">Soma no ano: <b style="color:var(--ink)">${lista.reduce((s, r) => s + r.pts, 0)} pts</b></p>` + listaRanking(lista, subEquipe, { curta: true, ano: true });
    };
    $('fEq').addEventListener('change', totais);
    totais();
    ligarIndividual(dados, mes, false);
}

// =============================================================
//  TELA: VISÃO GERAL (os melhores de todas as unidades)
// =============================================================

function telaGeral(dados) {
    const m   = mesDaTela(dados);                  // antes: mês do calendário
    const mes = m.mes;
    const c   = cicloDoMes(mes);
    const rk  = ordenar(pontosPorPessoa(dados, mes));
    const eventos = m.atual ? compararComAnterior('Geral', mes, rk.slice(0, 10), tela.avisar) : null;
    const nomeUni = (p) => p.unidade;
    const porUni = UNIDADES.map(u => {
        const r = ordenar(pontosPorPessoa(dados.filter(d => d.unidade === u), mes));
        const total = r.reduce((s, y) => s + y.pts, 0);
        return { nome: u, cor: CORES_UNIDADE[u], lider: r[0], total, qtd: r.length, media: r.length ? Math.round(total / r.length) : 0 };
    });
    const maxMedia = Math.max(1, ...porUni.map(x => x.media));
    const totalAno = dados.reduce((s, d) => s + d.pontos, 0);
    const os = somaTipo(dados);
    const analistas = new Set(dados.map(d => d.pessoa)).size;

    $('app').innerHTML = `
    <section class="wrap" style="margin-top:4px">
        <div class="hero">
            ${heroCab(`OS MELHORES DE ${LONGOS[mes].toUpperCase()}`, `Todas as unidades juntas · ${subCiclo(c)}`, seletorMes(m) + chipsCiclo(c))}
            ${podioGrande(rk, nomeUni)}
            <div class="cola">${rk.slice(3, 10).map((r, i) => `<span>${i + 4}º ${esc(info(r.id).nome)} (${esc(info(r.id).unidade)}) · <b>${r.pts}</b></span>`).join('')}</div>
            <div class="foot">
                <div><b>${rk.reduce((s, r) => s + r.pts, 0)} pts</b><span>Total da empresa no mês</span></div>
                <div><b>${totalAno} pts</b><span>Total da empresa no ano</span></div>
                <div><b>${os.i + os.m + os.d}</b><span>OS no ano (${os.d} de dia inteiro)</span></div>
                <div><b>${analistas}</b><span>Analistas em ${UNIDADES.length} unidades</span></div>
            </div>
        </div>
    </section>
    <section class="wrap secao"><h2>Destaque de cada unidade</h2><p class="mut">Quem lidera em cada lugar, e o total e a média por analista da unidade no mês.</p>
        <div class="unid">${porUni.map(x => {
            const p = x.lider ? info(x.lider.id) : null;
            return `<div class="card un" style="--c:${x.cor}">
                <h3>${x.nome}</h3><div class="big">${x.total} pts</div><div class="mut">${x.qtd} analistas · média ${x.media} pts</div>
                ${p ? `<div class="ld"><span class="e">${p.emoji}</span><span><b>${esc(p.nome)}</b><span class="mut">lidera com ${x.lider.pts} pts</span></span></div>` : '<p class="mut">Sem dados.</p>'}</div>`;
        }).join('')}</div>
    </section>
    <section class="wrap secao"><h2>O que aconteceu no mês</h2><p class="mut">Mudanças no top 10 da empresa a cada sincronização.</p><div class="feed">${eventos ? htmlFeed(eventos) : feedOutroMes(m)}</div></section>
    <section class="wrap secao"><h2>Ranking da empresa</h2><p class="mut">Top 10 de todas as unidades, no mês ou no ano.</p>
        <div class="g2">
            <div class="card"><div class="ch-head"><h3 id="rkTit">Top 10</h3><div class="ctl">
                <div class="seg" id="segRk"><button class="on" data-v="mes">Mês</button><button data-v="ano">Ano</button></div>
                <select id="selMes" aria-label="Mês">${[...new Set(dados.map(d => d.mes))].sort((a, b) => a - b).map(i => `<option value="${i}" ${i === mes ? 'selected' : ''}>${LONGOS[i]}</option>`).join('')}</select></div></div>
                <div id="rkGeral"></div></div>
            <div class="card"><div class="ch-head"><h3>Unidades no mês</h3></div><p class="mut" style="margin:0 0 12px">Média de pontos por analista, para comparar unidade grande com pequena.</p>
                <div class="barras">${[...porUni].sort((a, b) => b.media - a.media).map(x => `<div style="--c:${x.cor}"><span>${x.nome}</span><span class="t"><i style="width:${x.media / maxMedia * 100}%"></i></span><b>${x.media}</b></div>`).join('')}</div>
                <div class="chart" style="height:220px;margin-top:16px"><canvas id="chComp" aria-label="Pontos por tipo de OS em cada unidade"></canvas></div></div>
        </div>
    </section>
    <section class="wrap secao"><h2>Gráficos</h2><p class="mut">Pontos por mês de cada unidade e a análise de qualquer analista.</p>
        <div class="g2">
            <div class="card"><div class="ch-head"><h3>Evolução por unidade</h3></div><div class="chart"><canvas id="chEvo" aria-label="Pontos por mês de cada unidade"></canvas></div></div>
            ${blocoIndividual(true)}
        </div>
    </section>`;

    animarPodio();
    ligarSeletorMes();
    baseCharts();
    chartEvolucao($('chEvo'), UNIDADES.map(u => ({ nome: u, cor: CORES_UNIDADE[u], valor: (i) => dados.filter(d => d.unidade === u && d.mes === i).reduce((s, d) => s + d.pontos, 0) })), mes, false, false);
    chartPontosPorTipo($('chComp'), UNIDADES, UNIDADES.map(u => somaTipo(dados.filter(d => d.unidade === u && d.mes === mes))));
    let modoRk = 'mes';
    const rkGeral = () => {
        const m = +$('selMes').value;
        const lista = ordenar(modoRk === 'mes' ? pontosPorPessoa(dados, m) : pontosPorPessoa(dados), 10);
        $('selMes').style.display = modoRk === 'mes' ? '' : 'none';
        $('rkTit').textContent = modoRk === 'mes' ? `Top 10 de ${LONGOS[m]}` : 'Top 10 do ano';
        $('rkGeral').innerHTML = listaRanking(lista, nomeUni, { ano: modoRk === 'ano' });
    };
    $('segRk').addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        modoRk = b.dataset.v;
        $('segRk').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
        rkGeral();
    });
    $('selMes').addEventListener('change', rkGeral);
    rkGeral();
    ligarIndividual(dados, mes, true);
}

// =============================================================
//  ATUALIZAR (busca a planilha e desenha a tela da página)
// =============================================================

const tela = { avisar: false, tocar: null, mes: null };   // mes: null = mês mais recente da planilha

async function atualizar() {
    const modo    = document.body.dataset.modo || 'corrida';
    const unidade = document.body.dataset.unidade || 'Goiânia';
    currentTab = modo === 'geral' ? 'Geral' : unidade;

    // Replay passando: atualiza quando ele terminar.
    if (replay.tocando) { replay.pendente = true; return; }

    const setStatus     = msg => { const el = $('status');     if (el) el.innerHTML   = msg; };
    const setSyncStatus = msg => { const el = $('syncStatus'); if (el) el.textContent = msg; };

    try {
        let dados;
        if (modo === 'geral') {
            setStatus('🔄 Carregando todas as unidades…');
            const resultados = await Promise.allSettled(UNIDADES.map(u => fetchAbaPlanilha(u)));
            dados = resultados.flatMap(r => r.status === 'fulfilled' ? r.value : []);
        } else {
            dados = await fetchAbaPlanilha(unidade);
        }
        if (!dados.length) {
            setStatus(`⚠️ Sem dados na aba: ${currentTab}`);
            $('app').innerHTML = `<section class="wrap"><div class="card vazio">Ainda não há linhas na aba <b>${esc(currentTab)}</b> da planilha.</div></section>`;
            return;
        }
        dadosGlobais = dados;
        atribuirCores(dados);
        renderizar(dados);
        tela.avisar = true;   // da segunda sincronização em diante, ultrapassagens aparecem como aviso

        setStatus(`<span class="dot"></span>Conectado: ${esc(currentTab === 'Geral' ? 'todas as unidades' : currentTab)}`);
        proximaSync = Date.now() + INTERVALO_SYNC;
        ultimaSync = new Date();
        setSyncStatus(textoSync());
        if (modoTv && !tvTimer) rodarTv();
    } catch (e) {
        console.error('Erro na atualização:', e);
        setStatus('<span style="color:#e10600">❌ Erro de conexão</span>');
    }
}

// Desenha a tela da página com os dados já lidos (sem buscar de novo).
function renderizar(dados) {
    const modo    = document.body.dataset.modo || 'corrida';
    const unidade = document.body.dataset.unidade || 'Goiânia';
    // Guarda o que está escolhido nas listas para não perder ao redesenhar.
    const escolhas = {};
    document.querySelectorAll('#app select[id]:not(#selMesTela)').forEach(s => { escolhas[s.id] = s.value; });
    const rolagem = window.scrollY;

    limparCharts();
    if (modo === 'geral') telaGeral(dados);
    else if (modo === 'podio') telaPodio(unidade, dados);
    else telaCorrida(unidade, dados);

    Object.entries(escolhas).forEach(([id, v]) => {
        const s = $(id);
        if (s && [...s.options].some(o => o.value === v)) { s.value = v; s.dispatchEvent(new Event('change')); }
    });
    window.scrollTo(0, rolagem);
}

// =============================================================
//  TEMA: claro ou escuro (fica guardado no navegador)
// =============================================================

function temaAtual() {
    return document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}
function aplicarTema(tema) {
    document.documentElement.dataset.theme = tema;
    const b = $('btnTema');
    if (b) {
        b.textContent = tema === 'dark' ? '☀️ Modo claro' : '🌙 Modo escuro';
        b.setAttribute('aria-pressed', String(tema === 'dark'));
    }
}
function trocarTema() {
    const novo = temaAtual() === 'dark' ? 'light' : 'dark';
    salvar('corrida2:tema', novo);
    aplicarTema(novo);
    if (dadosGlobais.length && !replay.tocando) {
        const v = tela.avisar; tela.avisar = false;
        renderizar(dadosGlobais);
        tela.avisar = v;
    }
}
aplicarTema(ler('corrida2:tema', 'light'));   // padrão: claro

let proximaSync = Date.now() + INTERVALO_SYNC;
let ultimaSync  = null;
function textoSync() {
    const s = Math.max(0, Math.round((proximaSync - Date.now()) / 1000));
    return `${ultimaSync ? `Sincronizado às ${ultimaSync.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · ` : ''}próxima em ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Virada do mês pela regra do dia 26 (antes: pelo mês do calendário)
let mesAtualReferencia = mesDoCiclo(new Date()).mes;
function checarViradaDeMes() {
    const mesAgora = mesDoCiclo(new Date()).mes;
    if (mesAgora !== mesAtualReferencia) {
        mesAtualReferencia = mesAgora;
        document.querySelectorAll('.car').forEach(car => { car.style.transition = 'left 1s ease'; car.style.left = '0%'; });
        setTimeout(() => atualizar(), 1200);
        return true;
    }
    return false;
}

// =============================================================
//  MODO TV
//  Corrida: replay do mês -> ao vivo por 20 s -> replay de novo.
//  Pódio e Visão geral: o pódio sobe do 3º para o 1º a cada 25 s.
//  Abrir a página com ?tv no endereço já entra no Modo TV.
// =============================================================

let modoTv = false, tvTimer = null;
function rodarTv() {
    clearTimeout(tvTimer);
    tvTimer = null;
    if (!modoTv) return;
    const modo = document.body.dataset.modo;
    if (modo === 'corrida' && tela.tocar) tela.tocar(() => { tvTimer = setTimeout(rodarTv, 20000); });
    else { animarPodio(); tvTimer = setTimeout(rodarTv, 25000); }
}
async function entrarTv() {
    modoTv = true;
    document.body.classList.add('tv');
    try { await document.documentElement.requestFullscreen(); } catch (_) { /* na TV, use F11 */ }
    rodarTv();
}
async function sairTv() {
    modoTv = false;
    clearTimeout(tvTimer);
    tvTimer = null;
    clearTimeout(replay.tocando); replay.tocando = null;
    document.body.classList.remove('tv');
    try { if (document.fullscreenElement) await document.exitFullscreen(); } catch (_) {}
    atualizar();
}

// =============================================================
//  INICIALIZAÇÃO
// =============================================================

window.addEventListener('DOMContentLoaded', () => {
    aplicarTema(temaAtual());
    $('btnTema')?.addEventListener('click', trocarTema);
    $('btnTv')?.addEventListener('click', entrarTv);
    $('btnSairTv')?.addEventListener('click', sairTv);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modoTv) sairTv(); });
    if (new URLSearchParams(location.search).has('tv')) { modoTv = true; document.body.classList.add('tv'); }
    atualizar();
});

setInterval(() => { if (!checarViradaDeMes()) atualizar(); }, INTERVALO_SYNC);
setInterval(() => { const el = $('syncStatus'); if (el && ultimaSync) el.textContent = textoSync(); }, 1000);

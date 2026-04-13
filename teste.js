const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const META_CHEGADA   = 200;
const TRACK_MAX_PCT  = 88;
const UNIDADES       = ['Goiânia', 'Palmas', 'Imperatriz', 'Araguaína'];

const SHEET_ID = '1jDGvhbAbMg-RNN8LRbZEGYDyIAo81FB_scD9KR7BFWo';
const API_KEY  = 'AIzaSyC_NJvbuw7FDrI1oTfSejrHvnImz8f0uqA';

const COLOR_PALETTE = ['#f59e0b','#ec4899','#8b5cf6','#14b8a6','#f43f5e','#6366f1','#10b981','#0ea5e9'];
const EMOJI_PALETTE = ['🚕','🚓','🏎️','🚐','🚜','🛵','🛺','🚂'];

let chartUnit, chartTipoUnit, chartIndividual, chartGeneralUnit, chartGeneralTypes;
let dadosGlobais        = [];
let pessoasCoresGlobais = {};
let currentTab          = 'Goiânia';
let mesAtualReferencia  = new Date().getMonth();

// =============================================================
//  UTILITÁRIOS
// =============================================================

function formatarNome(raw) {
    return raw
        .toLowerCase()
        .split(' ')
        .filter(Boolean)
        .map(p => p.charAt(0).toUpperCase() + p.slice(1))
        .join(' ');
}

function getPoints(qtdInterno, qtdMeio, qtdDia) {
    return (qtdInterno * 1) + (qtdMeio * 5) + (qtdDia * 10);
}

function destroyChart(ref) {
    if (ref) { try { ref.destroy(); } catch (_) {} }
    return null;
}

function limparTudo() {
    chartUnit        = destroyChart(chartUnit);
    chartTipoUnit    = destroyChart(chartTipoUnit);
    chartIndividual  = destroyChart(chartIndividual);
    chartGeneralUnit = destroyChart(chartGeneralUnit);
    chartGeneralTypes= destroyChart(chartGeneralTypes);
    const track = document.getElementById('raceTrack');
    if (track) track.innerHTML = '';
}

// =============================================================
//  MÊS DE REFERÊNCIA DOS DADOS
// =============================================================

function getMesReferencia() {
    if (!dadosGlobais.length) return new Date().getMonth();
    const meses = dadosGlobais.map(d => d.mes);
    // Retorna o mês mais recente presente nos dados
    return Math.max(...meses);
}

// =============================================================
//  DETECÇÃO DE VIRADA DE MÊS
// =============================================================

function checarViradaDeMes() {
    const mesAgora = new Date().getMonth();
    if (mesAgora !== mesAtualReferencia) {
        mesAtualReferencia = mesAgora;
        document.querySelectorAll('.car').forEach(car => {
            car.style.transition = 'left 1s ease';
            car.style.left = '0%';
        });
        setTimeout(() => atualizar(), 1200);
        return true;
    }
    return false;
}

// =============================================================
//  NAVEGAÇÃO DE ABAS
// =============================================================

async function switchTab(tabName, element) {
    currentTab = tabName;

    document.getElementById('titleUnit').textContent =
        tabName === 'Geral'
            ? '🌍 Visão Geral (Sede)'
            : `📊 Corrida Maluca — ${tabName}`;

    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    if (element) element.classList.add('active');

    const unitView    = document.getElementById('unitView');
    const generalView = document.getElementById('generalView');
    if (tabName === 'Geral') {
        if (unitView)    unitView.style.display    = 'none';
        if (generalView) generalView.style.display = 'block';
    } else {
        if (unitView)    unitView.style.display    = 'block';
        if (generalView) generalView.style.display = 'none';
    }

    await atualizar();
}

// =============================================================
//  PARSE DOS DADOS DA API
// =============================================================

function parseAPIData(values, unidadeForcar) {
    if (!values || values.length <= 1) return [];

    return values.slice(1).map(row => {
        if (!row || row.length < 2) return null;

        const pessoaRaw = row[1]?.toString().trim().toUpperCase() || '';
        if (!pessoaRaw) return null;

        const unidade = unidadeForcar ||
            UNIDADES.find(u => u.toLowerCase() === (row[6]?.toString().trim().toLowerCase() || '')) ||
            UNIDADES[0];

        const equipe = unidadeForcar
            ? (row[6]?.toString().trim().toUpperCase() || '')
            : '';

        if (!pessoasCoresGlobais[pessoaRaw]) {
            const index = Object.keys(pessoasCoresGlobais).length;
            pessoasCoresGlobais[pessoaRaw] = {
                cor:    COLOR_PALETTE[index % COLOR_PALETTE.length],
                emoji:  EMOJI_PALETTE[index % EMOJI_PALETTE.length],
                nome:   formatarNome(pessoaRaw),
                unidade
            };
        }

        const mesRaw = (row[2] || '').toString().toLowerCase().trim();
        let mesIndex = MESES.findIndex(m => mesRaw.includes(m.toLowerCase()));
        if (mesIndex === -1) mesIndex = new Date().getMonth();

        const qtdInterno = Number(row[3]) || 0;
        const qtdMeio    = Number(row[4]) || 0;
        const qtdDia     = Number(row[5]) || 0;

        return {
            pessoa:     pessoaRaw,
            mes:        mesIndex,
            unidade,
            equipe,
            pontos:     getPoints(qtdInterno, qtdMeio, qtdDia),
            qtdInterno,
            qtdMeio,
            qtdDia
        };
    }).filter(d => d && d.pessoa);
}

// =============================================================
//  CÁLCULO AGREGADO
// =============================================================

function calcularPorUnidade(dados) {
    const m = Array(12).fill(null).map(() => ({
        pontos:     {},
        osCount:    0,
        qtdInterno: 0,
        qtdMeio:    0,
        qtdDia:     0
    }));
    dados.forEach(d => {
        m[d.mes].osCount    += 1;
        m[d.mes].qtdInterno += d.qtdInterno;
        m[d.mes].qtdMeio    += d.qtdMeio;
        m[d.mes].qtdDia     += d.qtdDia;
        m[d.mes].pontos[d.pessoa] = (m[d.mes].pontos[d.pessoa] || 0) + d.pontos;
    });
    return m;
}

// =============================================================
//  RENDER — VISÃO DE UNIDADE
// =============================================================

function renderUnitView() {
    const pessoas = Object.keys(pessoasCoresGlobais);
    const matriz  = calcularPorUnidade(dadosGlobais);
    renderChartsUnidade(matriz, pessoas);
    renderRaceUnidade(matriz, pessoas);

    if (currentTab === 'Palmas') {
        renderGruposPalmas();
    }
}

function renderChartsUnidade(matriz, pessoas) {
    const select = document.getElementById('filtroPessoa');
    if (select) {
        select.innerHTML = '<option value="Todos">Todos (Geral)</option>';
        pessoas.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p;
            opt.text  = pessoasCoresGlobais[p].nome;
            select.appendChild(opt);
        });
    }

    const mesesComDados = MESES.filter((_, i) => matriz[i].osCount > 0);
    const dInterno = matriz.filter(d => d.osCount > 0).map(d => d.qtdInterno);
    const dMeio    = matriz.filter(d => d.osCount > 0).map(d => d.qtdMeio);
    const dDia     = matriz.filter(d => d.osCount > 0).map(d => d.qtdDia);

    chartUnit = destroyChart(chartUnit);
    chartUnit = new Chart(document.getElementById('chart'), {
        type: 'bar',
        data: {
            labels: mesesComDados,
            datasets: [
                { label: 'Interno', data: dInterno, backgroundColor: '#22c55e' },
                { label: 'Meio',    data: dMeio,    backgroundColor: '#f59e0b' },
                { label: 'Dia',     data: dDia,     backgroundColor: '#3b82f6' }
            ]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            scales: { x: { stacked: true }, y: { stacked: true } }
        }
    });

    renderDoughnut();

    const mesRef   = getMesReferencia();
    const atual    = matriz[mesRef] || { pontos: {} };
    const kpisEl   = document.getElementById('kpisContainer');
    if (kpisEl) {
        const totalMes = pessoas.reduce((s, p) => s + (atual.pontos[p] || 0), 0);
        let html = `<div class="kpi">📅 Total Mês<br><b style="font-size:18px">${totalMes} pts</b></div>`;
        pessoas.forEach(p => {
            const info = pessoasCoresGlobais[p];
            html += `<div class="kpi" style="border-bottom:3px solid ${info.cor}">
                        ${info.emoji} ${info.nome}<br>
                        <b style="color:${info.cor}">${atual.pontos[p] || 0} pts</b>
                     </div>`;
        });
        kpisEl.innerHTML = html;
    }

    const totaisEl = document.getElementById('totaisGerais');
    if (totaisEl && currentTab !== 'Palmas') {
        const totalGeral = dadosGlobais.reduce((s, d) => s + d.pontos, 0);
        let html = `<div class="total-card total-card-geral">🚀 SOMA TOTAL: ${totalGeral} pts</div>`;
        pessoas.forEach(p => {
            const info  = pessoasCoresGlobais[p];
            const total = matriz.reduce((s, m) => s + (m.pontos[p] || 0), 0);
            html += `<div class="total-card" style="border-left:4px solid ${info.cor}">
                        ${info.emoji} ${info.nome}<br>
                        <span style="font-size:20px">${total} pts</span>
                     </div>`;
        });
        totaisEl.innerHTML = html;
    }

    popularSeletorIndividual();
    popularSeletorRanking();
}

function renderDoughnut() {
    const selected = document.getElementById('filtroPessoa')?.value || 'Todos';
    const fDados   = selected === 'Todos' ? dadosGlobais : dadosGlobais.filter(d => d.pessoa === selected);
    const tInterno = fDados.reduce((s, d) => s + d.qtdInterno, 0);
    const tMeio    = fDados.reduce((s, d) => s + d.qtdMeio,    0);
    const tDia     = fDados.reduce((s, d) => s + d.qtdDia,     0);

    chartTipoUnit = destroyChart(chartTipoUnit);
    chartTipoUnit = new Chart(document.getElementById('chartTipo'), {
        type: 'doughnut',
        data: {
            labels:   ['Interno', 'Meio', 'Dia'],
            datasets: [{ data: [tInterno, tMeio, tDia], backgroundColor: ['#22c55e','#f59e0b','#3b82f6'] }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    });
}

// =============================================================
//  CORRIDA
// =============================================================

function renderRaceUnidade(matriz, pessoas) {
    const mesRef   = getMesReferencia();
    const atual    = matriz[mesRef] || { pontos: {} };
    const track    = document.getElementById('raceTrack');
    if (!track) return;

    const competidores = pessoas
        .map(p => ({ pessoa: p, pts: atual.pontos[p] || 0 }))
        .sort((a, b) => b.pts - a.pts)
        .slice(0, 5);

    const LANE_H   = 56;
    const LANE_PAD = 10;

    track.style.minHeight = (competidores.length * LANE_H + LANE_PAD * 2) + 'px';
    track.innerHTML = '<div class="finish-line"></div>';

    competidores.forEach(({ pessoa, pts }, idx) => {
        const info    = pessoasCoresGlobais[pessoa];
        const posLeft = Math.min((pts / META_CHEGADA) * TRACK_MAX_PCT, TRACK_MAX_PCT);
        const topPx   = idx * LANE_H + LANE_PAD;

        if (idx > 0) {
            const divider = document.createElement('div');
            divider.className = 'lane-divider';
            divider.style.top = (idx * LANE_H) + 'px';
            track.appendChild(divider);
        }

        const car = document.createElement('div');
        car.className = 'car';
        car.innerHTML = `
            <div class="car-emoji">${info.emoji}</div>
            <div class="car-label">
                <span class="car-name" style="border-color:${info.cor};color:${info.cor}">${info.nome}</span>
                <span class="car-pts"  style="color:${info.cor}">${pts} pts</span>
            </div>
        `;
        car.style.left       = posLeft + '%';
        car.style.top        = topPx + 'px';
        car.style.transition = 'left 1.2s cubic-bezier(.4,0,.2,1)';
        track.appendChild(car);
    });
}

// =============================================================
//  GRUPOS PALMAS
// =============================================================

function renderGruposPalmas() {
    const mesRef = getMesReferencia();

    const GRUPOS = {
        'VAREJO / FOOD':           'listaVarejo',
        'AUTOCENTER / POSTO':      'listaAutocenter',
        'ATACADO / DISTRIBUIDORA': 'listaAtacado',
        'FARMA / AGRO':            'listaFarma'
    };

    const pontosPorPessoa = {};
    dadosGlobais
        .filter(d => d.mes === mesRef)
        .forEach(d => {
            if (!pontosPorPessoa[d.pessoa]) {
                pontosPorPessoa[d.pessoa] = { pts: 0, equipe: d.equipe };
            }
            pontosPorPessoa[d.pessoa].pts += d.pontos;
        });

    Object.entries(GRUPOS).forEach(([equipeNome, elId]) => {
        const el = document.getElementById(elId);
        if (!el) return;

        const analistas = Object.entries(pontosPorPessoa)
            .filter(([, v]) => v.equipe === equipeNome)
            .map(([pessoa, v]) => {
                const info = pessoasCoresGlobais[pessoa] || {
                    nome:  formatarNome(pessoa),
                    emoji: '👤',
                    cor:   '#64748b'
                };
                return { ...info, pts: v.pts };
            })
            .sort((a, b) => b.pts - a.pts);

        if (!analistas.length) {
            el.innerHTML = `<li style="color:#94a3b8;font-size:.7rem;text-align:center;padding:8px;">Sem dados.</li>`;
            return;
        }

        el.innerHTML = analistas.map((a, i) => `
            <li style="
                display:flex;
                align-items:center;
                justify-content:space-between;
                padding:4px 8px;
                margin-bottom:3px;
                background:#f8fafc;
                border-radius:6px;
                border-left:3px solid ${a.cor};
            ">
                <div style="display:flex;align-items:center;gap:6px;">
                    <span style="font-size:.65rem;font-weight:800;color:#94a3b8;width:14px;">${i + 1}º</span>
                    <span style="font-size:.85rem;">${a.emoji}</span>
                    <span style="font-size:.75rem;font-weight:600;color:#334155;">${a.nome}</span>
                </div>
                <span style="font-size:.75rem;font-weight:700;color:#1e293b;">
                    ${a.pts} <small style="font-size:.55rem;color:#94a3b8;">pts</small>
                </span>
            </li>
        `).join('');
    });
}

// =============================================================
//  RENDER — VISÃO GERAL
// =============================================================

async function renderGeneralView() {
    const resultados = await Promise.allSettled(
        UNIDADES.map(u => fetchAbaPlanilha(u))
    );

    let dadosTodos = [];
    let ptsUnid    = {};
    UNIDADES.forEach(u => { ptsUnid[u] = 0; });

    resultados.forEach((res, idx) => {
        if (res.status === 'fulfilled' && res.value.length) {
            dadosTodos = dadosTodos.concat(res.value);
            ptsUnid[UNIDADES[idx]] = res.value.reduce((s, d) => s + d.pontos, 0);
        }
    });

    const totalGeral = dadosTodos.reduce((s, d) => s + d.pontos, 0);
    const elTotal = document.getElementById('totalGeralEmpresa');
    if (elTotal) elTotal.textContent = totalGeral;

    chartGeneralUnit = destroyChart(chartGeneralUnit);
    const ctxGenUnit = document.getElementById('chartGeneralUnit');
    if (ctxGenUnit) {
        chartGeneralUnit = new Chart(ctxGenUnit, {
            type: 'bar',
            data: {
                labels:   UNIDADES,
                datasets: [{
                    label: 'Pontos',
                    data:  UNIDADES.map(u => ptsUnid[u]),
                    backgroundColor: ['#3b82f6','#f59e0b','#10b981','#ef4444']
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true } }
            }
        });
    }

    chartGeneralTypes = destroyChart(chartGeneralTypes);
    const ctxPie = document.getElementById('chartGeneralTypes');
    if (ctxPie) {
        chartGeneralTypes = new Chart(ctxPie, {
            type: 'doughnut',
            data: {
                labels:   UNIDADES,
                datasets: [{
                    data:            UNIDADES.map(u => ptsUnid[u]),
                    backgroundColor: ['#3b82f6','#f59e0b','#10b981','#ef4444']
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } }
            }
        });
    }

    const ptsPessoa = {};
    dadosTodos.forEach(d => {
        if (!ptsPessoa[d.pessoa]) ptsPessoa[d.pessoa] = { pts: 0, unidade: d.unidade };
        ptsPessoa[d.pessoa].pts += d.pontos;
    });

    const ranking = Object.keys(ptsPessoa).map(p => {
        const info = pessoasCoresGlobais[p] || { nome: formatarNome(p), emoji: '👤', cor: '#64748b' };
        return { nome: info.nome, emoji: info.emoji, cor: info.cor, pts: ptsPessoa[p].pts, unidade: ptsPessoa[p].unidade };
    }).sort((a, b) => b.pts - a.pts);

    const medalhas = ['🥇','🥈','🥉'];

    const listaEl = document.getElementById('bestAnalystsList');
    if (listaEl) {
        listaEl.innerHTML = ranking.slice(0, 10).map((a, i) => `
            <li style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;margin-bottom:4px;background:#f8fafc;border-radius:6px;border-left:4px solid ${a.cor}">
                <div style="display:flex;align-items:center;gap:8px">
                    <span style="font-size:16px">${medalhas[i] || `<b style="color:#94a3b8;font-size:12px">#${i+1}</b>`}</span>
                    <span style="font-size:14px">${a.emoji}</span>
                    <div>
                        <div style="font-weight:600;color:#1e293b;font-size:13px">${a.nome}</div>
                        <div style="font-size:11px;color:#94a3b8">${a.unidade}</div>
                    </div>
                </div>
                <span style="font-weight:700;color:#1e293b;font-size:14px">${a.pts}<small style="font-size:10px;color:#94a3b8;margin-left:2px">pts</small></span>
            </li>
        `).join('');
    }

    const mesAtual = new Date().getMonth();
    const ptsMes   = {};
    dadosTodos.filter(d => d.mes === mesAtual).forEach(d => {
        if (!ptsMes[d.pessoa]) ptsMes[d.pessoa] = { pts: 0, unidade: d.unidade };
        ptsMes[d.pessoa].pts += d.pontos;
    });

    const rankingMes = Object.keys(ptsMes).map(p => {
        const info = pessoasCoresGlobais[p] || { nome: formatarNome(p), emoji: '👤', cor: '#64748b' };
        return { nome: info.nome, emoji: info.emoji, cor: info.cor, pts: ptsMes[p].pts, unidade: ptsMes[p].unidade };
    }).sort((a, b) => b.pts - a.pts);

    const listaMesEl = document.getElementById('rankingMesAtual');
    if (listaMesEl) {
        listaMesEl.innerHTML = rankingMes.slice(0, 10).map((a, i) => `
            <li style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;margin-bottom:4px;background:#f8fafc;border-radius:6px;border-left:4px solid ${a.cor}">
                <div style="display:flex;align-items:center;gap:8px">
                    <span style="font-size:16px">${medalhas[i] || `<b style="color:#94a3b8;font-size:12px">#${i+1}</b>`}</span>
                    <span style="font-size:14px">${a.emoji}</span>
                    <div>
                        <div style="font-weight:600;color:#1e293b;font-size:13px">${a.nome}</div>
                        <div style="font-size:11px;color:#94a3b8">${a.unidade}</div>
                    </div>
                </div>
                <span style="font-weight:700;color:#1e293b;font-size:14px">${a.pts}<small style="font-size:10px;color:#94a3b8;margin-left:2px">pts</small></span>
            </li>
        `).join('');
    }
}

// =============================================================
//  FETCH DE UMA ABA
// =============================================================

async function fetchAbaPlanilha(unidade) {
    const aba = unidade === 'Geral' ? 'TOTAL' : unidade;
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(aba)}!A1:G300?key=${API_KEY}`;
    const res  = await fetch(url);
    const json = await res.json();
    if (!json.values || json.values.length <= 1) return [];
    return parseAPIData(json.values, unidade === 'Geral' ? null : unidade);
}

// =============================================================
//  ATUALIZAR
// =============================================================

async function atualizar() {
    if (checarViradaDeMes()) return;

    if (!currentTab || currentTab === 'Goiânia') {
        const path = window.location.pathname;
        if      (path.includes('imperatriz')) currentTab = 'Imperatriz';
        else if (path.includes('palmas'))     currentTab = 'Palmas';
        else if (path.includes('araguaina'))  currentTab = 'Araguaína';
        else if (path.includes('geral'))      currentTab = 'Geral';
        else                                   currentTab = 'Goiânia';
    }

    const setStatus     = msg => { const el = document.getElementById('status');     if (el) el.innerHTML   = msg; };
    const setSyncStatus = msg => { const el = document.getElementById('syncStatus'); if (el) el.textContent = msg; };

    try {
        if (currentTab === 'Geral') {
            setStatus('🔄 Carregando visão geral…');
            await renderGeneralView();
            setStatus('✅ Visão Geral carregada');
        } else {
            const dados = await fetchAbaPlanilha(currentTab);
            if (!dados.length) {
                setStatus(`⚠️ Sem dados na aba: ${currentTab}`);
                limparTudo();
                return;
            }
            dadosGlobais = dados;
            setStatus(`✅ Conectado: ${currentTab}`);
            renderUnitView();
        }
        setSyncStatus(`Sincronizado: ${new Date().toLocaleTimeString('pt-BR')}`);
    } catch (e) {
        console.error('Erro na atualização:', e);
        setStatus('<span style="color:red">❌ Erro de Conexão</span>');
    }
}

// =============================================================
//  SELETORES INDIVIDUAIS
// =============================================================

function popularSeletorIndividual() {
    const select = document.getElementById('filtroIndividual');
    if (!select) return;
    const analistas = [...new Set(dadosGlobais.map(d => d.pessoa))];
    select.innerHTML = '';
    analistas.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p;
        opt.text  = pessoasCoresGlobais[p]?.nome || formatarNome(p);
        select.appendChild(opt);
    });
    renderIndividualStats();
}

function renderIndividualStats() {
    const select = document.getElementById('filtroIndividual');
    if (!select || !dadosGlobais.length) return;

    const selected = select.value;
    const fDados   = dadosGlobais.filter(d => d.pessoa === selected);
    const tInterno = fDados.reduce((s, d) => s + d.qtdInterno, 0);
    const tMeio    = fDados.reduce((s, d) => s + d.qtdMeio,    0);
    const tDia     = fDados.reduce((s, d) => s + d.qtdDia,     0);
    const totalOS  = tInterno + tMeio + tDia;
    const pct      = v => totalOS > 0 ? ((v / totalOS) * 100).toFixed(0) : 0;

    const el = document.getElementById('statsIndividualText');
    if (el) {
        el.innerHTML = `
            <div style="text-align:center"><b style="color:#22c55e;font-size:.9rem">${tInterno}</b><p style="font-size:.6rem;margin:0;color:#cbd5e1">Int. (${pct(tInterno)}%)</p></div>
            <div style="text-align:center"><b style="color:#f59e0b;font-size:.9rem">${tMeio}</b><p style="font-size:.6rem;margin:0;color:#cbd5e1">Meio (${pct(tMeio)}%)</p></div>
            <div style="text-align:center"><b style="color:#3b82f6;font-size:.9rem">${tDia}</b><p style="font-size:.6rem;margin:0;color:#cbd5e1">Dia (${pct(tDia)}%)</p></div>
        `;
    }

    chartIndividual = destroyChart(chartIndividual);
    const ctx = document.getElementById('chartIndividual');
    if (!ctx) return;
    chartIndividual = new Chart(ctx, {
        type: 'bar',
        data: {
            labels:   ['Int.', 'Meio', 'Dia'],
            datasets: [{ data: [tInterno, tMeio, tDia], backgroundColor: ['#22c55e','#f59e0b','#3b82f6'], borderRadius: 3 }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { display: false },
                x: { ticks: { color: '#cbd5e1', font: { size: 10 } }, grid: { display: false } }
            }
        }
    });
}

// =============================================================
//  RANKING MENSAL
// =============================================================

function popularSeletorRanking() {
    const selectMes = document.getElementById('filtroMesRanking');
    if (!selectMes) return;

    const mesesComDados = [...new Set(dadosGlobais.map(d => d.mes))].sort((a, b) => a - b);
    const mesRef        = getMesReferencia();

    selectMes.innerHTML = '';
    mesesComDados.forEach(m => {
        const opt    = document.createElement('option');
        opt.value    = m;
        opt.text     = MESES[m];
        opt.selected = m === mesRef;
        selectMes.appendChild(opt);
    });

    if (!selectMes.value && mesesComDados.length) {
        selectMes.value = mesesComDados[mesesComDados.length - 1];
    }

    renderTop10Mensal();
}

function renderTop10Mensal() {
    const selectMes = document.getElementById('filtroMesRanking');
    const listaUl   = document.getElementById('listaTop10Mensal');
    if (!selectMes || !dadosGlobais.length || !listaUl) return;

    const mesSel = parseInt(selectMes.value);
    const pontos = {};

    dadosGlobais.filter(d => d.mes === mesSel).forEach(d => {
        pontos[d.pessoa] = (pontos[d.pessoa] || 0) + d.pontos;
    });

    const ranking = Object.keys(pontos).map(nome => {
        const info = pessoasCoresGlobais[nome] || { nome: formatarNome(nome), emoji: '👤', cor: '#64748b' };
        return { nomeExibicao: info.nome, emoji: info.emoji, cor: info.cor, pts: pontos[nome] };
    }).sort((a, b) => b.pts - a.pts).slice(0, 10);

    if (!ranking.length) {
        listaUl.innerHTML = `<li style="color:#94a3b8;font-size:.7rem;text-align:center;padding:10px">Sem dados.</li>`;
        return;
    }

    listaUl.innerHTML = ranking.map((a, i) => `
        <li style="display:flex;align-items:center;justify-content:space-between;padding:4px 6px;margin-bottom:3px;background:#f8fafc;border-radius:4px;border-left:3px solid ${a.cor}">
            <div style="display:flex;align-items:center;gap:6px">
                <span style="font-weight:800;color:#94a3b8;font-size:.65rem;width:14px">${i+1}º</span>
                <span style="font-size:.85rem">${a.emoji}</span>
                <span style="color:#334155;font-size:.75rem;font-weight:600">${a.nomeExibicao}</span>
            </div>
            <span style="font-weight:700;color:#1e293b;font-size:.75rem">${a.pts} <small style="font-size:.55rem;color:#94a3b8">pts</small></span>
        </li>
    `).join('');
}

// =============================================================
//  INICIALIZAÇÃO
// =============================================================

window.addEventListener('DOMContentLoaded', () => {
    atualizar();
});

setInterval(atualizar,         5 * 60 * 1000);
setInterval(checarViradaDeMes, 1 * 60 * 1000);
# 🏁 Corrida Maluca: dashboard de gamificação

Painel que transforma a produção dos analistas de suporte em uma **corrida**. Cada analista é um carro e anda na pista conforme os pontos do mês. Quem chega aos **200 pontos** cruza a linha de chegada.

O painel lê os dados direto de uma planilha do Google Sheets e se atualiza sozinho a cada 5 minutos. É um site estático (HTML, CSS e JavaScript puros) publicado no Netlify.

🔗 **No ar:** [dashboardgyn.netlify.app](https://dashboardgyn.netlify.app)

![Corrida do mês em Goiânia](docs/corrida.jpg)

---

## ✨ O que tem

### 🏎️ Corrida (Goiânia, Imperatriz e Araguaína)
- **Pista** com os 5 primeiros do mês, marcas de 50, 100 e 150 pts e linha de chegada.
- **Torre de posições** no estilo da Fórmula 1: os pontos de cada um e, menor, quanto falta para alcançar quem está logo à frente. Quem sobe de posição pisca em verde.
- **Replay do mês**: a corrida dia a dia, com as ultrapassagens narradas. Dá para escolher a velocidade (1x, 2x ou 4x) ou arrastar até um dia.
- **Números da unidade**: pontos do mês, projeção até o dia 26, média por analista, comparação com o mês passado no mesmo ponto e OS do mês por tipo.

### 🏆 Pódio (Palmas)
Palmas tem muitos analistas, então aparece como uma premiação:
- **Pódio do mês** e quem vem logo atrás (4º ao 8º).
- **Equipes** (Varejo, Autocenter, Atacado, Farma) disputando entre si pela **média por analista**, para uma equipe pequena competir de igual com uma grande.
- **Ranking completo**, com uma barra até os 200 pontos.

### 🌍 Visão geral
- **Os melhores de todas as unidades** no mesmo pódio.
- **Destaque de cada unidade**: total, média por analista e quem lidera.
- **Top 10** do mês ou do ano, e as unidades comparadas pela média por analista.

![Visão geral](docs/visao-geral.jpg)

### 🎮 Gamificação
- **Feed** de ultrapassagens, recordes e chegadas, com aviso na tela e confete quando alguém passa dos 200.
- **Conquistas** tiradas dos próprios dados: cruzou a chegada, metade do caminho, recorde pessoal, 3 meses no pódio e mais dias inteiros.
- **Nível do ano** pelos pontos acumulados: 🥉 Bronze → 🥈 Prata → 🥇 Ouro → 💎 Diamante.
- **Pódio do mês anterior**.

### 📊 Gráficos (Chart.js)
- Evolução no ano por analista, por equipe ou por unidade (mês a mês ou acumulado), com a linha dos 200.
- De onde vêm os pontos: interno, meio período e dia inteiro.
- Análise individual comparando o mês atual com o anterior.

### 📺 Modo TV e tema
- **Modo TV**: tela cheia, só com a corrida ou o pódio, em letra grande. Ele passa o replay do mês, mostra o "ao vivo" e repete. Abra a página com `?tv` no endereço (ex: `index.html?tv`) para a TV já entrar nesse modo; aperte F11 uma vez para tela cheia.
- **Modo claro e escuro**, com a escolha guardada no navegador.

---

## 🧮 Regras

| Tipo de OS | Pontos |
|---|---|
| Interno | 1 |
| Meio período | 5 |
| Dia inteiro | 10 |

- **Meta (chegada):** 200 pontos no mês.
- **O mês fecha no dia 26.** Dezembro conta de 27/11 a 26/12; no dia 27/12 já começa janeiro. A data da coluna de período da planilha segue essa mesma regra.

---

## 📄 Planilha

Cada unidade é uma aba (`Goiânia`, `Palmas`, `Imperatriz`, `Araguaína`), com as colunas:

| A | B | C | D | E | F | G |
|---|---|---|---|---|---|---|
| ID | ANALISTA | MÊS / PERÍODO (ex: `26/12/2026`) | QTD_INTERNO | EXTERNO_METADE | EXTERNO_DIA | EQUIPE (Palmas) |

A coluna C aceita a data do período ou o nome do mês (`Dez`). Se a coluna A tiver a **data de cada OS**, o replay mostra o mês inteiro dia a dia. Sem isso, cada navegador vai guardando os pontos de cada dia em que o painel ficou aberto, e o replay se forma ao longo do mês.

---

## 🗂️ Arquivos

```
index.html        Goiânia (corrida)
palmas.html       Palmas (pódio + equipes)
imperatriz.html   Imperatriz (corrida)
araguaina.html    Araguaína (corrida)
geral.html        Visão geral
teste.js          Lógica comum: leitura da planilha, pontos, mês do ciclo, telas, replay, modo TV
style.css         Visual de todas as páginas (claro e escuro)
docs/             Imagens do README
```

Cada página diz no `<body>` qual unidade é e como aparece:

```html
<body data-modo="corrida" data-unidade="Goiânia">   <!-- ou data-modo="podio" / "geral" -->
```

---

## 🚀 Rodar e publicar

Não tem build: basta abrir o `index.html` no navegador ou usar o Live Server do VS Code.

Para publicar no Netlify: arraste a pasta, ou um `.zip` com os arquivos na raiz, para **Deploys → Netlify Drop**.

Configurações no começo do `teste.js`:

```js
const META_CHEGADA   = 200;   // pontos para cruzar a chegada
const DIA_FECHAMENTO = 26;    // dia em que o mês fecha
const INTERVALO_SYNC = 5 * 60 * 1000;
const SHEET_ID = '...';       // planilha do Google
const API_KEY  = '...';
```

---

## 🛠️ Tecnologias

HTML · CSS · JavaScript (sem framework) · [Chart.js 4.4.1](https://www.chartjs.org/) · Google Sheets API · Netlify

---

## 👥 Autores

- [Marcos Dutra](https://devmarcosdutra.netlify.app)
- [Rayane Borba](https://rayaneborba.netlify.app)
- [Jhom Pablo](https://jhom.netlify.app)

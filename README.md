# 📋 Gestor de Alocação de Recursos

Aplicação web para gerir a alocação de múltiplos recursos em projetos, com calendário partilhado em tempo real.

## Funcionalidades
- Múltiplos recursos com cores personalizadas
- Calendário semanal e mensal + vista em lista
- Arrastar blocos para mover datas
- Puxar borda inferior para ajustar horas
- Dados partilhados em tempo real (base de dados central)
- Exportação CSV
- Barra de capacidade por recurso ou global

---

## 🚀 Deploy gratuito no Railway (recomendado)

### Passo 1 – Criar repositório GitHub
1. Vai a [github.com](https://github.com) → **New repository**
2. Nome: `alocacao-recurso` → **Public** → **Create repository**
3. Faz upload de todos os ficheiros desta pasta

### Passo 2 – Criar conta Railway
1. Vai a [railway.app](https://railway.app)
2. Clica **"Start a New Project"**
3. Escolhe **"Deploy from GitHub repo"**
4. Autoriza o GitHub e seleciona o repositório `alocacao-recurso`

### Passo 3 – Configurar volume para a base de dados
1. No projeto Railway, clica em **"New"** → **"Volume"**
2. Nome: `data`, Mount path: `/app/data`
3. Em **Settings** do serviço, adiciona variável de ambiente:
   - `DB_PATH` = `/app/data/data.db`

### Passo 4 – Obter o link
1. Vai a **Settings** → **Networking** → **Generate Domain**
2. O link público fica disponível imediatamente

### Partilhar com a equipa
Envia o link gerado. Todos os membros da equipa veem e editam os mesmos dados.

---

## 💻 Correr localmente

```bash
npm install
npm start
```

Abre o browser em: http://localhost:3000

---

## Estrutura do projeto

```
alocacao-app/
├── server.js          # Backend Node.js + SQLite
├── package.json
├── Procfile           # Para Railway
├── .gitignore
└── public/
    └── index.html     # Frontend completo
```

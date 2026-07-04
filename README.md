# Debora Hair — Agendamento

Sistema de agendamento do salão, com backend em Node.js + Express e banco de dados SQLite.

## Rodando localmente / no Replit

```
npm install
npm start
```

O servidor sobe em `http://localhost:3000` e já serve o `index.html`. No Replit, basta importar o repositório — o arquivo `.replit` já configura o comando de start.

## Estrutura

- `server.js` — servidor Express e rotas da API
- `db.js` — schema do SQLite e dados iniciais (serviços e profissionais)
- `index.html` — front-end (consome a API via `fetch`)
- `data.db` — banco de dados (criado automaticamente na primeira execução, não versionado)

## API

- `GET /api/services` — lista de serviços
- `GET /api/stylists` — lista de profissionais
- `GET /api/availability?date=AAAA-MM-DD&stylistId=` — horários disponíveis num dia
- `GET /api/appointments?date=AAAA-MM-DD` — agendamentos de um dia
- `POST /api/appointments` — cria um agendamento `{ serviceId, stylistId, date, time, clientName }`
- `GET /api/stats?date=AAAA-MM-DD` — estatísticas do painel da dona
- `GET/PUT /api/settings/online-booking` — liga/desliga o agendamento online

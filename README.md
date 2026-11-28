# KTmorgan Finanças

Controle de finanças pessoais: registre gastos e receitas, acompanhe o saldo do mês, gastos por categoria, orçamentos e relatórios dos últimos 6 meses.

- **Funciona offline** (PWA): depois da primeira visita o site abre sem internet e continua salvando.
- **Dados no seu aparelho**: tudo fica no navegador (localStorage). Use *Fazer backup* / *Restaurar backup* para levar os dados para outro aparelho.
- **Instalável**: no celular, "Adicionar à tela inicial"; no computador, o ícone de instalar na barra de endereço.

## Rodar localmente

```bash
npm install
npm run dev        # desenvolvimento
npm run build      # gera o site estático em out/ (com o service worker)
npm start          # serve out/
```

## Publicar no GitHub Pages

```bash
./scripts/deploy-pages.sh
```

Gera o site com `NEXT_PUBLIC_BASE_PATH=/ktmorgan` e envia `out/` para a branch `gh-pages`.

## Estrutura

- `components/ui/finance-dashboard.tsx`: o app (views, gráficos, diálogos, estilos). Cores personalizáveis via prop `colors` / `financePresets`.
- `lib/finance.ts`: modelo de dados, categorias, armazenamento local e dados de exemplo.
- `scripts/gen-sw.mjs`: gera o service worker com a lista de arquivos para uso offline.
- `artifact/`: versão de página única para claude.ai (dados salvos na conta).

# Benigno Soluções — Sistema de Gestão de Competências

Projeto acadêmico da PUC Goiás (2026/2) para o cenário da **RH Soluções**: metas, competências, desempenho e satisfação de colaboradores. Sistema análogo de referência: Culture Amp.

**Demonstração:** https://lucasrikelmi.github.io/benigno-gestao-competencias/

A demonstração é o front-end real com uma API simulada no navegador, com dados fictícios e sem banco. O painel "demo", no canto inferior, entra em cada perfil (Colaborador, Gestor, RH, Diretoria e Administração) e troca de perfil sem sair. Nada é gravado: ao recarregar, os dados voltam ao estado inicial. Ela mostra as telas e as regras do cliente. Não demonstra o back-end, a persistência nem a segurança do servidor.

## Quadros Kanban (GitHub Projects)

- [Benigno.log](https://github.com/users/grazidsm/projects/1/views/1): requisitos (pasta `requisitos/`).
- [SoftwareWeb.log](https://github.com/users/LucasRikelmi/projects/1): arquitetura, front-end e back-end (APS).

Os quadros continuam nos repositórios de origem e apontam para as issues e os PRs originais.

## Estrutura

| Pasta | Conteúdo |
|---|---|
| [requisitos/](requisitos/) | Engenharia de requisitos: visão, especificação, casos de uso, custos, questionários, entrevistas e protótipo |
| [aps/](aps/) | Documento de arquitetura web (seções, diagramas, gestão e apêndices) |
| [docs/](docs/) | Telas do protótipo, diagramas de estado e seções do front-end |
| [app/front/](app/front/) | Front-end em HTML, CSS e JavaScript sem framework |
| [app/back/](app/back/) | API em Node.js/Express com PostgreSQL |

## Como executar

**Front-end com API simulada** (não precisa de banco):

```bash
cd app/front
node dev/servidor.mjs   # http://127.0.0.1:8080/
```

Usuários de teste em [app/front/README.md](app/front/README.md).

**Back-end** (Node.js 20 ou superior e PostgreSQL): configure o `.env` a partir de `app/back/.env.example` e siga [app/back/README.md](app/back/README.md). As migrações estão em `app/back/database/`.

> **Situação:** o front e o back foram integrados à `main` na unificação, **sem execução nem teste nessa etapa**. O PR do front não havia sido mergeado no repositório original e o back-end não tinha PR.

## Equipe

- Lucas Rikelmi (`LucasRikelmi`)
- Grazieli da Silva Macedo (`grazidsm`)
- André Alancardete (`alancardete`)
- Kamilly Benigno (`kamy-beningo`)

## Origem e rastreabilidade

Este repositório unifica [aps-arquitetura](https://github.com/LucasRikelmi/aps-arquitetura) e [BenignoSolucoes](https://github.com/grazidsm/BenignoSolucoes). **Os originais são a evidência primária.**

- Os commits mantêm autor, data e SHA. Os merges de unificação foram feitos em 29/12/2026.
- [109 issues](https://github.com/LucasRikelmi/benigno-gestao-competencias/issues?q=is%3Aissue) e [126 PRs](https://github.com/LucasRikelmi/benigno-gestao-competencias/pulls?q=is%3Apr) foram recriados. Como recriação, constam no GitHub em nome de `LucasRikelmi` e com a data de 29/12/2026.
- Autor, datas, aprovações, merge e responsáveis originais estão no topo de cada item. Aprovações aparecem como texto; itens sem aprovação registrada estão indicados.
- Filtros: `label:origem:aps`, `label:origem:benigno` e, nos PRs, `label:autor:<login>`.
- PRs apontam para branches `pr/<origem>-<número>/base`, e não para a `main`. As demais branches originais têm o prefixo `aps/` ou `benigno/`.

## Uso de IA

O projeto usou o Claude (Anthropic), registrado nos commits, nos itens do documento e no apêndice de prompts. A unificação deste repositório também foi executada com o Claude.

## Contribuição

Fluxo da equipe em [CONTRIBUTING.md](CONTRIBUTING.md). Histórico da reorganização em [docs/historico/README-aps.md](docs/historico/README-aps.md).

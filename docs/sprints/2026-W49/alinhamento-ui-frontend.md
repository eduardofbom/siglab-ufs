# Alinhamento de Identidade Visual / UI do Frontend — SIGLab-UFS (`2026-W49`)

**Origem:** Sessão 3 de `grill-me` (6/6 perguntas concluídas em `2026-12-03`)  
**Status:** Aprovado pelo usuário — autorização concedida para iniciar `sprint-development`.

---

## 1. Requisitos Visuais Confirmados
- Design System consistente em Tailwind CSS v4 (`@theme` + tokens semânticos CSS para Light/Dark mode).
- Identidade alinhada à Universidade Federal de Sergipe (UFS) com clareza de produto SaaS moderno e legibilidade em projetor.

## 2. Decisões Fechadas (Acordadas com o Usuário)

| # | Tema | Decisão Acordada |
| :-: | :--- | :--- |
| 1 | **Direção Estética & Paleta** | **Institucional UFS Moderno ("Academic SaaS"):** base clara `#F8FAFC`, superfícies brancas com bordas sutis `#E2E8F0`, cor primária **Azul UFS** (`#0F3D73` / `#1D4ED8`) e acento técnico **Ciano/Teal** (`#0891B2`). |
| 2 | **Tema de Cor & Console SQL** | **Light Mode padrão** + **toggle Light/Dark global no header** (persistido em `localStorage`). Blocos de código SQL e consoles dos simuladores no Raio-X sempre em tema escuro (`#0B1220` / `slate-950`). |
| 3 | **Tipografia** | **`Plus Jakarta Sans`** (títulos e marca) + **`Inter`** (interface e tabelas) + **`JetBrains Mono`** (SQL, `SQLSTATE`, horários e matrículas com `tabular-nums`), com fallbacks de sistema. |
| 4 | **Shell (Sidebar + Header)** | **Sidebar institucional escura** (Azul UFS profundo `#0B2545`, `256px` fixa em desktop e drawer retrátil em mobile) + **Header superior limpo** com título da página, toggle Light/Dark e menu do usuário (com atalho de troca rápida demo). |
| 5 | **Status, Agenda & Heatmap** | Blocos da Agenda em **superfícies suaves (*soft tints*) + borda esquerda espessa**: `confirmada` em **Esmeralda**, `pendente` em **Âmbar** (com ícone de relógio), `cancelada` em **Rose/Slate** riscado; recorrência com micro-badge `Repeat`. **Heatmap** em gradiente **Ciano → Azul UFS profundo** calibrado para Light e Dark mode. |
| 6 | **Tela de Login & Acabamento** | **Login centralizado minimalista** (card único central sobre fundo com gradiente institucional sutil, sem painel lateral, com formulário real + 3 cards clicáveis das contas demo). Acabamento global com `rounded-xl` (`12px`), sombras suaves, **skeleton loaders** animados e **empty states** ilustrados com `lucide-react`. |

## 3. Tokens Semânticos Planejados (`frontend/src/index.css`)
- Light mode: `--bg-canvas: #F8FAFC`, `--bg-surface: #FFFFFF`, `--bg-subtle: #F1F5F9`, `--border-default: #E2E8F0`, `--text-primary: #0F172A`, `--text-secondary: #475569`.
- Dark mode (`.dark`): `--bg-canvas: #090F1D`, `--bg-surface: #111827`, `--bg-subtle: #1E293B`, `--border-default: #1F2937`, `--text-primary: #F8FAFC`, `--text-secondary: #94A3B8`.
- Brand & Sidebar: `--ufs-navy: #0B2545`, `--ufs-blue: #0F3D73`, `--ufs-blue-bright: #1D4ED8`, `--ufs-cyan: #0891B2`.
- Console SQL (sempre escuro): `#0B1220` com destaque de sintaxe legível e badges de `SQLSTATE`.

## 4. Riscos e Tradeoffs
- **Suporte a Dark Mode com Recharts e Heatmap:** cores hardcoded em SVG do Recharts quebram contraste no Dark Mode — mitigado usando hook `useTheme()` ou variáveis CSS nos eixos, grids e tooltips do Recharts e classes `dark:` dedicadas no Heatmap.
- **Google Fonts offline/bloqueado:** fallback limpo configurado (`system-ui`, `ui-monospace`) para nunca quebrar layout.

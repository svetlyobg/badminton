**Български** | [English](README.md)

# Бадминтон (POV Badminton)

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-2ea44f?style=for-the-badge)](https://svetlyobg.github.io/badminton/)
[![three.js](https://img.shields.io/badge/three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-f4d35e?style=for-the-badge)](LICENSE)

Бадминтон (федербал) от първо лице в слънчев български селски двор. Прототип със собствена физика на перцето (квадратично въздушно съпротивление), реални размери на единичен корт, автоматични удари според височината на контакта, AI противник (**Ванко**) и интерфейс на български и английски.

**Играй онлайн:** [https://svetlyobg.github.io/badminton/](https://svetlyobg.github.io/badminton/)

![Скрийншот от играта POV Badminton](docs/screenshot.png)

## Основни характеристики
- **Реалистична физика на перцето:** квадратично въздушно съпротивление ($v_t \approx 6.8\text{ m/s}$), фиксирана стъпка `1/240 s` (RK2), коркът винаги сочи по посоката на полета, сблъсъци с мрежата и земята.
- **Удари според височината:**
  - **Над главата (`≥ 2.0 m`):** Висок (`CLEAR`), Скъсен (`Shift`), Забиване (десен клик)
  - **Средна височина (`1.0–2.0 m`):** Драйв (`DRIVE`), Бутане (`Shift`)
  - **Отдолу (`< 1.0 m`):** Вдигане (`LIFT`), На мрежата (`Shift`)
- **AI противник (Ванко):** предсказва траекторията със същата физика, с нива Лесно / Нормално / Трудно.
- **Правила и точкуване:** до 21 точки (разлика 2, таван 30), сервис отдолу по диагонал от правилното сервис поле, отчитане на аут, мрежа и точка.
- **Двуезичен интерфейс:** превключване **BG / EN** от началния екран и от паузата.

## Управление

| Действие | Лесен режим (по подразбиране) | Ръчен режим (`M` за смяна) |
| --- | --- | --- |
| Движение в твоята половина | `W A S D` / Стрелки | `W A S D` / Стрелки |
| Прицел / Движение на ракетата | Мишка (мести маркера за целене) | Мишка (движи и замахва ракетата) |
| Удар / Сервис | Ляв клик (`Space` за сервис) | Бърз замах с мишката (`Space` за сервис) |
| Скъсен / Бутане / На мрежата | `Shift` + Ляв клик | `Shift` + Замах |
| Забиване (само над главата) | Десен клик | Задръж ляв клик + Замах |
| Смяна Лесен / Ръчен режим | `M` | `M` |
| Пауза / Отключване на мишката | `Esc` | `Esc` |

## Локално стартиране

```bash
npm install
npm run dev
```

Билд за продукция:

```bash
npm run build
```

## Лиценз

[MIT License](LICENSE) — Copyright (c) 2026 Svetlozar Kosev

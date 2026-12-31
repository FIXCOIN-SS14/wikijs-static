# Визуальная спецификация Wiki.js 2 (default theme)

Источник: исходники `requarks/wiki` v2.5.315 (`client/themes/default`, `client/components`,
`client/client-app.js`, `client/scss`). Используется как эталон для статической копии.

## Палитра

| Элемент | Значение |
|---|---|
| Верхняя панель (nav-header) | `#000000`, variant dark |
| Сайдбар | primary `#1976D2`, белый текст |
| Верхняя полоска сайдбара (mixed) | `#1565C0`, кнопки `#1976D2` |
| Primary / accent | `#1976D2` / `#82B1FF` (стоковый Vuetify theme) |
| Тёмная тема сайдбара | `#1C1C1C` |
| Фон контента | `#FFFFFF` |
| Полоса заголовка страницы | `#F5F5F5` |
| Полоса breadcrumbs | `#EEEEEE` |
| Футер | `#EEEEEE` |
| Ссылки | `#1976D2` |
| Текст | `#424242` |
| h1 в контенте | `#1565C0`, подчёркивание 2px градиент primary→transparent |
| Inline code | фон `#E8EAF6`, текст `#283593` |
| Блок кода | фон `#212121`, белый текст, radius 5px, padding `1rem 1rem 1rem 3rem`, Prism dark |

## Типографика

- Roboto 400/500/700, Roboto Mono для кода.
- body 16px / 1.5 (Vuetify body-1).
- Заголовок страницы `.headline`: 24px (2rem), weight 400, `#424242`.
- Описание `.caption` 12px; карточные подписи `.overline` 10px, caps, letter-spacing `.1667em`.
- Параграфы: `padding-top: 1rem`.

## Раскладка

- Хедер 64px фиксированный: логотип-аватар 34px, название, по центру — скруглённое
  поле поиска (solo, rounded), справа — меню действий страницы, новая страница,
  шестерёнка админа, аватар аккаунта.
- Сайдбар: Vuetify drawer 256px, `app clipped`, под хедером; авто-открыт при ≥960px,
  временный при <600px; кнопка-переключатель (синий FAB, слева снизу) на ≤md.
- Панель breadcrumbs: dense 48px, иконка home + текстовые кнопки, разделители «/».
- Полоса заголовка: фиксированной высоты 90px, блок заголовка смещён под колонку TOC.
- Контент: `v-container fluid`, без max-width, отступы ~20px.
- Колонка TOC: 3/12 (lg) или 2/12 (xl), sticky с top 64px. **По умолчанию слева**
  (`sdPosition: left`; варианты hidden/left/right).
- Футер: `v-footer inset`, по центру caption «Powered by Wiki.js».

## Действия страницы

- Справа сверху — ОДНО меню (иконка `mdi-file-document-edit-outline`), пункты по порядку:
  View, Edit, History, View Source, Convert, Duplicate, Move, Delete.
- Снизу справа — speed dial с карандашом: History, Source (`mdi-code-tags`), Convert,
  Duplicate, Move, Delete (красная корзина).

## Дерево навигации

- Тёмный (`v-list dense`) на primary; пункт: иконка 24px MDI + текст
  (`mdi-folder` для папок, `mdi-text-box` для страниц); группы — `v-subheader`.
- Browse-режим: `mdi-folder-open` 18px, отступ `padding-left: idx*8px`.
- MIXED-режим: кнопка Home + переключатель Browse / Main Menu.

## Редактор

- Панель инструментов (синяя, dense), порядок: Bold, Italic, Strikethrough,
  Heading (H1–H6), Subscript, Superscript, Blockquote (quote/info/success/warning/danger),
  Unordered list, Ordered list, Inline code, Keyboard key, Horizontal rule, spacer,
  spellcheck, preview toggle.
- Левая рейка: вставить ссылку, ассеты, диаграмма, fullscreen, помощь.
- Превью — переключаемая боковая панель; fullscreen через `mdi-arrow-expand-all`.

## Поиск

- Поле в центре хедера; на мобильных — лупа, открывающая вторую строку хедера.
- Результаты — фиксированный оверлей под хедером (`top: 64px`, `height: calc(100% - 64px)`),
  фон `rgba(0,0,0,.9)`, max-width 1024px; строки в белом скруглённом (7px) списке:
  иконка, заголовок, описание, путь, чип локали; подсвеченная строка — градиент
  white→orange; подсказки «Did you mean»; пагинация.

## Характерные детали

- Чёрная полоса сверху + ярко-синий сайдбар + белая полоса заголовка.
- Заголовки с градиентным подчёркиванием.
- Синие градиентные шапки модалок высотой 60px (`v-dialog` стили).
- Анимации fadeInUp.
- Футер «Powered by Wiki.js».
- Отдельного виджета пользователя в сайдбаре нет — аккаунт справа сверху.
- Создание страницы — через диалог выбора места.

## Версии библиотек

- Vue 2.6.14, Vuetify 2.3.15 — стоковые настройки Vuetify 2; кастомны только цвета
  темы и CSS-вставки `themes/default/scss/app.scss`.

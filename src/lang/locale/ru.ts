// Перевод на русский язык

// @ytatichno Сафронов Максим
// https://github.com/ytatichno

// Микко Ведру
// https://github.com/mikkovedru

// Калашников Иван
// https://github.com/Steindvart
import { IBaseLocale } from "src/lang/base-locale";
import en from "src/lang/locale/en";
import { RU_MESSAGES } from "src/lang/messages/ru";

const ru: IBaseLocale = {
    ...en,
    ...RU_MESSAGES,
    language: "ru",
    languageName: "Русский",
    // flashcard-modal.tsx
    DECKS: "Колоды",
    DUE_CARDS: "Повторяемые карточки",
    NEW_CARDS: "Новые карточки",
    TOTAL_CARDS: "Всего карточек",
    BACK: "Назад",
    SKIP: "Пропустить",
    EDIT_CARD: "Редактировать карточку",
    RESET_CARD_PROGRESS: "Сбросить прогресс карточки",
    HARD: "Сложно",
    GOOD: "Нормально",
    EASY: "Легко",
    SHOW_ANSWER: "Показать ответ",
    CARD_PROGRESS_RESET: "Сбросить прогресс изучения карточки",
    SAVE: "Сохранить",
    CANCEL: "Отмена",
    NO_INPUT: "Пустой ввод.",
    CURRENT_EASE_HELP_TEXT: "Текущий прогресс: ",
    CURRENT_INTERVAL_HELP_TEXT: "Текущий интервал: ",
    CARD_GENERATED_FROM: "Сгенерированно из: ${notePath}",

    // main.ts
    OPEN_NOTE_FOR_REVIEW: "Открыть заметку для изучения",
    REVIEW_CARDS: "Изучать карточки",
    REVIEW_DIFFICULTY_FILE_MENU: "Изучение: ${difficulty}",
    REVIEW_NOTE_DIFFICULTY_CMD: "Изучать заметку как ${difficulty}",
    CRAM_ALL_CARDS: "Зубрить все карточки в этой колоде",
    REVIEW_ALL_CARDS: "Изучать все карточки во всех заметках",
    REVIEW_CARDS_IN_NOTE: "Изучать карточки в этой заметке",
    CRAM_CARDS_IN_NOTE: "Зубрить карточки в этой заметке",
    VIEW_STATS: "Посмотреть статистику",
    OPEN_REVIEW_QUEUE_VIEW: "Открыть очередь повторения заметок на боковой панели",
    STATUS_BAR: "Повторить: ${dueNotesCount} заметок, ${dueFlashcardsCount} карточек",
    SYNC_TIME_TAKEN: "Синхронизация заняла ${t}мс",
    NOTE_IN_IGNORED_FOLDER: "Заметка сохранена в игнорируемую папку (см. настройки).",
    PLEASE_TAG_NOTE: "Для изучения, пожалуйста, правильно пометьте заметку тегом (см. настройки).",
    RESPONSE_RECEIVED: "Ответ получен.",
    NO_DECK_EXISTS: "Не существует уровня ${deckName}",
    ALL_CAUGHT_UP: "Молодец! Ты справился и дошел до конца! :D",

    // scheduling.ts
    DAYS_STR_IVL: "${interval} дней",
    MONTHS_STR_IVL: "${interval} месяцев",
    YEARS_STR_IVL: "${interval} годов",
    DAYS_STR_IVL_MOBILE: "${interval}д.",
    MONTHS_STR_IVL_MOBILE: "${interval}м.",
    YEARS_STR_IVL_MOBILE: "${interval}г.",

    // settings.ts
    GROUP_TAGS_FOLDERS: "Теги и папки",
    GROUP_FLASHCARD_REVIEW: "Повторение карточек",
    GROUP_FLASHCARD_SEPARATORS: "Разделители карточек",
    GROUP_FLASHCARDS_NOTES: "Карточки и заметки",
    GROUP_CONTRIBUTING: "Участие в проекте",
    CHECK_WIKI: 'Для дополнительной информации посетите: <a href="${wikiUrl}">wiki</a>.',
    GITHUB_DISCUSSIONS:
        'Visit the <a href="${discussionsUrl}">discussions</a> section for Q&A help, feedback, and general discussion.',
    GITHUB_ISSUES:
        'Raise an issue <a href="${issuesUrl}">here</a> if you have a feature request or a bug report.',
    GITHUB_SOURCE_CODE:
        'The project\'s source code is available on <a href="${githubProjectUrl}">GitHub</a>.',
    CODE_CONTRIBUTION_INFO:
        '<a href="${codeContributionUrl}">Here\'s</a> how to contribute code to the plugin.',
    TRANSLATION_CONTRIBUTION_INFO:
        '<a href="${translationContributionUrl}">Here\'s</a> how to translate the plugin to another language.',
    FOLDERS_TO_IGNORE: "Игнорируемые папки",
    OBSIDIAN_INTEGRATION: "Интеграция с Obsidian",
    FLASHCARDS: "Карточки",
    FLASHCARD_EASY_LABEL: 'Текст кнопки "Легко"',
    FLASHCARD_GOOD_LABEL: 'Текст кнопки "Нормально"',
    FLASHCARD_HARD_LABEL: 'Текст кнопки "Сложно"',
    FLASHCARD_EASY_DESC: 'Настроить ярлык для кнопки "Легко"',
    FLASHCARD_GOOD_DESC: 'Настроить ярлык для кнопки "Нормально"',
    FLASHCARD_HARD_DESC: 'Настроить ярлык для кнопки "Сложно"',
    REVIEW_BUTTON_DELAY: "Задержка кнопок (мс)",
    FLASHCARD_TAGS: "Теги карточек",
    FLASHCARD_TAGS_DESC:
        "Укажите теги разделенные Enter-ом или пробелом, например: #flashcards #deck2 #deck3.",
    CONVERT_FOLDERS_TO_DECKS: "Конвертировать папки в уровни и подуровни?",
    CONVERT_FOLDERS_TO_DECKS_DESC: "Это альтернатива описанному выше варианту тегов флэш-карт",
    INLINE_SCHEDULING_COMMENTS: "Сохранять комментарий планирования на последней строке карточки?",
    INLINE_SCHEDULING_COMMENTS_DESC:
        "Включение этой настройки сделает так, что HTML комментарии не будут ломать форматирование списка.",
    BURY_SIBLINGS_TILL_NEXT_DAY: "Прятать родственные карточки до следующего дня?",
    BURY_SIBLINGS_TILL_NEXT_DAY_DESC:
        "Родственные карточки - те, которые образованы из одного текста, пример: карточки с пропусками ([...])",
    SHOW_CARD_CONTEXT: "Показывать контекст (уровень) в карточках (во время повторения)?",
    SHOW_CARD_CONTEXT_DESC: "пример: Title > Heading 1 > Subheading > ... > Subheading",
    SHOW_INTERVAL_IN_REVIEW_BUTTONS: "Показывать время следующего повторения на кнопках",
    CARD_MODAL_HEIGHT_PERCENT: "Высота карточки в процентах",
    CARD_MODAL_SIZE_PERCENT_DESC:
        "Если пользуетесь мобильным телефоном, выставьте 100%. Иначе у вас будут огромные изображения",
    RESET_DEFAULT: "Настройки по-умолчанию",
    CARD_MODAL_WIDTH_PERCENT: "Ширина карточки в процентах",
    RANDOMIZE_CARD_ORDER: "Случайный порядок карт во время изучения?",
    REVIEW_CARD_ORDER_WITHIN_DECK: "Порядок отображения карт колоды во время изучения",
    REVIEW_CARD_ORDER_NEW_FIRST_SEQUENTIAL:
        "Последовательно внутри колоды (сначала все новые карты)",
    REVIEW_CARD_ORDER_DUE_FIRST_SEQUENTIAL:
        "Последовательно внутри колоды (сначала все повторяемые карты)",
    REVIEW_CARD_ORDER_NEW_FIRST_RANDOM: "Случайно внутри колоды (сначала все новые карты)",
    REVIEW_CARD_ORDER_DUE_FIRST_RANDOM: "Случайно внутри колоды (сначала все повторяемые карты)",
    REVIEW_CARD_ORDER_RANDOM_DECK_AND_CARD: "Случайная карта из случайной колоды",
    REVIEW_DECK_ORDER: "Порядок отображения колод во время изучения",
    REVIEW_DECK_ORDER_PREV_DECK_COMPLETE_SEQUENTIAL:
        "Последовательно  (после изучения всех карт из предыдущей колоды)",
    REVIEW_DECK_ORDER_PREV_DECK_COMPLETE_RANDOM:
        "Случайно (после изучения всех карт из предыдущей колоды)",
    REVIEW_DECK_ORDER_RANDOM_DECK_AND_CARD: "Случайная карта из случайной колоды",
    DISABLE_CLOZE_CARDS: "Выключить карты с пропусками (пример: [...])?",
    CONVERT_CLOZE_PATTERNS_TO_INPUTS: "Превращать пропуски в поля ввода",
    CONVERT_HIGHLIGHTS_TO_CLOZES: "Конвертировать ==выделенный текст== в пропуски (пример: [...])?",
    CONVERT_HIGHLIGHTS_TO_CLOZES_DESC:
        'Добавить/удалить <code>${defaultPattern}</code> в ваши "Шаблоны пропусков"',
    CONVERT_BOLD_TEXT_TO_CLOZES: "Конвертировать **жирный текст** в пропуски (пример: [...])?",
    CONVERT_BOLD_TEXT_TO_CLOZES_DESC:
        'Добавить/удалить <code>${defaultPattern}</code> в ваши "Шаблоны пропусков"',
    CONVERT_CURLY_BRACKETS_TO_CLOZES:
        "Конвертировать {{фигурные скобки}} в пропуски (пример: [...])?",
    CONVERT_CURLY_BRACKETS_TO_CLOZES_DESC:
        'Добавить/удалить <code>${defaultPattern}</code> в ваши "Шаблоны пропусков"',
    CLOZE_PATTERNS: "Шаблоны пропусков",
    CLOZE_PATTERNS_DESC:
        'Введите шаблоны пропусков, разделенные переводами строк. Check the <a href="${docsUrl}">wiki</a> for guidance.',
    INLINE_CARDS_SEPARATOR: "Разделитель для внутристрочных карточек",
    FIX_SEPARATORS_MANUALLY_WARNING:
        "Внимание! После изменения этого вам придётся вручную редактировать уже существующие карточки",
    INLINE_REVERSED_CARDS_SEPARATOR: "Разделитель для обратных внутристрочных карточек",
    MULTILINE_CARDS_SEPARATOR: "Разделитель для многострочных карточек",
    MULTILINE_REVERSED_CARDS_SEPARATOR: "Разделитель для обратных многострочных карточек",
    MULTILINE_CARDS_END_MARKER: "Символы, обозначающие конец клозов и многострочных карточек",
    NOTES: "Заметки",
    NOTE: "Заметка",
    REVIEW_PANE_ON_STARTUP: "Включить панель изучения карточек при запуске программы",
    TAGS_TO_REVIEW: "Теги для изучения",
    TAGS_TO_REVIEW_DESC:
        "Введите теги, разделенные Enter-ами или пробелами, например: #review #tag2 #tag3.",
    OPEN_RANDOM_NOTE: "Открыть случайную заметку для изучения",
    OPEN_RANDOM_NOTE_DESC: "Если выключить, то заметки будут отсортированы по важности (PageRank).",
    AUTO_NEXT_NOTE: "После изучения автоматически открывать следующую заметку",
    ENABLE_FILE_MENU_REVIEW_OPTIONS:
        "Включите параметры обзора в меню Файл (т.е.: Изучение: Легко, Нормально, Сложно)",
    ENABLE_FILE_MENU_REVIEW_OPTIONS_DESC:
        "Если вы отключите параметры обзора в меню Файл, вы сможете просматривать свои заметки с помощью команд плагина и, если вы их задали, соответствующих горячих клавиш.",
    MAX_N_DAYS_REVIEW_QUEUE: "Наибольшее количество дней для отображение на панели справа",
    MIN_ONE_DAY: "Количество дней не меньше 1.",
    VALID_NUMBER_WARNING: "Пожалуйста, введите подходящее число.",
    UI: "Интерфейс",
    OPEN_IN_TAB: "Открывать в новой вкладке",
    SHOW_STATUS_BAR: "Показывать строку состояния",
    SHOW_STATUS_BAR_DESC:
        "Turn this off to hide the flashcard's review status in Obsidian's status bar",
    SHOW_RIBBON_ICON: "Показывать значок на ленте",
    INITIALLY_EXPAND_SUBDECKS_IN_TREE:
        "Деревья колод должны изначально отображаться как развернутые",
    INITIALLY_EXPAND_SUBDECKS_IN_TREE_DESC:
        "Отключите этот параметр, чтобы свернуть вложенные колоды на одной карточке. Полезно, если у вас есть карты, которые принадлежат многим колодам в одном файле.",
    ALGORITHM: "Алгоритм",
    CHECK_ALGORITHM_WIKI:
        'За дополнительной информацией обращайтесь к <a href="${algoUrl}">реализация алгоритма</a>.',
    SM2_OSR_VARIANT: "Вариант SM-2 от OSR",
    BASE_EASE: "Базовая Лёгкость",
    BASE_EASE_DESC: "минимум = 130, предпочтительно около 250.",
    BASE_EASE_MIN_WARNING: "Лёгкость должна быть минимум 130.",
    LAPSE_INTERVAL_CHANGE:
        'Изменение интервала при выборе "Сложно" во время изучения карточки/заметки',
    LAPSE_INTERVAL_CHANGE_DESC: "новыйПромежуток = старыйПромежуток * изменениеПромежутка / 100.",
    EASY_BONUS: "Легко: бонус",
    EASY_BONUS_DESC:
        "Бонус за Легко позволяет вам установить разницу в промежутках между ответами Хорошо и Легко на карточке/заметке (мин. = 100%).",
    EASY_BONUS_MIN_WARNING: 'Бонус за "Легко" должен быть не меньше 100.',
    LOAD_BALANCE: "Включить балансировку нагрузки",
    MAX_INTERVAL: "Максимальный интервал повторения в днях",
    MAX_INTERVAL_DESC:
        "Позволяет вам устанавливать верхнюю границу на интервал повторения (по умолчанию = 100 лет).",
    MAX_INTERVAL_MIN_WARNING: "Максимальный интервал должен быть не меньше 1.",
    MAX_LINK_CONTRIB: "Максимальный вклад связи (ссылки)",
    MAX_LINK_CONTRIB_DESC:
        'Максимальный вклад среднего значения "Лёгкости" связанных заметок в начальную "Лёгкость".',
    LOGGING: "Журналирование",
    DISPLAY_SCHEDULING_DEBUG_INFO: "Отображать отладочную информацию в консоли разработчика",
    DISPLAY_PARSER_DEBUG_INFO: "Показывать отладку парсера в консоли разработчика",
    SCHEDULING: "Планирование",
    EXPERIMENTAL: "Экспериментальное",
    HELP: "Справка",

    // sidebar.ts
    NOTES_REVIEW_QUEUE: "Очередь заметок на повторение",
    CLOSE: "Закрыть",
    NEW: "Новые",
    YESTERDAY: "Вчерашние",
    TODAY: "Сегодняшние",
    TOMORROW: "Завтрашние",

    // stats-modal.tsx
    STATS_TITLE: "Статистика",
    MONTH: "Месяц",
    QUARTER: "Квартал",
    YEAR: "Год",
    LIFETIME: "Всё время",
    FORECAST: "Прогноз",
    FORECAST_DESC: "Количество карточек предстоящих для повторения",
    SCHEDULED: "Запланировано",
    DAYS: "Дни",
    NUMBER_OF_CARDS: "Количество карточек",
    REVIEWS_PER_DAY: "Среднее количество: ${avg} повторений в день",
    INTERVALS: "Интервалы",
    INTERVALS_DESC: "Промежутки времени до следующего показа карточек во время повторения",
    COUNT: "Количество",
    INTERVALS_SUMMARY: "Средний промежуток: ${avg}, Самый длинный промежуток: ${longest}",
    EASES: "Прогресс изучения",
    EASES_SUMMARY: "Среднее значение прогресса: ${avgEase}",
    EASE: "Лёгкость",
    CARD_TYPES: "Типы карточек",
    CARD_TYPES_DESC: "Включая спрятанные карточки, если такие существуют.",
    CARD_TYPE_NEW: "Новых",
    CARD_TYPE_YOUNG: "Повторяемых",
    CARD_TYPE_MATURE: "Изученных",
    CARD_TYPES_SUMMARY: "Всего карточек: ${totalCardsCount}",
    SEARCH: "Поиск",
    PREVIOUS: "Назад",
    NEXT: "Далее",
    // settings.ts
    SETTINGS_TAB_HEADING: "Настройки",
    MAIN_SETTINGS_PAGE: "Главная",

    // NoteReviewQueue.ts
    NOTE_REVIEW_QUEUE_HINT: "Нажмите на три точки рядом с заметкой, чтобы открыть меню повторения.",

    // StatusBarManager.ts
    OPEN_DECK_FOR_REVIEW: "Открыть колоду для повторения",
    UPDATE_AVAILABLE: "Доступно обновление",

    // Statistics
    PERIOD_TITLE: "Период",
    PERIOD_DESC: "Период времени для отображения на графиках",

    // Card controls reset button

    // Settings > Scheduling
    START_OF_DAY: "Начало дня",
    // Settings > main-page
    INFO: "Информация",
    // Card responses
    // Settings > info
    CHECK_ROADMAP: 'Check out the <a href="${roadMapUrl}">roadmap</a> for upcoming features.',
    CHECK_DEV_NEWS:
        'Check out the <a href="${devNewsUrl}">dev news</a> for the latest development news.',
    DATA_PAGE_NAME: "Данные",
    GROUP_DATA_STORAGE: "Хранение данных планирования",
    GROUP_DATA_STORAGE_DESC: "Выберите, где хранить данные планирования",
    STORE_IN_NOTES: "В заметках",
    CONFIRM: "Подтвердить",
    DELETE: "Удалить",
    DELETE_SCHEDULING_DATA_ALL: "Удалить данные планирования",
    DELETE_SCHEDULING_DATA_ALL_DESC: "Удалить данные планирования из всех заметок и карточек.",
    CONFIRM_SCHEDULING_DATA_ALL_DELETION:
        "Вы уверены, что хотите удалить все данные планирования из заметок и карточек? Это действие нельзя отменить.",
    SCHEDULING_DATA_ALL_DELETION_IN_PROGRESS: "Идёт удаление данных планирования...",
    SCHEDULING_DATA_HAS_BEEN_DELETED: "Данные планирования удалены из всех заметок и карточек.",
    USE_CALLOUTS_FOR_SCHEDULING_COMMENTS: "Использовать выноски для комментариев планирования",
    USE_CALLOUTS_FOR_SCHEDULING_COMMENTS_DESC:
        "Комментарии планирования прячутся в служебную выноску sr, которая в редакторе выглядит как пустая строка.",
    MIGRATE_SCHEDULING_COMMENTS_TO_CALLOUT: "Перенести комментарии планирования в выноску sr",
    MIGRATE_SCHEDULING_COMMENTS_TO_CALLOUT_DESC:
        "Перенос помещает комментарии планирования в служебную выноску sr, которая их скрывает.",
    MIGRATE_SCHEDULING_COMMENTS_TO_CALLOUT_BUTTON: "Перенести",
    CONFIRM_MIGRATE_SCHEDULING_COMMENTS_TO_CALLOUT:
        "Перенос изменит все ваши карточки. Сначала сделайте резервную копию на случай отката или ошибки. Перенести комментарии планирования в выноски sr?",
    MIGRATING_SCHEDULING_COMMENTS_TO_CALLOUT: "Переношу комментарии планирования в выноски sr...",
    DELETE_TAGS_WHEN_DELETING_SCHEDULING_DATA: "Удалять теги при удалении данных планирования",
    DELETE_TAGS_WHEN_DELETING_SCHEDULING_DATA_DESC: "Вместе с данными планирования удалять и теги.",
    DELETE_SCHEDULING_DATA_IN_NOTES: "Удалить данные планирования в заметках",
    DELETE_SCHEDULING_DATA_IN_NOTES_DESC: "Удалить данные планирования из всех заметок.",
    DELETE_SCHEDULING_DATA_IN_CARDS: "Удалить данные планирования в карточках",
    DELETE_SCHEDULING_DATA_IN_CARDS_DESC: "Удалить данные планирования из всех карточек.",
    CONFIRM_SCHEDULING_DATA_IN_NOTES_DELETION:
        "Вы уверены, что хотите удалить все данные планирования из заметок? Это действие нельзя отменить.",
    CONFIRM_SCHEDULING_DATA_IN_CARDS_DELETION:
        "Вы уверены, что хотите удалить все данные планирования из карточек? Это действие нельзя отменить.",
    SCHEDULING_DATA_IN_NOTES_DELETION_IN_PROGRESS: "Идёт удаление данных планирования...",
    SCHEDULING_DATA_IN_CARDS_DELETION_IN_PROGRESS: "Идёт удаление данных планирования...",
    GROUP_RESET_SETTINGS: "Сброс настроек",
    GROUP_RESET_SETTINGS_DESC: "Вернуть все настройки к значениям по умолчанию",
    RESET_SETTINGS: "Сбросить настройки",
    CONFIRM_RESET_SETTINGS:
        "Вы уверены, что хотите сбросить все настройки к значениям по умолчанию?",
    RESET_SETTINGS_CONFIRMATION: "Сбрасываю все настройки к значениям по умолчанию...",
    VIEW_CARD_INFO: "Информация о карточке",
    AGAIN: "Снова",
    CRAM_MODE: "Режим зубрёжки",
    REVIEW_MODE: "Режим повторения",
    DUE: "К повторению",
    SEEN_CARDS: "Просмотренные карточки",
    SEEN: "Просмотрено",
    TOTAL: "Всего",
    JUMP_TO: "Перейти к карточке",
    JUMP_TO_AND_CLOSE: "Закрыть и перейти к карточке",
    OPEN_IN_BACKGROUND: "Открыть карточку в фоне",
    DELETE_CARD: "Удалить карточку",
    DELETE_CARD_CONFIRMATION:
        "Это действие нельзя отменить, и оно может нежелательно изменить ваши заметки. Вы уверены, что хотите удалить эту карточку?",
    REVIEW_CARD_DIFFICULTY_CMD: "Оценить карточку как ${difficulty}",
    REVIEW_REMINDER_NOTICE:
        "Карточки готовы к повторению. Вернитесь в Obsidian, чтобы продолжить обучение.",
    SETTINGS_HEADER: "Интервальные повторения",
    PLUGIN_DATA_STORE_INFO:
        "Данные расписания хранятся в markdown-файлах внутри хранилища (в настроенной папке Schedule Data). Расписания заметок определяются уникальным ID (sr-id) во frontmatter заметки, поэтому переживают переименование и перемещение внутри и вне Obsidian. Расписания карточек привязаны к хэшу текста карточки: правка лицевой стороны карточки сбросит её расписание.",
    MIGRATE_TO_PLUGIN_DATA: "Перенести данные расписания в данные плагина?",
    CONFIRM_MIGRATE_TO_PLUGIN_DATA:
        "Все комментарии <!--SR:...--> и поля sr-* во frontmatter будут перенесены в markdown-файлы расписания в хранилище, а во frontmatter каждой заметки добавится поле sr-id как постоянный идентификатор. На больших хранилищах это может занять время. Не редактируйте заметки до окончания миграции.",
    MIGRATING_TO_PLUGIN_DATA: "Перенос данных расписания в данные плагина...",
    MIGRATE_TO_NOTES: "Вернуть данные расписания в заметки?",
    CONFIRM_MIGRATE_TO_NOTES:
        "Все данные расписания будут записаны обратно как комментарии <!--SR:...--> и поля sr-* во frontmatter. На больших хранилищах это может занять время. Не редактируйте заметки до окончания миграции.",
    MIGRATING_TO_NOTES: "Возврат данных расписания в заметки...",
    FOLDERS_TO_IGNORE_DESC:
        "Укажите пути папок или glob-шаблоны на отдельных строках, например Templates/Scripts или **/*.excalidraw.md. Настройка общая для карточек и заметок.",
    FLASHCARD_AGAIN_LABEL: "Текст кнопки «Снова»",
    REVIEW_BUTTON_DELAY_DESC:
        "Добавляет задержку, прежде чем кнопки оценки можно будет нажать снова.",
    FLASHCARD_TAGS_TO_IGNORE: "Игнорируемые теги",
    FLASHCARD_TAGS_TO_IGNORE_DESC:
        "Укажите теги через пробел или с новой строки. Заметки с любым из этих тегов исключаются из повторения карточек.",
    SHOW_INTERVAL_IN_REVIEW_BUTTONS_DESC:
        "Помогает понять, насколько далеко в будущее отодвигаются ваши карточки.",
    SHOW_DELETE_BUTTON: "Показывать кнопку удаления",
    SHOW_DELETE_BUTTON_DESC: "Добавляет кнопку удаления в интерфейс повторения карточек.",
    REVIEW_REMINDERS: "Напоминания о повторении",
    REVIEW_REMINDERS_DESC:
        "Периодически проверяет новые и просроченные карточки и напоминает, когда пора повторять.",
    REVIEW_REMINDER_CHECK_ON_STARTUP: "Проверять сразу при запуске",
    REVIEW_REMINDER_CHECK_ON_STARTUP_DESC:
        "Выполняет одну проверку, когда интерфейс Obsidian готов, не дожидаясь первого интервала.",
    REVIEW_REMINDER_INTERVAL: "Интервал напоминаний (минуты)",
    REVIEW_REMINDER_INTERVAL_DESC:
        "Проверка каждые N минут. Минимум 1 минута, максимум 1440 минут.",
    REVIEW_REMINDER_INTERVAL_MIN_WARNING: "Интервал напоминаний должен быть числом от 1 до 1440.",
    REVIEW_REMINDER_MESSAGE: "Текст напоминания",
    REVIEW_REMINDER_MESSAGE_DESC:
        "Необязательный собственный текст уведомления. Оставьте пустым, чтобы использовать стандартный.",
    REVIEW_REMINDER_AUTO_OPEN: "Автоматически открывать повторение",
    REVIEW_REMINDER_AUTO_OPEN_DESC:
        "Если включено, напоминания сразу открывают текущую сессию повторения карточек.",
    REVIEW_REMINDER_SHOW_NOTICE: "Показывать уведомление при напоминании",
    REVIEW_REMINDER_SHOW_NOTICE_DESC:
        "Показывает временное уведомление при срабатывании напоминания.",
    REVIEW_REMINDER_PLAY_SOUND: "Воспроизводить звук при напоминании",
    REVIEW_REMINDER_PLAY_SOUND_DESC: "Проигрывает короткий сигнал при срабатывании напоминания.",
    REVIEW_REMINDER_BOUNCE_DOCK: "Подпрыгивание значка в Dock при напоминании",
    REVIEW_REMINDER_BOUNCE_DOCK_DESC:
        "На компьютере подпрыгивает значок в Dock при срабатывании напоминания.",
    CONVERT_CLOZE_PATTERNS_TO_INPUTS_DESC:
        "Заменять шаблоны cloze полями ввода при повторении cloze-карточек.",
    NOTE_TAGS_TO_IGNORE: "Игнорируемые теги",
    NOTE_TAGS_TO_IGNORE_DESC:
        "Укажите теги через пробел или с новой строки. Заметки с любым из этих тегов исключаются из повторения заметок.",
    OPEN_IN_TAB_DESC: "Выключите, чтобы открывать плагин в модальном окне",
    STATUS_BAR_SETTINGS: "Строка состояния",
    SHOW_CARD_STATUS_BAR_ITEM: "Показывать элемент карточек в строке состояния",
    SHOW_CARD_STATUS_BAR_ITEM_DESC:
        "Выключите, чтобы скрыть статус повторения карточек в строке состояния Obsidian",
    SHOW_NOTE_STATUS_BAR_ITEM: "Показывать элемент заметок в строке состояния",
    SHOW_NOTE_STATUS_BAR_ITEM_DESC:
        "Выключите, чтобы скрыть статус повторения заметок в строке состояния Obsidian",
    SHOW_UPDATE_AVAILABLE_STATUS_BAR_ITEM: "Показывать элемент «доступно обновление»",
    SHOW_UPDATE_AVAILABLE_STATUS_BAR_ITEM_DESC:
        "Выключите, чтобы скрыть элемент «доступно обновление» и не запрашивать номер последней версии",
    SHOW_RIBBON_ICON_DESC: "Выключите, чтобы скрыть значок плагина на боковой панели Obsidian",
    SWITCH_TO_FSRS_ALGORITHM: "Переключить алгоритм карточек на FSRS?",
    CONFIRM_FSRS_ALGORITHM_SWITCH:
        "Переход на FSRS может привести к непредвиденной потере данных: он ещё недостаточно протестирован! Переключение меняет формат данных расписания карточек по мере повторения. Карточки, переписанные в формате FSRS, требуют гораздо больше параметров, а значит, более длинного и заметного комментария с расписанием. Для комментариев расписания есть обратная совместимость по мере возможности на случай возврата к OSR: данные будут переписаны в формат OSR, когда вы повторите карточку при включённом OSR.",
    LOAD_BALANCE_DESC:
        "Слегка корректирует интервал, чтобы число повторений по дням было ровнее. Похоже на fuzz в Anki, но вместо случайности выбирается день с наименьшим числом повторений. Для малых интервалов выключено.",
    USE_CUSTOM_HOTKEYS: "Использовать свои горячие клавиши",
    USE_CUSTOM_HOTKEYS_DESC:
        "Включает свои горячие клавиши для команд оценки карточек. Стандартные при этом отключаются. Свои клавиши работают только с опцией «Открывать во вкладке».",
    NOTE_REVIEW_QUEUE_EMPTY_HINT:
        "Нет заметок для повторения. Чтобы добавить их, поставьте тег «review» в одной из заметок.",
    DELETE_SCHEDULING_DATA_OF_CURRENT_CARD: "Удалить данные расписания карточки?",
    CONFIRM_SCHEDULING_DATA_DELETION_OF_CURRENT_CARD:
        "Вы уверены, что хотите удалить данные расписания текущей карточки? Это действие нельзя отменить.",
    SCHEDULING_DATA_DELETION_IN_PROGRESS_OF_CURRENT_CARD: "Удаление данных расписания карточки...",
    START_OF_DAY_DESC: "Время начала дня (формат: ЧЧ:ММ:СС, по умолчанию 00:00:00)",
    INVALID_START_OF_DAY_WARNING: "Неверный формат начала дня",
    OPEN_MENU: "Открыть меню",
    DELETE_NOTE_SCHEDULING_DATA_IN_NOTE: "Удалить данные расписания заметки в заметке",
    CONFIRM_NOTE_SCHEDULING_DATA_IN_NOTE_DELETION:
        "Вы уверены, что хотите удалить данные расписания заметки в этой заметке?",
    NOTE_SCHEDULING_DATA_IN_NOTE_DELETION_IN_PROGRESS: "Удаление данных расписания заметки...",
    DELETE_SCHEDULING_DATA_OF_CARDS_IN_NOTE: "Удалить данные расписания карточек в заметке",
    CONFIRM_SCHEDULING_DATA_OF_CARDS_IN_NOTE_DELETION:
        "Вы уверены, что хотите удалить данные расписания карточек в заметке?",
    SCHEDULING_DATA_OF_CARDS_IN_NOTE_DELETION_IN_PROGRESS:
        "Удаление данных расписания карточек в заметке...",
    ENABLE_FILE_MENU_DELETE_BUTTON: "Включить кнопку удаления в меню файла",
    ENABLE_FILE_MENU_DELETE_BUTTON_DESC: "Включает кнопку удаления данных расписания в меню файла",
    DATE_FORMAT_FOR_NOTE_REVIEW_QUEUE: "Формат даты для очереди повторения заметок",
    MIGRATE_TO_FOLDER: "Перенести в папку",
    CONFIRM_MIGRATE_TO_FOLDER: "Вы уверены, что хотите перейти на хранение в папке?",
    MIGRATING_TO_FOLDER: "Переход на хранение в папке...",
    DEFAULT_LOCALE_NAME: "- По умолчанию Obsidian -",
    LANGUAGE_SETTINGS: "Настройки языка",
    LANGUAGE_SETTINGS_DESC:
        "Выберите язык интерфейса плагина. Полностью вступит в силу после перезапуска Obsidian.",
    DEBUG_LOG: "Журнал отладки",
    COPY: "Копировать",
    NO_DECKS_TO_REVIEW:
        "Нет колод с карточками для повторения. Убедитесь, что вы создали карточки: добавьте тег «flashcards» в заметку и затем карточки в неё (подробности на странице плагина). Если вы всё это сделали, а колод всё равно нет, возможно, это ошибка плагина. Есть известная ошибка: если очень быстро повторять карточки, система сбивается и колоды не показываются. Попробуйте открыть список колод ещё раз через несколько секунд.",
};

export default ru;

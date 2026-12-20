import { MessageKey } from "src/lang/messages/en";

/** Русские тексты синхронизации с Anki, режимов заучивания и локального ИИ. */
export const RU_MESSAGES: Record<MessageKey, string> = {
    // ---- Anki: ошибки AnkiConnect ----
    ANKI_ERR_UNREACHABLE:
        "Не удаётся связаться с AnkiConnect по адресу ${url}. Anki запущен и дополнение AnkiConnect установлено? (${reason})",
    ANKI_ERR_HTTP: "AnkiConnect вернул HTTP ${status}",
    ANKI_ERR_NON_JSON: "AnkiConnect вернул ответ не в формате JSON",
    ANKI_ERR_BAD_SHAPE: "Неожиданный формат ответа AnkiConnect",
    ANKI_ERR_MODEL_FIELDS:
        "Тип заметки Anki «${model}» уже существует, но в нём нет полей: ${fields}. Переименуйте или удалите его в Anki (или измените префикс типа заметки в настройках плагина).",
    ANKI_ERR_NO_IDS:
        "Нельзя записать в Anki: у некоторых карточек ещё нет идентификатора. Сначала назначьте им блок-ID.",
    ANKI_ERR_OLD_VERSION:
        "Версия API AnkiConnect ${version} слишком старая (нужна ${required}+). Обновите дополнение.",

    // ---- Anki: проблемы в отчёте ----
    ANKI_PROBLEM_MEDIA_MISSING: "Изображение «${target}» из ${path} не найдено",
    ANKI_PROBLEM_CLOZE_IN_BASIC:
        "Это обычная карточка вопрос/ответ, но в её тексте есть разметка cloze Anki ({{c1::…}}), которую Anki отвергает. Уберите разметку или сделайте карточку cloze.",
    ANKI_PROBLEM_UNKNOWN_HINT:
        "(Anki не называет причину; обычно текст карточки конфликтует с типом заметки: например, разметка cloze в обычной карточке или cloze без пропусков.)",
    ANKI_PROBLEM_CREATE_REFUSED: "Anki отказался создать заметку",
    ANKI_PROBLEM_DUPLICATE_REMOTE:
        "В Anki несколько заметок с ObsidianID «${id}» (заметка ${noteId} пропущена)",
    ANKI_PROBLEM_DUPLICATE_ID:
        "Блок-ID «^${id}» используется в карточках: ${count}. Уберите дубликаты (обычно они появляются при копировании карточки) и синхронизируйте снова.",
    ANKI_PROBLEM_EMPTY_SCAN:
        "В хранилище не найдено ни одной карточки, поэтому заметки Anki (${count}) НЕ были удалены.",
    ANKI_PROBLEM_REVIEW_APPLY: "Не удалось применить повторения из Anki к ${id}: ${reason}",
    ANKI_PROBLEM_REVIEW_READBACK: "Не удалось прочитать из Anki отправленные повторения: ${reason}",
    ANKI_PROBLEM_REVIEW_SEND: "Не удалось отправить повторения в Anki: ${reason}",
    ANKI_PROBLEM_REVIEW_REFUSED: "Anki не принял повторение для ${id}",
    ANKI_PROBLEM_ID_NOT_ASSIGNABLE:
        "${where}: карточка заканчивается блоком кода, поэтому добавить блок-ID нельзя. Добавьте строку текста после блока кода или задайте карточке ^блок-ID вручную.",
    ANKI_CLOZE_MATH_OVERLAP:
        "Cloze начинается или заканчивается внутри $формулы$, поэтому Anki не сможет его прочитать. Закрывающие == должны стоять после закрывающего $ (==$x$==, а не ==$x==$).",
    ANKI_CLOZE_NONE: "не найдено ни одного пропуска (cloze)",
    ANKI_CLOZE_OVERLAP: "обобщённые перекрывающиеся пропуски (a/h/s) не имеют аналога в Anki",
    ANKI_CLOZE_MIXED: "в одной карточке смешаны пропуски с номерами и без",
    ANKI_CLOZE_BADNUM: "номера пропусков должны быть не меньше 1",
    ANKI_CLOZE_EMPTY_SIDE: "лицевая или обратная сторона пуста",

    // ---- Anki: сводка плана ----
    ANKI_SUMMARY_CREATE: "создать: ${n}",
    ANKI_SUMMARY_UPDATE: "обновить: ${n}",
    ANKI_SUMMARY_UNCHANGED: "без изменений: ${n}",
    ANKI_SUMMARY_REPLACE: "заменить (сменился тип): ${n}",
    ANKI_SUMMARY_DELETE: "удалить: ${n}",
    ANKI_SUMMARY_ORPHANS: "осиротевших (оставлены): ${n}",
    ANKI_SUMMARY_PROBLEMS: "проблем: ${n}",

    // ---- Anki: история повторений ----
    ANKI_REVIEW_ERROR: "История повторений НЕ синхронизирована: ${reason}",
    ANKI_REVIEW_ERROR_NOTE: "Содержимое карточек синхронизировано как обычно.",
    ANKI_REVIEW_OFF:
        "Синхронизация истории повторений ВЫКЛЮЧЕНА: повторения с Anki не обмениваются. Включите «${setting}» в разделе ${where}.",
    ANKI_REVIEW_NONE: "История повторений: новых повторений нет ни с одной стороны.",
    ANKI_REVIEW_DRY:
        "История повторений: будет применено повторений из Anki: ${pulled} (карточек: ${cards}), будет отправлено в Anki: ${pushed}.",
    ANKI_REVIEW_DONE:
        "История повторений: применено повторений из Anki: ${pulled} (карточек: ${cards}); отправлено в Anki: ${pushed}.",
    ANKI_REVIEW_WAITING: "Повторений, ожидающих появления карточки в Anki: ${n}.",
    ANKI_REVIEW_DISCARDED:
        "Отброшено повторений: ${n}. Для этих карточек не нашлось соответствующих карточек в Anki.",

    // ---- Anki: уведомления и окно отчёта ----
    ANKI_NOTICE_CONNECTED: "Anki: соединение установлено (AnkiConnect API v${version})",
    ANKI_NOTICE_BUSY: "Синхронизация с Anki уже выполняется",
    ANKI_NOTICE_PREVIEWING: "Anki: предпросмотр синхронизации…",
    ANKI_NOTICE_SYNCING: "Anki: синхронизация…",
    ANKI_NOTICE_FAILED: "Ошибка синхронизации с Anki: ${reason}",
    ANKI_REPORT_TITLE_PREVIEW: "Синхронизация с Anki – предпросмотр (ничего не изменено)",
    ANKI_REPORT_TITLE_DONE: "Синхронизация с Anki – готово",
    ANKI_REPORT_COUNTS:
        "Создано: ${created}, обновлено: ${updated}, удалено: ${deleted}, изображений: ${media}.",
    ANKI_REPORT_IDS_PREVIEW:
        "При первой настоящей синхронизации в конец строки ${n} карточек в ваших заметках будет добавлен блок-ID (^sr-id-…).",
    ANKI_REPORT_IDS_DONE: "Карточкам (${n}) в ваших заметках добавлен блок-ID (^sr-id-…).",
    ANKI_REPORT_REVIEW_HEADING: "История повторений",
    ANKI_REPORT_LIST_CREATE: "Будут созданы",
    ANKI_REPORT_LIST_UPDATE: "Будут обновлены",
    ANKI_REPORT_LIST_ORPHANS: "Есть в Anki, но больше нет в Obsidian",
    ANKI_REPORT_LIST_PROBLEMS: "Проблемы",
    ANKI_REPORT_MORE: "… и ещё ${n}",

    // ---- Команды ----
    ANKI_CMD_SYNC: "Синхронизировать карточки с Anki",
    ANKI_CMD_PREVIEW: "Предпросмотр синхронизации с Anki (ничего не меняет)",
    STUDY_CMD_BLURT: "Вспомнить по памяти: записать всё, что помню об этой заметке",
    AI_CMD_CARDS: "Создать карточки из этой заметки с помощью локального ИИ",

    // ---- Настройки: Anki ----
    ANKI_SETTINGS_PATH: "Настройки → Данные → Синхронизация с Anki",
    ANKI_SET_HEADING: "Синхронизация с Anki (AnkiConnect)",
    ANKI_SET_INTRO:
        "Копирует ваши карточки в Anki в виде заметок. Anki должен быть запущен с дополнением AnkiConnect (код 2055492159). Сначала запустите предпросмотр: первая настоящая синхронизация добавляет блок-ID (^sr-id-…) в конец каждой строки карточки в ваших заметках.",
    ANKI_SET_URL_NAME: "Адрес AnkiConnect",
    ANKI_SET_URL_DESC: "По умолчанию: http://127.0.0.1:8765",
    ANKI_SET_KEY_NAME: "Ключ API AnkiConnect",
    ANKI_SET_KEY_DESC:
        "Нужен, только если вы задали его в дополнении. Хранится в data.json плагина без шифрования.",
    ANKI_SET_DECK_NAME: "Корневая колода",
    ANKI_SET_DECK_DESC: "Колоды создаются внутри неё, например Obsidian::наука::физика",
    ANKI_SET_MODEL_NAME: "Префикс типов заметок",
    ANKI_SET_MODEL_DESC:
        "Типы заметок Anki называются «<префикс> Basic», «<префикс> Basic (and reversed)» и «<префикс> Cloze».",
    ANKI_SET_TAG_NAME: "Префикс тегов",
    ANKI_SET_TAG_DESC:
        "Карточки получают теги <префикс> и <префикс>::<название заметки>. Оставьте пустым, чтобы не ставить теги.",
    ANKI_SET_STRIP_NAME: "Убирать тег карточек из названий колод",
    ANKI_SET_STRIP_DESC:
        "#flashcards/наука превратится в колоду «наука», а не «flashcards::наука».",
    ANKI_SET_CONTEXT_NAME: "Показывать заголовки на карточке",
    ANKI_SET_CONTEXT_DESC:
        "Добавляет заголовки, под которыми стоит карточка, в маленькую строку-источник под ответом.",
    ANKI_SET_DELETE_NAME: "Удалять заметки Anki, чьи карточки убраны из Obsidian",
    ANKI_SET_DELETE_DESC:
        "По умолчанию выключено: такие заметки только показываются в отчёте. Удаление стирает и их историю повторений в Anki.",
    ANKI_SET_CLEAN_DUPES_NAME: "Автоочистка остатков копий по колодам",
    ANKI_SET_CLEAN_DUPES_DESC:
        "Если карточка раньше синхронизировалась в несколько колод (копии) и теперь это одна заметка, лишние копии удаляются автоматически. История повторений этих копий в Anki теряется, у основной заметки остаётся своя.",
    ANKI_ORPHAN_SELECT_ALL: "Выбрать все",
    ANKI_ORPHAN_SELECT_NONE: "Снять выбор",
    ANKI_ORPHAN_SELECT_DUPES: "Выбрать остатки копий по колодам (${n})",
    ANKI_MEMBERSHIP_HEADING: "Расхождения колод между Anki и Obsidian",
    ANKI_MEMBERSHIP_HINT:
        "Только отчёт: в твои заметки ничего не пишется. Если ты перенёс карточку в другую колоду в Anki, синхронизация вернёт её в колоду из Obsidian. Чтобы изменение закрепилось, поменяй тег или папку карточки в Obsidian (кнопка ниже). Синхронизация никогда не удаляет теги, поэтому тег колоды, удалённый в Obsidian, будет показываться здесь, пока ты не удалишь его в Anki.",
    ANKI_MEMBERSHIP_DECK: "Obsidian: ${obsidian} · Anki: ${anki}",
    ANKI_MEMBERSHIP_TAGS: "лишние теги колод в Anki: ${tags}",
    ANKI_MEMBERSHIP_OPEN_NOTE: "Открыть заметку",
    ANKI_MEMBERSHIP_OPEN_ANKI: "Показать в Anki",
    ANKI_CMD_DELETE_IDS: "Удалить ID карточек (синхронизация с Anki) в активной заметке",
    ANKI_CARDIDS_DELETE: "Удалить ID карточек (синхронизация с Anki)",
    ANKI_CARDIDS_CONFIRM:
        "Убирает метки ^sr-id-… у карточек этой заметки. Текст и расписание карточек сохраняются, но при следующей синхронизации с Anki существующие заметки этих карточек перестанут узнаваться: они попадут в сироты, а вместо них создадутся новые. Продолжить?",
    ANKI_CARDIDS_CONFIRM_ALL:
        "Убирает метки ^sr-id-… из ВСЕХ заметок хранилища. Текст и расписание карточек сохраняются, но при следующей синхронизации с Anki все существующие заметки попадут в сироты, а вместо них создадутся новые. Продолжить?",
    ANKI_CARDIDS_PROGRESS: "Удаление ID карточек...",
    ANKI_CARDIDS_DONE: "Удалено ID карточек: ${n}.",
    ANKI_BTN_DELETE_ALL_IDS: "Удалить все ID карточек в хранилище",
    ANKI_SET_CLEAR_TAGS_BTN_DESC:
        "Просит Anki убрать из списка тегов те, которые не использует ни одна заметка.",
    ANKI_SET_DELETE_IDS_DESC:
        "Убирает метки ^sr-id-… у всех карточек в хранилище. Существующие заметки Anki станут сиротами при следующей синхронизации.",
    ANKI_BTN_CLEAR_TAGS: "Очистить неиспользуемые теги",
    ANKI_CMD_CLEAR_TAGS: "Очистить неиспользуемые теги в Anki",
    ANKI_TAGS_CLEARED: "Anki: из списка тегов удалено неиспользуемых: ${n}.",
    ANKI_TAGS_REMOVED: "Anki: лишние теги колод убраны у заметок: ${n}.",
    ANKI_SET_CLEAR_TAGS_NAME: "Чистить неиспользуемые теги после синхронизации",
    ANKI_SET_CLEAR_TAGS_DESC:
        "После синхронизации просит Anki убрать теги, которые не использует ни одна заметка (например, старые теги колод). Безопасно: используемые теги не затрагиваются.",
    ANKI_MEMBERSHIP_REMOVE_TAGS: "Убрать лишние теги",
    ANKI_MEMBERSHIP_REMOVE_ALL: "Убрать все лишние теги колод в Anki (заметок: ${n})",
    ANKI_SET_REVIEWS_NAME: "Синхронизировать историю повторений с Anki",
    ANKI_SET_REVIEWS_DESC:
        "Повторения, сделанные в Anki, применяются к вашим карточкам в Obsidian, а оценки из Obsidian отправляются в Anki. Отправляются только повторения, сделанные ПОСЛЕ включения этой настройки. В Anki оценки попадают со временем синхронизации, а у каждой стороны свой планировщик, поэтому сроки близки, но не совпадают.",
    ANKI_SET_ACTIONS: "Действия",
    ANKI_BTN_TEST: "Проверить соединение",
    ANKI_BTN_PREVIEW: "Предпросмотр",
    ANKI_BTN_SYNC: "Синхронизировать",

    // ---- Заучивание: ввод ответа ----
    STUDY_TYPEIN_NAME: "Вводить ответ до его показа",
    STUDY_TYPEIN_DESC:
        "Режим для карточек «вопрос-ответ»: введите то, что помните, и сравните с настоящим ответом. Недостающие и лишние слова отмечаются, предлагается оценка (никогда «Легко»). Вспоминание с обратной связью работает лучше, чем простой просмотр ответа.",
    STUDY_TYPEIN_PLACEHOLDER: "Введите ответ и нажмите Enter…",
    STUDY_TYPEIN_NONE: "Вы не ввели ответ.",
    STUDY_TYPEIN_YOURS: "Ваш ответ: ",
    STUDY_TYPEIN_MISSING: "Не хватает: ",
    STUDY_VERDICT_MATCH: "✓ Совпадает",
    STUDY_VERDICT_ALMOST: "≈ Почти",
    STUDY_VERDICT_PARTLY: "~ Частично верно",
    STUDY_VERDICT_WRONG: "✗ Не совсем",

    // ---- Заучивание: вспоминание по памяти ----
    STUDY_BLURT_TITLE: "Вспоминание: ${note}",
    STUDY_BLURT_INTRO:
        "Запишите всё, что помните об этой заметке, не подглядывая. Формулировки и порядок не важны: смысл в том, чтобы найти пробелы.",
    STUDY_BLURT_PREDICT: "Прежде чем начать: сколько заметки, по-вашему, вы вспомните? (%)",
    STUDY_BLURT_PREDICT_PLACEHOLDER: "по желанию",
    STUDY_BLURT_PLACEHOLDER: "Начните писать…",
    STUDY_BLURT_CHECK: "Сверить с заметкой",
    STUDY_BLURT_RESULT_TITLE: "Результат: ${note}",
    STUDY_BLURT_NO_TEXT: "В этой заметке нет текста, с которым можно сравнить.",
    STUDY_BLURT_SCORE: "${percent}% ключевых слов есть в вашем тексте",
    STUDY_BLURT_SCORE_SUB: "ключевых слов: ${recalled} из ${total} · ${time}",
    STUDY_BLURT_KEYWORDS_HELP:
        "Ключевые слова – это значимые слова заметки. Служебные слова («и», «в», «the») не учитываются, а разные формы одного слова считаются одним словом.",
    STUDY_BLURT_LEVEL_EXCELLENT: "Отлично: вы вспомнили почти всё.",
    STUDY_BLURT_LEVEL_GOOD: "Хорошо: вы вспомнили большую часть.",
    STUDY_BLURT_LEVEL_PARTIAL: "Частично: значительной части ещё не хватает.",
    STUDY_BLURT_LEVEL_WEAK: "Слабо: большая часть заметки не вспомнилась.",
    STUDY_BLURT_NEXT_EXCELLENT: "Исправлять нечего. Проверьте себя ещё раз через несколько дней.",
    STUDY_BLURT_NEXT_MIDDLE:
        "Прочитайте красные слова ниже, затем нажмите «Попробовать ещё раз» и напишите снова. Именно вторая попытка закрепляет материал.",
    STUDY_BLURT_NEXT_WEAK:
        "Перечитайте заметку, затем нажмите «Попробовать ещё раз» и запишите, что помните. Каждый пробел, найденный сейчас, можно исправить.",
    STUDY_BLURT_CAL_OVER:
        "Вы ожидали ${predicted}%, а получилось ${actual}%: вы переоценили себя на ${gap} п.п. Перечитывание создаёт ощущение, что вы знаете; проверка вспоминанием показывает, что вы знаете на самом деле.",
    STUDY_BLURT_CAL_UNDER:
        "Вы ожидали ${predicted}%, а получилось ${actual}%: вы знаете больше, чем думаете.",
    STUDY_BLURT_CAL_OK: "Вы ожидали ${predicted}% и получили ${actual}%: оценка была точной.",
    STUDY_BLURT_MARKUP_TITLE: "Ваша заметка с разметкой",
    STUDY_BLURT_LEGEND:
        "Зелёное: вы это написали. Красное: вы этого не написали. Серое: служебные слова и знаки.",
    STUDY_BLURT_UNKNOWN_TITLE: "Слова, которые вы написали, но которых нет в заметке",
    STUDY_BLURT_UNKNOWN_HELP:
        "Это не обязательно ошибка: вы могли употребить синонимы. Проверьте, что среди них нет ошибок.",
    STUDY_BLURT_COPY: "Скопировать пропущенное",
    STUDY_BLURT_COPIED: "Пропущенное скопировано в буфер обмена",
    STUDY_BLURT_AGAIN: "Попробовать ещё раз",
    STUDY_BLURT_CLOSE: "Закрыть",
    STUDY_BLURT_CHECKLIST_TITLE: "Пробелы по результатам вспоминания (${date})",
    STUDY_BLURT_CHECKLIST_MISSING: "не хватает: ${terms}",

    // ---- Локальный ИИ (Ollama): ошибки и настройки ----
    AI_ERR_UNREACHABLE:
        "Не удаётся связаться с ИИ-сервером по адресу ${url}. Он запущен? (${reason})",
    AI_ERR_HTTP: "ИИ-сервер вернул HTTP ${status}: ${detail}",
    AI_ERR_BAD_JSON:
        "Модель вернула некорректный JSON. Попробуйте ещё раз или возьмите модель побольше.",
    AI_ERR_TIMEOUT: "ИИ-сервер не ответил за ${seconds} с.",
    AI_FAILED: "Запрос к локальному ИИ не удался: ${reason}",
    AI_NOT_CONFIGURED: "Сначала выберите модель Ollama: ${where}.",
    AI_SETTINGS_PATH: "Настройки → Данные → Локальный ИИ (Ollama)",
    AI_SET_HEADING: "Локальный ИИ (Ollama)",
    AI_SET_INTRO:
        "Необязательно. Использует модель, запущенную на вашем компьютере через Ollama, поэтому данные не покидают вашу машину. Нужен для создания карточек из заметки и для ИИ-обратной связи при вспоминании. Небольшие модели ошибаются, поэтому всё показывается вам до использования.",
    AI_SET_URL_NAME: "Адрес Ollama",
    AI_SET_URL_DESC: "По умолчанию: http://127.0.0.1:11434",
    AI_SET_MODEL_NAME: "Модель",
    AI_SET_MODEL_DESC:
        "Название установленной модели, например llama3.1:8b или qwen2.5:7b. Кнопка «Найти модели» покажет, что установлено.",
    AI_SET_CTX_NAME: "Размер контекста (токены)",
    AI_SET_CTX_DESC:
        "Сколько текста модель читает за раз. Чем больше, тем больше памяти нужно. Длинные заметки автоматически делятся на части.",
    AI_BTN_DETECT: "Найти модели",
    AI_NOTICE_MODELS: "Модели Ollama: ${models}",
    AI_NOTICE_NO_MODELS:
        "Ollama доступен, но моделей нет. Сначала установите одну, например: ollama pull llama3.1:8b",
    AI_NOTICE_PICKED: "Выбрана модель ${model}",

    // ---- Локальный ИИ: создание карточек ----
    AI_CARDS_TITLE: "Карточки от ИИ: ${note}",
    AI_CARDS_WORKING: "Читаю заметку… часть ${i} из ${n} (${model})",
    AI_CARDS_CANCEL: "Отмена",
    AI_CARDS_NONE:
        "Модель не предложила подходящих карточек. Попробуйте модель побольше или заметку с большим количеством фактов.",
    AI_CARDS_FOUND:
        "Предложено карточек: ${n}. Перед вставкой снимите отметку или исправьте любую карточку.",
    AI_CARDS_TRUNC: "Заметка длинная: обработано только первых частей: ${n}.",
    AI_CARD_BASIC: "Вопрос-ответ",
    AI_CARD_CLOZE: "Пропуск (cloze)",
    AI_WARN_LONG_Q: "Длинный вопрос",
    AI_WARN_LONG_A: "Длинный ответ: лучше разбить",
    AI_WARN_MANY_CLOZE: "Много скрытых частей: лучше разбить",
    AI_WARN_DUP: "Уже есть в заметке",
    AI_CARDS_INSERT: "Вставить выбранные (${n})",
    AI_CARDS_INSERTED: "Вставлено карточек: ${n} в заметку ${note}",
    AI_CARDS_CLOSE: "Закрыть",

    // ---- Локальный ИИ: разбор вспоминания ----
    AI_BLURT_BUTTON: "Проверить мой ответ с помощью локального ИИ",
    AI_BLURT_WORKING: "Спрашиваю ${model}… это может занять минуту.",
    AI_BLURT_TITLE: "Разбор от ИИ",
    AI_BLURT_WARNING:
        "Написано небольшой локальной моделью, она может ошибаться. Доверяйте заметке, а не ИИ.",
    AI_BLURT_REMEMBERED: "Вспомнено верно",
    AI_BLURT_MISSING: "Важное, что вы не упомянули",
    AI_BLURT_MISTAKES: "Что противоречит заметке",
    AI_BLURT_SAID: "Вы написали: «${said}». В заметке: «${correct}».",
    AI_BLURT_EMPTY: "ИИ не нашёл, что добавить.",
    AI_BLURT_TRUNC: "Заметка длинная: ИИ увидел только первые ${n} символов.",

    // ---- Локальный ИИ: проверка введённого ответа по смыслу ----
    AI_ANSWER_BUTTON: "Проверить по смыслу (ИИ)",
    AI_ANSWER_WORKING: "Спрашиваю ${model}…",
    AI_ANSWER_GOOD: "✓ Верно по смыслу",
    AI_ANSWER_HARD: "~ Частично верно",
    AI_ANSWER_AGAIN: "✗ Неверно",
    AI_ANSWER_WRONG_LABEL: "Противоречит ответу: ",
    AI_ANSWER_WARNING: "Оценка ИИ может ошибаться; оценку всё равно ставите вы.",
    AI_ANSWER_AUTO_NAME: "Автоматически проверять введённый ответ ИИ",
    AI_ANSWER_AUTO_DESC:
        "Если включено, каждый показанный ответ дополнительно оценивается по смыслу (нужен Ollama, медленнее). Пословный результат остаётся видимым, а кнопка ИИ доступна в любом случае.",

    // ---- Локальный ИИ: настройка и фон генерации ----
    AI_KIND_LABEL: "Тип карточек",
    AI_KIND_MIXED: "Вопрос-ответ + пропуски",
    AI_KIND_BASIC: "Только вопрос-ответ",
    AI_KIND_CLOZE: "Только пропуски",
    AI_PROMPT_LABEL: "Дополнительные инструкции (необязательно)",
    AI_PROMPT_PLACEHOLDER:
        "например: спрашивай о причинах и последствиях; ответы до 10 слов; упор на даты",
    AI_PROMPT_NAME: "Инструкции по умолчанию для генерации карточек",
    AI_PROMPT_DESC: "Добавляются к каждому запросу генерации. Можно изменить в окне генератора.",
    AI_CARDS_SETUP_HINT:
        "Модель читает заметку по частям. Выберите тип карточек и при желании добавьте инструкции.",
    AI_CARDS_GENERATE: "Сгенерировать здесь",
    AI_CARDS_GENERATE_BG: "Сгенерировать в фоне",
    AI_CARDS_RETRY: "Попробовать снова",
    AI_CARDS_NONE_HINT:
        "Обработано частей: ${processed}; нечитаемых ответов: ${unreadable}. Добавьте инструкции, выберите тип карточек или возьмите модель побольше.",
    AI_CARDS_SAMPLE: "Что вернула модель",
    AI_BG_PROGRESS: "ИИ-карточки: часть ${i}/${n}",
    AI_BG_DONE: "ИИ предложил карточек: ${n} для ${note}",
    AI_BG_BUSY: "Генерация карточек ИИ уже выполняется в фоне",

    // ---- Статистика: профиль освоенности ----
    STATS_MASTERY_TITLE: "Профиль освоенности",
    STATS_MASTERY_DESC: "Покрытие каждой колоды: какая часть уже изучена",
    STATS_MASTERY_DECK: "Колода",
    STATS_MASTERY_ALL: "Все колоды",
    STATS_MASTERY_OTHER: "Прочее",
    STATS_MASTERY_COVERAGE: "Покрытие, %",
    STATS_MASTERY_MATURE: "Изучено, %",
    STATS_MASTERY_SUMMARY: "покрыто ${coverage}% · изучено ${mature}% · карточек: ${total}",
    STATS_MASTERY_EMPTY: "Пока нет карточек для профиля.",
    STATS_MASTERY_TABLE_DECK: "Колода",
    STATS_MASTERY_TABLE_CARDS: "Карточек",
    STATS_MASTERY_TABLE_NEW: "Новые",
    STATS_MASTERY_TABLE_YOUNG: "Молодые",
    STATS_MASTERY_TABLE_MATURE: "Изученные",
    STATS_MASTERY_TABLE_COVERAGE: "Покрытие",
    STATS_MASTERY_TABLE_EASE: "Ср. лёгкость",
    STUDY_STATUS_CARDS: " карточек к повторению",
    STUDY_STATUS_NOTES: " заметок к повторению",
    STUDY_STATUS_UPDATE: "Spaced Repetition: доступно обновление!",
    STUDY_PENDING_FSRS:
        "Ожидание следующего шага FSRS. Следующая карточка через ${time} (ЧЧ:мм:сс).",
    STUDY_CARDS_MISMATCH:
        "Количество карточек не совпадает с текстом вопроса. Перерисовка пропущена.",
    AI_SET_PROVIDER_NAME: "Провайдер ИИ",
    AI_SET_PROVIDER_DESC:
        "Ollama запускает модели на вашем компьютере. FreeLLMAPI / OpenAI-совместимый использует удалённый или локальный шлюз.",
    AI_PROVIDER_OLLAMA: "Ollama (локально)",
    AI_PROVIDER_OPENAI: "FreeLLMAPI / OpenAI-совместимый",
    AI_SET_OPENAI_URL_NAME: "Базовый URL (OpenAI-совместимый)",
    AI_SET_OPENAI_URL_DESC: "По умолчанию FreeLLMAPI: http://localhost:3001/v1",
    AI_SET_OPENAI_KEY_NAME: "Ключ API",
    AI_SET_OPENAI_KEY_DESC:
        "Единый ключ вашего шлюза. Хранится в data.json без шифрования. Оставьте пустым для локальных серверов без ключа.",
    AI_SET_OPENAI_MODEL_NAME: "Модель (OpenAI-совместимая)",
    AI_SET_OPENAI_MODEL_DESC: "например auto, auto:smart или конкретный id модели.",
    AI_ANSWER_EXPLAIN_BUTTON: "Объяснить мою ошибку",
    AI_ANSWER_EXPLAIN_WORKING: "Спрашиваю ${model}, почему…",
    AI_ANSWER_EXPLAIN_TITLE: "Почему:",
    STATS_MASTERY_ACCURACY: "Точность, %",
    STATS_MASTERY_TABLE_ACCURACY: "Точность",
    STUDY_CLOZE_RESULT: "Пропусков верно: ${ok}/${n}",
    STUDY_TYPEIN_FORMULA_NOTE:
        "Ответ это формула, поэтому он не сравнивается по словам. Проверь смысл с помощью ИИ или сверься с ответом ниже.",
    STUDY_CMD_LEECH: "Повторить leech-карточки (те, что вечно не даются)",
    STUDY_SESSION_NONE: "Сейчас нет подходящих карточек к повторению.",
    STUDY_SUMMARY_MISTAKES: "Карточки с ошибками",
    STUDY_SUMMARY_RETRY: "Повторить ошибки (${n})",
    STUDY_POEM_CUE: "Показывать только предыдущую строку",
    STUDY_POEM_HINT_2: "Подсказка: первые буквы",
    STUDY_POEM_MISSING: "Пропущено: ${words}",
    STATS_RETENTION_TITLE: "Истинное удержание",
    STATS_RETENTION_NONE:
        "Данных пока нет. Истинное удержание считает ответы по карточкам, которые уже были в режиме повторения, и записывается с этого момента.",
    STATS_RETENTION_YOUNG: "Молодые карточки (интервал меньше 32 дней)",
    STATS_RETENTION_MATURE: "Зрелые карточки (32 дня и больше)",
    STATS_RETENTION_ALL: "Все карточки на повторении",
    STATS_RETENTION_ROW: "${pct}% (${ok}/${n})",
    STATS_RETENTION_DESC:
        "В каждой строке: последние 30 дней · всё время. Доля ответов, которые не были «Снова», по карточкам уже в режиме повторения (не новым и не на шагах обучения).",
    STATS_RETENTION_TARGET: "Ваша цель FSRS: ${pct}%.",
    STATS_HEATMAP_STATS:
        "Активных дней: ${days} · самый длинный стрик: ${longest} · лучший день: ${best} (${n})",
    STATS_HEATMAP_DAY: "${date}: повторений ${count}, верно ${acc}%",
    STATS_HEATMAP_DAY_EMPTY: "${date}: повторений нет",
    STUDY_CMD_WEAK: "Повторить слабые карточки (умная сессия)",
    STUDY_WEAK_NONE:
        "Слабых колод пока нет: сначала повторите несколько карточек, чтобы измерить точность.",
    STUDY_CMD_POEM: "Тренажёр стихов: вспомнить заметку по строкам",
    STUDY_POEM_TITLE: "Тренажёр стихов: ${note}",
    STUDY_POEM_HINT:
        "Введите следующую строку точно и нажмите Enter. Предыдущие строки остаются видимыми.",
    STUDY_POEM_LINE: "Строка ${n}:",
    STUDY_POEM_PLACEHOLDER: "Введите следующую строку…",
    STUDY_POEM_CHECK: "Проверить строку",
    STUDY_POEM_NEXT: "Следующая строка",
    STUDY_POEM_SCORE: "Точно вспомнено строк: ${correct} из ${total}.",
    STUDY_POEM_EMPTY: "В этой заметке нет строк для тренировки.",
    STATS_HEATMAP_TITLE: "Активность повторений",
    STATS_HEATMAP_DESC: "Повторений в день за последние 30 дней",
    STATS_HEATMAP_SERIES: "Повторения",
    STATS_HEATMAP_SUMMARY: "Текущий стрик: ${streak} дн. · всего повторений в журнале: ${total}",
    ANKI_ORPHAN_HINT:
        "Этим заметкам Anki больше нет карточки в Obsidian. Они оставлены; отметьте те, что хотите удалить, и подтвердите.",
    ANKI_ORPHAN_DELETE_SELECTED: "Удалить выбранные (${n})",
    ANKI_ORPHAN_DELETED: "Удалено осиротевших заметок Anki: ${n}.",
    ANKI_SET_DECKMODE_NAME: "Карточки в нескольких деках Anki",
    ANKI_SET_DECKMODE_DESC:
        "Дубли: отдельная заметка Anki на каждую деку (независимое расписание). Теги: одна заметка, все деки как теги Anki; собирайте filtered decks по тегу, чтобы учить по декам без дублей.",
    ANKI_DECKMODE_DUPLICATES: "Дубль заметки на каждую деку",
    ANKI_DECKMODE_TAGS: "Одна заметка + теги (без дублей)",
    STATS_STREAK_TOOLTIP: "Текущий стрик повторений (дней подряд)",
    STATS_STREAK_BADGE: "стрик ${n} дн.",
    STATS_HEATMAP_YEAR_TITLE: "Активность повторений (год)",
    STATS_HEATMAP_YEAR_DESC: "Повторений в день за последние 365 дней",
    STATS_HEATMAP_CAL_TITLE: "Календарь повторений",
    STATS_HEATMAP_CAL_DESC:
        "Каждый квадрат — день; зеленее = больше повторений (период — как выбрано выше).",
    STATS_HEATMAP_CELL: "${date}: повторений ${count}",
    STATS_GAME_TITLE: "Геймификация",
    STATS_GAME_ENABLE: "Включить геймификацию",
    STATS_GAME_ENABLE_DESC: "Бадж-достижения, дневная цель и заморозка стрика.",
    STATS_GAME_GOAL: "Дневная цель (повторений)",
    STATS_GAME_GOAL_DESC: "Сколько повторений в день набирать; 0 отключает цель.",
    STATS_GAME_STATUS: "стрик ${n} дн. · ${done}/${goal} сегодня",
    STATS_GAME_TODAY: "Сегодня: ${done}/${goal} повторений",
    STATS_GAME_FREEZES:
        "Заморозки стрика: ${n}/${max}. Одна даётся за каждые 7 дней стрика и автоматически спасает его при пропуске одного дня.",
    STATS_GAME_GOAL_DONE: "Дневная цель выполнена: ${goal} повторений!",
    STATS_GAME_FREEZE_USED: "Использована заморозка: стрик сохранён.",
    STATS_GAME_FREEZE_EARNED: "Получена заморозка стрика!",
    STATS_GAME_BADGES: "Бадж-достижения",
    STATS_GAME_PROGRESS: "${cur}/${target}",
    BADGE_EARNED: "Получен бейдж: ${name}",
    BADGE_NAME_STREAK3: "Разогрев",
    BADGE_NAME_STREAK7: "Целая неделя",
    BADGE_NAME_STREAK30: "Железная привычка",
    BADGE_NAME_REVIEWS100: "Сотня",
    BADGE_NAME_REVIEWS1000: "Тысяча",
    BADGE_NAME_DAY10: "Спринт",
    BADGE_DESC_STREAK: "Занимайтесь ${n} дн. подряд",
    BADGE_DESC_REVIEWS: "Сделайте ${n} повторений всего",
    BADGE_DESC_TODAY: "Сделайте ${n} повторений за день",
    BADGE_METRIC_STREAK: "Стрик (дней подряд)",
    BADGE_METRIC_REVIEWS: "Всего повторений",
    BADGE_METRIC_TODAY: "Повторений за день",
    STATS_GAME_BADGE_REMOVE: "Удалить бейдж",
    STATS_GAME_CUSTOM_TITLE: "Свои бейджи",
    STATS_GAME_CUSTOM_NAME: "Новый бейдж: значок и название",
    STATS_GAME_CUSTOM_DESC:
        "Значок это эмодзи. Можно также править customBadges в data.json (см. документацию).",
    STATS_GAME_CUSTOM_PLACEHOLDER: "Название бейджа",
    STATS_GAME_CUSTOM_RULE: "Правило: метрика и цель",
    STATS_GAME_CUSTOM_ADD: "Добавить бейдж",
    STATS_GAME_CUSTOM_INVALID: "Введите название и цель не меньше 1.",
    STATS_HEATMAP_LESS: "Меньше",
    STATS_HEATMAP_MORE: "Больше",
    STATS_GAME_SESSION_LIMIT: "Размер умной сессии",
    STATS_GAME_SESSION_LIMIT_DESC: "Макс. карточек в умной сессии (сначала leech); 0 = без лимита.",
    STUDY_SUMMARY_TITLE: "Сессия завершена",
    STUDY_SUMMARY_EMPTY: "В этот раз ни одной карточки не повторено.",
    STUDY_SUMMARY_CARDS: "карточек",
    STUDY_SUMMARY_ACCURACY: "точность",
    STUDY_SUMMARY_MINUTES: "мин",
    STUDY_SUMMARY_FOCUS: "Подтянуть: ${decks}",
    STUDY_SUMMARY_CLEAN: "Ошибок нет, подтягивать нечего.",
    STUDY_POEM_HINT_BTN: "Подсказка: первое слово",
    STUDY_POEM_STRICT: "Строго (точные символы)",
    STUDY_POEM_START: "Начать со строки",
    BADGE_STREAK3: "Бадж: стрик 3 дня!",
    BADGE_STREAK7: "Бадж: стрик 7 дней!",
    BADGE_STREAK30: "Бадж: стрик 30 дней!",
    BADGE_REVIEWS100: "Бадж: 100 повторений!",
    BADGE_REVIEWS1000: "Бадж: 1000 повторений!",
    BADGE_DAY10: "Бадж: 10 повторений за день!",
};

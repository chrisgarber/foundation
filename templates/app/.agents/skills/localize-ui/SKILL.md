---
name: localize-ui
description: Author and verify i18next and react-i18next catalogs, plural messages, locale changes and translated failure states.
---

Worked example — [Translate a count after the data has loaded](references/live-count.md).

Choose keys by stable user meaning within a feature. Translate complete messages, including accessible names, validation, empty states and recovery actions. If two identical English labels express different actions, give translators distinct keys. Let the component translate at render time so the current language applies to cached domain values and errors.

Use one message with named interpolation values and i18next plural handling with a numeric count. Give translators control of word order. Use Intl with the resolved locale and an explicit timezone/currency where meaningful. Rich text with a link can use Trans with a controlled component list. Treat runtime strings as text; keep markup and navigation targets under application control. [i18next authoring](https://www.i18next.com/principles/best-practices) · [Plurals](https://www.i18next.com/translation-function/plurals) · [Trans](https://react.i18next.com/latest/trans-component)

Distinguish a person’s selected language from the server's representation. If an API returns language-independent data, switching language should re-render the view without duplicating the request. Include locale in the query key only for localized server responses. Persist the user's selection, update document language and direction at the language boundary, and select a supported fallback for missing locales. [i18next fallback](https://www.i18next.com/principles/fallback)

For new keys, compare supported catalogs and interpolation placeholders. Plural categories may differ by language. Exercise counts 0, 1 and 2, an unknown error code, locale switching while showing a failure, and at least one long label at narrow width. A fallback that masks a missing translation during tests can ship untranslated copy. Check each locale with fallback disabled or inspect the resources directly.

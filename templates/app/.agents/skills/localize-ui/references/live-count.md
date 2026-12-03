# Translate a count after the data has loaded

Cache rows or their numeric count once. Select the message at render time. English resources for an optional post list might include:

```json
{"postCount_one":"{{count}} post","postCount_other":"{{count}} posts"}
```

Spanish resources use `{{count}} publicación` and `{{count}} publicaciones`. Render `t("postCount", { count: posts.length })`. A number selects the plural category for the active language; language-specific forms and an optional zero message belong in resources. Use a separate key if the product means “loaded” as opposed to “total available”.

Test loaded counts 0, 1 and 2; change language while two rows are visible, then inspect the same status region and request counter. Expect “2 publicaciones” and the same fetch count. Test resources with fallback disabled so a missing translation fails. If a region reports changes, mount it before changing its text. A routine update should preserve keyboard focus. [i18next plural selection](https://www.i18next.com/translation-function/plurals) · [Accessible status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)

# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog], and this project adheres to [Semantic Versioning].

See tasks currently in development on [Unreleased] changes page.


## [1.3.0] - 2026-12-24

### FEATURES

* feat: Smart Search without Rapid UI. `searchBoxConfig.requestTypes` lists the search types `<search-box-smart>` switches between (`DefaultSearch`, `ConceptSearch`, `UnifiedSearch`; default: keyword and concept). The search type is kept in the address (`requestType=ConceptSearch`, the parameter Rapid UI uses), so links, reload and Back keep it
* feat: `config.requestType` makes Concept or Unified search the default for keyword searches
* feat: image search shrinks the photo in the browser before sending it (longest side 1024 px, JPEG). Phone photos used to fail: the Search API rejects images over about 3.5 MB with a 500 or a misleading "invalid JSON" 400. `HawksearchVue.imageToDataUrl(file, { maxSize, quality })` does the same for your own upload button
* feat: an image search stays in the address as a short id (`requestType=ImageSearch&image=<id>`; the image itself is kept in sessionStorage), so facets, paging, reload and Back keep the image search. AVIF images are accepted

### FIXES

* fix: the first search after a page load no longer adds a second history entry for the same page (the first Back press did nothing)
* fix: an image search starts from page 1 without the previous keyword and facets; a keyword search after an image search drops the image
* fix: a search without a keyword no longer searches for the word "undefined"
* fix: `requestType=DefaultSearch` is left out of the address
* fix: the image search panel is as wide as the search box (it ran off the right edge of the page, also on phones)

## [1.2.0] - 2026-12-22

### FEATURES

* feat: Instant Engage. `searchBoxConfig.showSuggestionsOnFocus: true` shows suggestions for an empty keyword (trending products, popular searches, trending categories) when the empty search box gets focus, and again when the box is cleared
* feat: Instant Engage tracking: a trending product sends the trending-item click event (18) with its ID (`suggestionItem.idField`, default `['id', 'key']`, since suggestions have no `DocId`); a trending category sends the trending-category click event (17)

### FIXES

* fix: a popular search or category picked from the suggestions searches on the site (on the search page, or the `search-page` of a search box elsewhere). It used to open the suggestion's `Url`, which can point at the Workbench preview
* fix: a failed suggestions request no longer leaves "Loading..." in the suggestion list
* fix: "View all matches" is hidden for Instant Engage products (there's nothing typed to match)
* fix: product names in the suggestions wrap at a normal line height (they used the list's 35px, one word per line)
* fix: on phones, the sticky facet rail sits below the HawkAI Assistant widget (z-index 101 → 40)

## [1.1.0] - 2026-12-18

### FEATURES

* feat: add "Did you mean" in autocomplete in ([#202](https://github.com/hawksearch/vue-hawksearch/pull/202)) 
* feat: recommendations carousel adapts the number of visible items to the available width (resize aware; `enableResponsive: false` keeps the fixed count) ([#204](https://github.com/hawksearch/vue-hawksearch/pull/204))
* feat: template overrides also accept the kebab-case id, e.g. `#vue-hawksearch-result-item` ([#204](https://github.com/hawksearch/vue-hawksearch/pull/204))
* feat: `sale`, `add2cart`, `add2cartmultiple` and `rate` tracking events can be sent with `trackEvent.track()` ([#204](https://github.com/hawksearch/vue-hawksearch/pull/204))

### FIXES

* fix: make library bundle AMD compatible in ([#200](https://github.com/hawksearch/vue-hawksearch/pull/200))
* fix: include `dist` when installed from git (`files`, `main` and `exports` in package.json) ([#204](https://github.com/hawksearch/vue-hawksearch/pull/204))
* fix: `createWidget({ config, store })` with a store from `createStore()` keeps the default config ([#204](https://github.com/hawksearch/vue-hawksearch/pull/204))
* fix: `config.i18n` is applied; `getI18n` no longer changes the shared messages ([#204](https://github.com/hawksearch/vue-hawksearch/pull/204))
* fix: `dispatchToStore` resolves on Back navigation and `updateUrl` resolves when `urlUpdate` is disabled ([#204](https://github.com/hawksearch/vue-hawksearch/pull/204))
* fix: `trackPageLoad()` uses the first widget with tracking and doesn't fail without `additionalParameters` ([#204](https://github.com/hawksearch/vue-hawksearch/pull/204))
* fix: default result card uses `resultItem.titleField` / `thumbField`, matches the content type case-insensitively, and `getField(..., { truncateTo })` truncates ([#204](https://github.com/hawksearch/vue-hawksearch/pull/204))
* fix: `facetConfig._persist: false` turns off the saved facet collapse state ([#204](https://github.com/hawksearch/vue-hawksearch/pull/204))
* fix: recommendations no longer write to the `widgetGuid` prop; the default recommendation card renders in Vue 3 and falls back to the item's fields for name and image ([#204](https://github.com/hawksearch/vue-hawksearch/pull/204))
* fix: examples' import maps include `@vue/devtools-api` (needed by vuex's browser build) ([#204](https://github.com/hawksearch/vue-hawksearch/pull/204))

## [1.0.0] - 2026-10-21

### FEATURES

* migrate to Vue 3 ([#188](https://github.com/hawksearch/vue-hawksearch/pull/188))
* add SearchBoxSmart component with image search and smart suggestions ([#184](https://github.com/hawksearch/vue-hawksearch/pull/184))
* add headers to all API calls ([#194](https://github.com/hawksearch/vue-hawksearch/pull/194))
* add canonical selections snapshot state sync ([#199](https://github.com/hawksearch/vue-hawksearch/pull/199))

### FIXES

* Vue 3 migration fixes ([#192](https://github.com/hawksearch/vue-hawksearch/pull/192))
* change negation facet prefix from `-` to `@` ([#198](https://github.com/hawksearch/vue-hawksearch/pull/198))

### BREAKING CHANGES

* replace `generateStoreInstance()` function with `createStore()` ([2a18a5a](https://github.com/hawksearch/vue-hawksearch/commit/2a18a5a01b83cf3e19d9b9d015d2a3a6232ae18c))

  The `generateStoreInstance()` method has been replaced with `createStore()`.

### CHANGES

* upgrade Vite and all dependencies ([#193](https://github.com/hawksearch/vue-hawksearch/pull/193))


[Unreleased]: https://github.com/hawksearch/vue-hawksearch/compare/v1.3.0...HEAD
[1.3.0]: https://github.com/hawksearch/vue-hawksearch/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/hawksearch/vue-hawksearch/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/hawksearch/vue-hawksearch/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/hawksearch/vue-hawksearch/compare/v0.9.107...v1.0.0
[Keep a Changelog]: https://keepachangelog.com/en/1.0.0/
[Semantic Versioning]: https://semver.org/spec/v2.0.0.html

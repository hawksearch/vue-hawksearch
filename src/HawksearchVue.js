import { createApp } from 'vue';
import { mapState } from 'vuex';
import history from 'history/browser';
import * as lodash from 'lodash-es';
import axios from 'axios';
import { default as getVueStore } from '@/store';
import { getI18n } from '@/i18n';
import { getParamName, parseURLparams, updateUrl } from '@/QueryString';
import { getVisitorId, getVisitId } from '@/CookieHandler';
import templateOverridePlugin from '@/plugins/templateOverridePlugin';
import SearchBox from '@/components/search-box/SearchBox.vue';
import SearchBoxSmart from '@/components/search-box/SearchBoxSmart.vue';
import Results from '@/components/results/Results.vue';
import FacetList from '@/components/facets/FacetList.vue';
import PageContent from '@/components/results/PageContent.vue';
import Recommendations from '@/components/results/recommendations/Recommendations.vue';
import useEventBus from '@/composables/useEventBus';
import { provideTrackingEvent } from '@/composables/useTrackingEvent';
import { FacetNegationService } from '@/core/services/FacetNegationService';
import { imageToDataUrl } from '@/core/SmartSearch';

class HawksearchVue {
    /** Smart Search: turns a photo into `ImageData`, shrunk to 1024 px (see core/SmartSearch.js). */
    static imageToDataUrl = imageToDataUrl;

    static defaultConfig = {
        clientGuid: '',
        apiUrl: 'https://searchapi-dev.hawksearch.net',
        searchUrl: '/api/v2/search',
        autocompleteUrl: '/api/autocomplete',
        recommendationUrl: '/api/recommendation/v2/getwidgetitems',
        dashboardUrl: '',
        widgetGuid: null,
        widgetUniqueid: null,
        websiteUrl: location.origin,
        trackEventUrl: null,
        indexName: null,
        indexNameRequired: false,
        language: null,
        additionalParameters: {},
        // Smart Search: the kind of search for keyword searches that don't name one ('UnifiedSearch' for every search)
        requestType: null,
        clientRemoteAddress: null, // Used for X-Forwarded-For header if defined
        searchBoxConfig: {
            reloadOnEmpty: false,
            redirectOnEmpty: false,
            redirectToCurrentPage: false,
            // Instant Engage: show suggestions (trending products, popular searches) when the empty box gets focus
            showSuggestionsOnFocus: false,
            // <search-box-smart>: the kinds of search its button switches between, e.g.
            // ['DefaultSearch', 'ConceptSearch', 'UnifiedSearch']. Default (null): Keyword and Concept.
            requestTypes: null
        },
        facetConfig: {
            collapsedByDefault: false,
            collapseAllExceptCurrentTarget: false,
            collapseOnDefocus: false
        },
        urlUpdate: {
            enabled: true,
            parameters: null
        },
        searchConfig: {
            initialSearch: true,
            redirectRules: true,
            scrollUpOnRefresh: true
        },
        resultItem: {
            titleField: 'itemname',
            linkField: 'url',
            thumbField: 'thumb',
            itemSelect: true,
            langIndiffFields: []
        },
        suggestionItem: {
            titleField: 'title',
            linkField: 'link',
            thumbField: 'thumb',
            // The item's unique ID, for the Instant Engage trending-item click event (suggestions have no DocId)
            idField: ['id', 'key'],
            itemSelect: true,
            langIndiffFields: []
        },
        pagination: {
            type: "dispatch"
        },
        paramsMapping: {},
        generateTemplateOverrides: true,
        i18n: {}
    }

    static widgetInstances = {}

    static storeInstances = {}

    static dataLayers = {}

    static paramWhitelist = ['CustomUrl', 'Query']

    /**
     *
     * @param {{state: Object, mutations: Object, actions: Object, getters: Object}} storeOverrides
     * @return {Store}
     */
    static createStore(storeOverrides) {
        var store = getVueStore(storeOverrides || {});
        var storeId = this.getUniqueIdentifier();
        store.commit('setStoreId', storeId);

        this.storeInstances[storeId] = store;

        return store;
    }

    /**
     * Creates the widget instance
     * This widget is the wrapping entity that holds all the structural logic
     * @param {HTMLElement|String} el The target element on which the widget is rendered
     * @param {Object} Object containing the config object or/and Vuex store instance
     *
     *      Examples:
     *          1. HawksearchVue.createWidget(el, { config }): The most basic instance initialization.
     *          It creates a Vue widget based on the passed config object. The config object is initially enriched with
     *          the default values if they are missing. A store instance is created to manage the data handling.
     *
     *          2. HawksearchVue.createWidget(el, { config, store }): This construct also creates a widget instance, but
     *          instead of creating a store instance, attaches the one provided. The provided store instance is retrivied
     *          from another widget. This way the two or more widgets are using the same data layer and all data driven
     *          actions are performed on all of them. The provided config object ensures that all widget specific
     *          handling is managed separetely from other synchronized widges.
     *
     *          3. HawksearchVue.createWidget(el, { store }): An edge case of Ex. 2. The created widget is fully synchronized
     *          with the provided data layer. It doesn't have specific context and behavior.
     */
    static createWidget(el, { config, store, dataLayer, components }) {
        if (!el || (!config && !store)) {
            return false;
        }

        var widgetId = this.getUniqueIdentifier();

        if (dataLayer && this.dataLayers.hasOwnProperty(dataLayer)) {
            var dataLayerStore = this.storeInstances[this.dataLayers[dataLayer]];

            if (dataLayerStore) {
                store = dataLayerStore;
            }
        }

        var storeConfig = this.mergeConfig(this.defaultConfig, config || {});
        if (!store) {
            // Generate a store instance to attach to widget
            store = this.createStore();
            if (dataLayer) {
                this.dataLayers[dataLayer] = store.state.storeId;
            }
        } else {
            // A store made with createStore() starts with an empty config: keep the defaults underneath
            storeConfig = this.mergeConfig(this.defaultConfig, this.mergeConfig(store.state.config, config || {}));
        }
        store.commit('updateConfig', storeConfig);

        const customComponents = components || {};

        // Merge passed components with defaults
        components = Object.assign({}, {
            SearchBox,
            SearchBoxSmart,
            Results,
            FacetList,
            PageContent,
            Recommendations,
        }, customComponents);

        var app = createApp({
            el,
            components,
            mounted() {
                try {
                    HawksearchVue.handleLanguageParameters(this);

                    history.listen(({ action, location }) => {
                        if (action == "POP") {
                            this.$store.commit('updatePendingSearch', {
                                Keyword: "",
                                FacetSelections: {}
                            });
                            this.dispatchToStore('fetchResults', parseURLparams(this), true);
                        }
                    });
                }
                catch (e) { }
            },
            data() {
                return {
                    widgetId,
                }
            },
            computed: {
                ...mapState([
                    'searchOutput',
                    'pendingSearch',
                    'config',
                ]),
            },
            setup() {
                const trackEvent = provideTrackingEvent(storeConfig);
                const { emit } = useEventBus();

                return { trackEvent, emit }
            },
            watch: {
                searchOutput: function (newValue, oldValue) {
                    this.emit('resultsupdate', newValue, oldValue);
                },
                pendingSearch: function (newValue, oldValue) {
                    this.emit('searchupdate', newValue, oldValue);
                }
            },
            methods: {
                dispatchToStore: function (action, params, isBack) {
                    return new Promise((resolve, reject) => {
                        this.$store.dispatch(action, params).then(() => {
                            var storeState = this.$store.state;

                            if (!isBack) {
                                updateUrl(this).then(() => {
                                    HawksearchVue.emitToAll('urlUpdated');
                                    resolve();
                                });
                            }
                            else {
                                resolve();
                            }
                            
                            var trackingActions = [
                                'fetchResults',
                                'applyFacets',
                                'applyPageNumber',
                                'applyPageSize',
                                'applySort',
                                'applySearchWithin',
                                'clearFacet',
                                'clearSelectionItem',
                                'clearSelectionField',
                                'clearAllSelectionsAndSearchWithin',
                            ];

                            if (trackingActions.includes(action) && this.trackEvent) {
                                this.trackEvent.track('searchtracking', {
                                    trackingId: storeState.searchOutput.TrackingId,
                                    typeId: this.trackEvent.getSearchType(storeState.pendingSearch, storeState.prevSearchOutput)
                                });
                            }

                            var pageLoadingActions = [
                                'fetchResults',
                                'applyFacets',
                                'applyPageNumber',
                                'applyPageSize',
                                'applySort',
                                'applySearchWithin',
                                'clearFacet',
                                'clearSelectionItem',
                                'clearSelectionField',
                                'clearAllSelectionsAndSearchWithin',
                            ];

                            if (pageLoadingActions.includes(action)) {
                                HawksearchVue.scrollToBeginning(this);
                            }
                        });
                    });
                }
            }
        });

        Object.keys(customComponents).forEach((name) => {
            app.component(name, customComponents[name]);
        });

        app.use(store);
        app.use(getI18n(storeConfig.i18n));
        app.use(templateOverridePlugin, storeConfig);

        const widget = app.mount(el);

        this.widgetInstances[widgetId] = widget;

        return widget;
    }

    static getWidgetStore(widget) {
        if (widget) {
            return widget.$store
        }
    }

    static handleRedirectRules(searchOutput, config) {
        return new Promise((resolve, reject) => {
            if (searchOutput && searchOutput.Redirect && searchOutput.Redirect.Location && config.searchConfig.redirectRules) {
                setTimeout(function () {
                    location.assign(searchOutput.Redirect.Location);
                }, 1)
            }
            else {
                resolve();
            }
        })
    }

    static isWhitelistedParam(key) {
        return this.paramWhitelist.includes(key);
    }

    static addWhitelistParams(params) {
        if (params) {
            if (typeof params == 'string') {
                params = [params];
            }

            if (lodash.isArray(params)) {
                this.paramWhitelist = lodash.union(this.paramWhitelist, params);
            }
        }
    }

    static fetchResults(searchParams, store, callback) {
        if (!callback) {
            callback = function () { };
        }

        if (!this.requestConditionsMet(store)) {
            callback(false)
            return false;
        }

        if (store.state.searchCancelation) {
            store.state.searchCancelation.abort();
            store.commit('updateSearchCancelation', null);
        }

        if (!searchParams) {
            searchParams = {};
        }

        var config = store.state.config;
        var clientData = this.getClientData(store);

        var params = lodash.merge({}, searchParams,
            {
                ClientGuid: config.clientGuid,
                IndexName: this.getIndexName(config),
                ClientData: clientData
            },
            config.additionalParameters);

        // Smart Search: the default kind of search, and an image only for an image search
        params.RequestType = params.RequestType || config.requestType || undefined;
        if (params.RequestType !== 'ImageSearch') {
            delete params.ImageData;
        }
        if (!params.RequestType || params.RequestType === 'DefaultSearch') {
            delete params.RequestType;
        }

        store.commit('updateWaitingForInitialSearch', false);
        const controller = new AbortController();
        store.commit('updateSearchCancelation', controller);

        axios.post(this.getFullSearchUrl(store), params, {
            signal: controller.signal,
            headers: this.getHawksearchHeaders(config)
        }).then(response => {
            if (response.status == '200' && response.data) {
                HawksearchVue.handleRedirectRules(response.data, config).then(() => {
                    callback(response.data);
                });
            }
        }).catch(err => {
            if (!axios.isCancel(err)) {
                callback(false, true);
            }
        });
    }

    static getFullSearchUrl(store) {
        var config = store.state.config;
        let url = new URL(config.searchUrl, config.apiUrl);
        return url.href;
    }

    static getAbsoluteUrl(path, store) {
        if (path) {
            var config = store.state.config;
            var url = new URL(path, config.websiteUrl);
            return url.href;
        }
    }

    static isIE() {
        var ua = window.navigator.userAgent;
        var old_ie = ua.indexOf('MSIE ');
        var new_ie = ua.indexOf('Trident/');

        return ((old_ie > -1) || (new_ie > -1))
    }

    static handleAdditionalParameters(widget) {
        var store = this.getWidgetStore(widget);
        var urlParams = new URLSearchParams(location.search);
        var additionalParameters = {};

        this.paramWhitelist.forEach(key => {
            if (urlParams.get(getParamName(key, widget))) {
                additionalParameters[key] = urlParams.get(getParamName(key, widget));
            }
        });

        if (Object.keys(additionalParameters).length) {
            var config = lodash.cloneDeep(widget.config);
            config.additionalParameters = lodash.merge({}, config.additionalParameters, additionalParameters);
            store.commit('updateConfig', config);
        }
    }

    static initialSearch(widget) {
        if (!widget) {
            console.error('Widget not supplied');
            return false;
        }

        var store = this.getWidgetStore(widget);

        if (!store) {
            console.error("Store instance not supplied");
            return false
        }

        this.handleAdditionalParameters(widget);

        var searchParams = parseURLparams(widget);

        widget.dispatchToStore('fetchResults', searchParams);

        if(store.state.isFirstInitialSearch){
            store.commit('updateInitialSearchUrl', location.search);
            store.commit('updateIsFirstInitialSearch', false);
        }
    }

    static mergeConfig(configA, configB) {
        var a = lodash.cloneDeep(configA);
        var b = lodash.cloneDeep(configB);

        var mergedConfig = lodash.merge({}, a, b);

        Object.keys(mergedConfig).forEach((key) => {
            if (lodash.isArray(mergedConfig[key]) && a[key] && lodash.isArray(a[key]) && b[key] && lodash.isArray(b[key])) {
                mergedConfig[key] = lodash.union(a[key], b[key]);
            }
        });

        return mergedConfig
    }

    static getUniqueIdentifier() {
        return lodash.times(16, () => (Math.random() * 0xF << 0).toString(16)).join('');
    }

    static getFacetParamName(facet) {
        return facet.ParamName ? facet.ParamName : facet.Field;
    }

    static requestConditionsMet(store) {
        if (!store) {
            console.error("Store instance not supplied");
            return false;
        }

        var config = store.state.config;

        if (config.indexNameRequired && !config.indexName) {
            console.error("Index name is required to execute the request");
            return false;
        }

        return true;
    }

    static extendSearchData(searchOutput, pendingSearch, searchParams, callback) {
        if (!callback) {
            callback = function () { };
        }

        if (!searchOutput || !pendingSearch) {
            callback(null);
            return false;
        }

        var extendedSearchParams = Object.assign({}, searchOutput);
        var paramPool = pendingSearch.FacetSelections;

        var handleSelections = (options, param) => {
            options.map(value => {
                value.Selected = Boolean(paramPool[this.getFacetParamName(param)].find(param => {
                    return param == value.Value
                }));

                value.Negated = Boolean(paramPool[this.getFacetParamName(param)].find(param => {
                    return param == FacetNegationService.negate(value.Value)
                }));

                if (value.Negated) {
                    value.Selected = true;
                }

                if (value.Children && value.Children.length) {
                    handleSelections(value.Children, param);
                }
            });
        }

        extendedSearchParams?.Facets?.map(facet => {
            if (facet.Values && facet.Values.length && paramPool.hasOwnProperty(this.getFacetParamName(facet))) {
                handleSelections(facet.Values, facet);
            }

            if (facet.Values && facet.Values.length && facet.SwatchData && facet.SwatchData.length) {
                let newFacetValues = [];
                for (var i = 0; i < facet.Values.length; i++) {
                    let value = facet.Values[i];
                    let swatchData = facet.SwatchData.find(sd => sd.Value.toLowerCase() == value.Value.toLowerCase());
                    value = Object.assign({}, swatchData, value);
                    if(Boolean(value.AssetName) || Boolean(value.Color)) {
                        newFacetValues.push(value);
                    }
                }
                const facetValues = facet.Values.map(value => value.Value.toLowerCase());
                const swatchWithNoFacet = facet.Values.filter(sd => !facetValues.includes(sd.Value.toLowerCase()));
                swatchWithNoFacet.forEach(sd => {
                    if (Boolean(sd.AssetName) || Boolean(sd.Color)) {
                        newFacetValues.push(sd);
                    }
                });
                facet.Values = newFacetValues;
            }
            else if (facet.Values && facet.Values.length && facet.Ranges && facet.Ranges.length) {
                facet.Values = facet.Values.map(facetValue => {
                    return Object.assign({}, facet.Ranges.find(item => item.Value.toLowerCase() == facetValue.Value.toLowerCase()), facetValue);
                });
            }

            return facet;
        });

        callback(extendedSearchParams);
    }

    static applyFacets(facet, pendingSearchFacets, callback) {
        if (!callback) {
            callback = function () { };
        }

        if (!facet || !pendingSearchFacets) {
            callback({})
            return false;
        }

        var field = this.getFacetParamName(facet);
        var searchParamFacets = Object.assign({}, pendingSearchFacets);

        // Create or clear the facet values
        searchParamFacets[field] = [];

        var handleCheckboxes = function (options) {
            options.forEach(value => {
                if (value.Negated) {
                    searchParamFacets[field].push(FacetNegationService.negate(value.Value));
                }
                else if (value.Selected) {
                    searchParamFacets[field].push(value.Value);
                }

                if (value.Children && value.Children.length) {
                    handleCheckboxes(value.Children);
                }
            });
        }

        switch (facet.FacetType) {
            case 'checkbox':
            case 'link':
            case 'nestedcheckbox':
            case 'size':
            case 'nestedlinklist':
            case 'swatch':
                handleCheckboxes(facet.Values);

                if (searchParamFacets[field].length == 0) {
                    delete searchParamFacets[field];
                }
                break;

            case 'openRange':
            case 'slider':
                searchParamFacets[field].push(facet.Value);
                break;
        }

        callback(searchParamFacets);
    }

    static fetchRecommendations(store, widgetParams, callback) {
        if (!callback) {
            callback = function () { };
        }

        if (!this.requestConditionsMet(store)) {
            callback(false)
            return false;
        }

        var config = store.state.config;
        var params = {
            ClientGuid: config.clientGuid,
            IndexName: this.getIndexName(config),
            DisplayFullResponse: true,
            visitId: getVisitId(),
            visitorId: getVisitorId(),
            enablePreview: true,
            widgetUids: [
                {
                    widgetGuid: widgetParams.widgetGuid || config.widgetGuid,
                    uniqueid: widgetParams.widgetUniqueid || config.widgetUniqueid
                }
            ],
            contextProperties: {
                uniqueid: widgetParams.widgetUniqueid || config.widgetUniqueid
            },
            renderHTML: false
        }

        axios.post(config.recommendationUrl, params, {
            headers: this.getHawksearchHeaders(config)
        }).then(response => {
            if (response.status == '200' && response.data) {
                callback(response.data);
            }
        }).catch(err => {
            if (!axios.isCancel(err)) {
                callback(false, true);
            }
        });
    }

    static fetchSuggestions(searchParams, store, callback) {
        if (!this.requestConditionsMet(store)) {
            return false;
        }

        if (store.state.autocompleteCancelation) {
            store.state.autocompleteCancelation.abort();
            store.commit('updateAutocompleteCancelation', null);
        }

        if (!callback) {
            callback = function () { };
        }

        if (!searchParams) {
            searchParams = {};
        }

        var config = store.state.config;
        var clientData = this.getClientData(store);
        var params = lodash.merge({}, searchParams,
            {
                ClientGuid: config.clientGuid,
                IndexName: this.getIndexName(config),
                ClientData: clientData,
                DisplayFullResponse: true
            },
            config.additionalParameters);

        const controller = new AbortController();
        store.commit('updateAutocompleteCancelation', controller);

        axios.post(this.getFullAutocompleteUrl(store), params, {
            signal: controller.signal,
            headers: this.getHawksearchHeaders(config)
        }).then(response => {
            if (response && response.status == '200' && response.data) {
                callback(response.data);
            }
        }).catch(err => {
            if (!axios.isCancel(err)) {
                callback(false);
            }
        });
    }

    static redirectSearch(keyword, widget, searchPageUrl, ignoreRedirectRules, facetSelections, requestType) {
        var redirect = new URL(searchPageUrl, location.href);
        var store = this.getWidgetStore(widget);
        var config = store.state.config;

        if (keyword) {
            redirect.searchParams.set(getParamName('keyword', widget), encodeURIComponent(keyword));
        }

        for (let [field, values] of Object.entries(facetSelections || {})) {
            redirect.searchParams.set(getParamName(field, widget), values.map(v => encodeURIComponent(v)).join(','));
        }

        if (requestType && requestType !== 'DefaultSearch') {
            redirect.searchParams.set(getParamName('requestType', widget), requestType);
        }

        if (config.indexName) {
            redirect.searchParams.set(getParamName('indexName', widget), config.indexName);
        }

        if (store.state.language) {
            redirect.searchParams.set(getParamName('language', widget), encodeURIComponent(store.state.language));
        }

        for (let [key, value] of Object.entries(config.additionalParameters)) {
            if (this.isWhitelistedParam(key)) {
                redirect.searchParams.set(getParamName(key, widget), encodeURIComponent(value));
            }
        }

        if (keyword || config.searchBoxConfig.redirectOnEmpty || facetSelections) {
            if (!ignoreRedirectRules && keyword && config.searchConfig.redirectRules) {
                this.fetchResults({ Keyword: keyword }, store, () => {
                    location.assign(redirect);
                });
            }
            else {
                location.assign(redirect);
            }
        }
    }

    static handleLanguageParameters(widget) {
        var store = this.getWidgetStore(widget);
        var language = store.state.language || widget.config.language;
        var urlParams = new URLSearchParams(location.search);
        var urlLanguage = urlParams.get(getParamName('language', widget))

        if (urlLanguage) {
            language = urlLanguage;
        }

        store.commit("updateLanguage", language);

        if (widget.trackEvent) {
            widget.trackEvent.setLanguage(language);
        }
    }

    static getClientData(store) {
        var visitorId = getVisitorId()
        var clientData = {
            "VisitorId": visitorId
        };

        if (store.state.language && visitorId) {
            clientData["Custom"] = {
                "language": store.state.language
            };
        }

        return clientData;
    }

    static getFullAutocompleteUrl(store) {
        var config = store.state.config;
        let url = new URL(config.autocompleteUrl, config.apiUrl);
        return url.href;
    }

    static getIndexName(config) {
        var urlParams = new URLSearchParams(location.search);
        var urlIndexName = urlParams.get('indexName');
        var configIndexName = config.indexName;

        return configIndexName || urlIndexName || "";
    }

    static getFacetFieldNames(store) {
        var fields = [];

        store.state.searchOutput.Facets.forEach(facet => {
            fields.push(this.getFacetParamName(facet));
        })

        return fields;
    }

    static isMobile() {
        return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    }

    static trackPageLoad(){
        // Uses the first widget that has tracking set up (trackEventUrl in its config)
        var widget = Object.values(HawksearchVue.widgetInstances).find((w) => w && w.trackEvent);

        if (widget) {
            var additionalParams = HawksearchVue.getWidgetStore(widget).state.config.additionalParameters;
            var additionalParamsCustomUrl = additionalParams && additionalParams.CustomUrl;

            widget.trackEvent.track('pageload', { pageType: additionalParamsCustomUrl ? 'landing' : 'custom' });
        }
    }

    static emitToAll(eventType) {
        let args = Array.prototype.slice.call(arguments,1);
        for (let [id, widget] of Object.entries(HawksearchVue.widgetInstances)) {
            widget.emit(eventType, ...args);
        }
    }

    static scrollToBeginning(widget) {
        if (widget.config.searchConfig.scrollUpOnRefresh) {
            if (!window.location.hash && widget.config.searchConfig.scrollUpOnRefresh) {
                window.scrollTo( { top: widget.$el.getBoundingClientRect().top, behavior: 'smooth' });
            }
        }
    }

    static collapseAllFacets() {
        Object.values(HawksearchVue.widgetInstances).forEach(w => {
            if (!w || !w.$ || !w.$store) {
                console.warn('Skipping widget without store:', w);
                return;
            }
            w.$store.dispatch('triggerFacetCollapse');
        })
    }

    // Utility function to construct Hawksearch API headers
    static getHawksearchHeaders(config) {
        const headers = {
            'X-HawkSearch-ClientGuid': config.clientGuid || '',
            'User-Agent': (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : 'Unknown'
        };
        // Only set X-Forwarded-For if clientRemoteAddress is defined
        if (config.clientRemoteAddress) {
            headers['X-Forwarded-For'] = config.clientRemoteAddress;
        }
        return headers;
    }
}

export default HawksearchVue;

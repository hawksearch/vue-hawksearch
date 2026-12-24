<template>
    <div class="hawk__searchBox" @click.stop="">
        <SearchBoxImage
            ref="searchBoxImage"
            :visible="imageSearchVisible"
            @update:visible="onImageSearchVisibilityChange"
        />

        <div class="hawk__searchFull smart-search">
            <span class="hawk__line search-input">
                <search-icon-svg/>
                <input type="text" :placeholder="$t(placeholder)" v-model="keyword" @input="onFullSearchInput"
                       @keydown="onFullSearchKeyDown" @focus="onFullSearchFocus" @blur="onFullSearchBlur"/>
                <button type="button" @click="toggleRequestType">{{ $t(toggleButtonText) }}</button>
            </span>
            <button
                type="button"
                class="image-search-btn"
                aria-label="Image search"
                :aria-expanded="imageSearchVisible ? 'true' : 'false'"
                @click="toggleImageSearch"
            >
                <image-search-icon-svg/>
            </button>
        </div>

        <search-suggestions :field-focused="fieldFocused" :keyword="keyword" @suggestion-search="searchFor"></search-suggestions>
    </div>
</template>

<script>
import {mapActions, mapGetters, mapState} from 'vuex';
import SearchIconSvg from "../svg/SearchIconSvg.vue";
import ImageSearchIconSvg from "../svg/ImageSearchIconSvg.vue";
import SearchSuggestions from "./SearchSuggestions.vue";
import SearchBoxImage from "./SearchBoxImage.vue";
import useEventBus from '@/composables/useEventBus';

export default {
    name: 'search-box-smart',
    props: ['indexName', 'searchPage', 'templateOverride'],
    components: {
        SearchSuggestions,
        SearchBoxImage,
        SearchIconSvg,
        ImageSearchIconSvg
    },
    setup() {
        const {on, off} = useEventBus();

        return {on, off};
    },
    mounted() {
        this.selectAutocorrectSuggestionHandler = (selectedSuggestion) => {
            this.keyword = selectedSuggestion;
            this.searchFull();
        };
        this.on('selectAutocorrectSuggestion', this.selectAutocorrectSuggestionHandler);
    },
    data() {
        return {
            keyword: null,
            keywordEnter: null,
            suggestionDelay: null,
            fieldFocused: false,
            suggestionClick: false,
            imageSearchVisible: false,
            requestType: this.$store.state.pendingSearch.RequestType !== 'ImageSearch' && this.$store.state.pendingSearch.RequestType
                || 'DefaultSearch'
        }
    },
    methods: {
        ...mapActions(['updateRecentSearch']),
        searchFull(options = {}) {
            this.cancelSuggestions();

            let searchBoxConfig = this.config.searchBoxConfig;
            let searchPage = this.searchPage || location.pathname;

            this.updateRecentSearch(this.keyword);

            if (searchBoxConfig.redirectToCurrentPage || (this.searchPage && this.searchPage !== location.pathname)) {
                HawksearchVue.redirectSearch(this.keyword, this.$root, searchPage, options.ignoreRedirectRules, null, this.requestType);
            } else if (this.keyword || searchBoxConfig.reloadOnEmpty) {
                this.keywordEnter = this.keyword;
                this.$root.dispatchToStore('fetchResults', {
                    Keyword: this.keyword || "",
                    FacetSelections: {},
                    PageNo: 1,
                    RequestType: this.requestType,
                    ImageData: undefined
                });
            }
        },
        // A popular search or category picked from the suggestions: search for it on the site
        searchFor(request) {
            this.cancelSuggestions();
            this.fieldFocused = false;
            this.keyword = request.Keyword || '';
            let searchBoxConfig = this.config.searchBoxConfig;
            let searchPage = this.searchPage || location.pathname;
            this.updateRecentSearch(this.keyword);
            if (searchBoxConfig.redirectToCurrentPage || (this.searchPage && this.searchPage !== location.pathname)) {
                HawksearchVue.redirectSearch(this.keyword, this.$root, searchPage, false, request.FacetSelections, this.requestType);
            } else {
                this.keywordEnter = this.keyword;
                this.$root.dispatchToStore('fetchResults', {
                    Keyword: this.keyword,
                    FacetSelections: request.FacetSelections || {},
                    PageNo: 1,
                    RequestType: this.requestType,
                    ImageData: undefined
                });
            }
        },
        // Instant Engage: suggestions for an empty keyword (trending products, popular searches)
        showInstantEngage() {
            this.fieldFocused = true;
            this.$store.commit('updateLoadingSuggestions', true);
            clearTimeout(this.suggestionDelay);
            this.$root.dispatchToStore('fetchSuggestions', {Keyword: ''});
        },
        onFullSearchFocus() {
            if (!this.keyword && this.config.searchBoxConfig.showSuggestionsOnFocus) {
                this.showInstantEngage();
            }
        },
        onFullSearchKeyDown(e) {
            if (e.key === 'Enter') {
                this.searchFull();
                e.stopPropagation();
                e.preventDefault();
            }
        },
        onFullSearchInput(e) {
            const keyword = e.target.value;

            if (keyword) {
                this.fieldFocused = true;
                this.$store.commit('updateLoadingSuggestions', true);

                clearTimeout(this.suggestionDelay);
                this.suggestionDelay = setTimeout(() => {
                    this.$root.dispatchToStore('fetchSuggestions', {Keyword: keyword});
                }, 250);
            } else if (this.config.searchBoxConfig.showSuggestionsOnFocus) {
                this.showInstantEngage();
            } else {
                this.cancelSuggestions();
            }
        },
        onFullSearchBlur() {
            setTimeout(() => {
                if (!this.suggestionClick) {
                    this.fieldFocused = false;
                    this.keyword = this.keywordEnter;
                    this.cancelSuggestions();
                }
            }, 250);
        },
        onClick(e) {
            e.stopPropagation();
        },
        cancelSuggestions() {
            clearTimeout(this.suggestionDelay);
            this.$store.commit('updateLoadingSuggestions', false);
            this.$store.commit('updateSuggestions', null);
        },
        toggleImageSearch() {
            this.imageSearchVisible = !this.imageSearchVisible;
            if (!this.imageSearchVisible) {
                this.$refs.searchBoxImage?.clearImageData();
            }
        },
        onImageSearchVisibilityChange(visible) {
            this.imageSearchVisible = visible;
            if (!visible) {
                this.$refs.searchBoxImage?.clearImageData();
            }
        },
        // The button switches to the next kind of search in searchBoxConfig.requestTypes
        toggleRequestType() {
            this.requestType = this.nextRequestType;
        }
    },
    computed: {
        ...mapState([
            'searchOutput',
            'pendingSearch'
        ]),
        requestTypes() {
            const types = (this.config.searchBoxConfig && this.config.searchBoxConfig.requestTypes) || [];
            return types.length ? types : ['DefaultSearch', 'ConceptSearch'];
        },
        nextRequestType() {
            const i = this.requestTypes.indexOf(this.requestType);
            return this.requestTypes[(i + 1) % this.requestTypes.length];
        },
        ...mapGetters([
            'config',
        ]),
        placeholder() {
            return { ConceptSearch: 'Search by Concept', UnifiedSearch: 'Search by Keyword or Concept' }[this.requestType]
                || 'Search by Keyword';
        },
        toggleButtonText() {
            return { ConceptSearch: 'or Concepts', UnifiedSearch: 'or Keyword and Concept' }[this.nextRequestType]
                || 'or Keywords';
        }
    },
    watch: {
        requestType(newValue, oldValue) {
            // Only trigger search if there is a keyword, and not when the switch just shows the current search's kind
            const current = this.pendingSearch.RequestType || 'DefaultSearch';
            if (this.keyword && newValue !== current) {
                this.searchFull();
            }
        },
        // Back, Forward and reload change the search: show its kind on the button
        'pendingSearch.RequestType'(type) {
            if (type !== 'ImageSearch' && this.requestTypes.includes(type || 'DefaultSearch')) {
                this.requestType = type || 'DefaultSearch';
            }
        },
        searchOutput(newValue) {
            if (newValue && newValue.Keyword && newValue.Keyword.length) {
                this.keyword = newValue.Keyword;
            }
        }
    },
    beforeUnmount: function () {
        this.off('selectAutocorrectSuggestion', this.selectAutocorrectSuggestionHandler);
    }
}
</script>

<style scoped lang="scss"></style>

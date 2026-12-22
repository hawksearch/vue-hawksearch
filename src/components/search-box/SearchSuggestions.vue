<template>
    <div class="hawk-autosuggest-menu">
        <template v-if="fieldFocused && (loadingSuggestions || suggestions)">
            <div class="hawk-dropdown-menu hawk-autosuggest-menu__list hawk-autosuggest-outer-list">
                <template v-if="loadingSuggestions">
                    <div class="hawk-autosuggest-menu__item">{{ $t('Loading') }}...</div>
                </template>
                <template v-else-if="suggestions.Products.length
                || suggestions.Categories.length 
                || suggestions.Popular.length 
                || suggestions.Content.length">
                    <div v-if="suggestions.Products.length" class="hawk-autosuggest-inner-list">
                        <h3>{{ suggestions.ProductHeading }}</h3>
                        <ul>
                            <suggestion-item
                                v-for="item in suggestions.Products"
                                :item="item"
                                :key="item.Results.DocId || item.ProductName"
                                @item-selected="onItemSeleted"
                            />
                        </ul>
                        <div v-if="!suggestions.Products[0].IsRecommended" @click="viewAllMatches" class="view-matches">View all matches</div>
                    </div>
                    <div v-if="suggestions.Categories.length || suggestions.Popular.length || suggestions.Content.length" 
                        class="hawk-autosuggest-inner-container"
                    >
                        <categories-container
                            @select="selectSuggestion"
                            v-if="suggestions.Categories.length"
                            :suggestions="suggestions"
                            :keyword="keyword"
                        />
                        <popular-container
                            @select="selectSuggestion"
                            v-if="suggestions.Popular.length"
                            :suggestions="suggestions"
                            :keyword="keyword"
                        />
                        <content-container
                            v-if="suggestions.Content.length"
                            :suggestions="suggestions"
                            :keyword="keyword"
                        />
                    </div>
                </template>
                <template v-if="dymItems.length">
                    <div class="hawk-autocorrect-suggestion-container" v-memo="[dymItems.length, dymItems.map(i => i.Url).join(','), JSON.stringify(dymItems.map(i => i.Value)), keyword]">
                        <h3 v-once>{{ dymHeading }}</h3>
                        <ul class="hawk-autocorrect-suggestion">
                            <dym-content-item
                                v-for="item in dymItems"
                                :key="item.Url"
                                :item="item"
                                :keyword="keyword"
                            />
                        </ul>
                    </div>
                </template>
                <template v-if="shouldShowNoResults">
                    <div class="hawk-autosuggest-menu__item">{{ $t('No Results') }}</div>
                </template>
            </div>
        </template>
    </div>
</template>

<script>
import { mapState } from 'vuex';
import SuggestionItem from './SuggestionItem.vue';
import CategoriesContainer from './CategoriesContainer.vue';
import PopularContainer from './PopularContainer.vue';
import ContentContainer from './ContentContainer.vue';
import DymContentItem from './DymContentItem.vue';
import useTrackingEvent from '@/composables/useTrackingEvent';

export default {
    name: 'search-suggestions',
    props: ['fieldFocused', 'keyword'],
    emits: ['viewAllMatches', 'suggestionSearch'],
    components: {
        SuggestionItem,
        CategoriesContainer,
        PopularContainer,
        ContentContainer,
        DymContentItem
    },
    methods: {
        onItemSeleted: function (item) {
            if (this.trackEvent && item.getTitle() && item.getLink() && this.keyword) {
                this.trackEvent.track('autocompleteclick', {
                    keyword: this.keyword,
                    suggestType: this.trackEvent.SuggestType.TopProductMatches,
                    name: item.getTitle(),
                    url: item.getLink()
                });
            }
            // Instant Engage: a trending product (IsRecommended)
            if (this.trackEvent && item.item && item.item.IsRecommended && item.getLink()) {
                this.trackEvent.track('autocompleteitemclick', {
                    itemId: item.getItemId(),
                    url: item.getLink()
                });
            }
            if (item.getLink()) {
                location.assign(item.getLink());
            }
        },
        selectSuggestion: function (request) {
            this.$emit('suggestionSearch', request);
        },
        viewAllMatches: function () {
            this.$emit('viewAllMatches');
        }
    },
    computed: {
        ...mapState([
            'suggestions',
            'loadingSuggestions'
        ]),
        dymItems() {
            return this.suggestions?.DymContentSearch || [];
        },
        dymHeading() {
            return this.suggestions?.DYMContentHeading || '';
        },
        shouldShowNoResults() {
            return !this.loadingSuggestions
                && !this.suggestions?.Products?.length
                && !this.suggestions?.Categories?.length
                && !this.suggestions?.Popular?.length
                && !this.suggestions?.Content?.length
                && !this.dymItems.length;
        }
    },
    setup() {
        const { trackEvent } = useTrackingEvent();
        return { trackEvent }
    }
}
</script>

<style scoped lang="scss">
</style>

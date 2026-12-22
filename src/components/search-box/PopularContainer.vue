<template>
    <div v-if="suggestions && suggestions.Popular && suggestions.Popular.length">
        <h3>{{ suggestions.PopularHeading }}</h3>
        <div v-for="popular in suggestions.Popular" :key="popular.Value" class="autosuggest-menu__item">
            <div v-html="htmlEntityDecode(popular.Value)" @click="onClick(popular)"></div>
        </div>
    </div>
</template>

<script>
import useTrackingEvent from '@/composables/useTrackingEvent';

export default {
    name: 'popular-container',
    props: ['suggestions', 'keyword'],
    emits: ['select'],
    methods: {
        htmlEntityDecode: function (value) {
            var decoded = new DOMParser().parseFromString(value, "text/html");
            return decoded.documentElement.textContent;
        },
        onClick: function (item) {
            item = { ...item };
            if (this.trackEvent && item.Value && item.Url && this.keyword) {
                this.trackEvent.track('autocompleteclick', {
                    keyword: this.keyword,
                    suggestType: this.trackEvent.SuggestType.PopularSearches,
                    name: item.Value,
                    url: item.Url
                });
            }
            // Search for it on the site. (item.Url can point at the Workbench preview.)
            let keyword = item.RawValue || this.htmlEntityDecode(item.Value);
            if (keyword) {
                this.$emit('select', { Keyword: keyword });
            }
        },
    },
    setup() {
        const { trackEvent } = useTrackingEvent();
        return { trackEvent }
    }
}
</script>

<style scoped lang="scss"></style>

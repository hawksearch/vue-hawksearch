<template>
    <div v-if="suggestions && suggestions.Categories && suggestions.Categories.length">
        <h3>{{ suggestions.CategoryHeading }}</h3>
        <div v-for="category in suggestions.Categories" :key="category.Value" class="autosuggest-menu__item">
            <div v-html="htmlEntityDecode(category.Value)" @click="onClick(category)"></div>
        </div>
    </div>
</template>

<script>
import useTrackingEvent from '@/composables/useTrackingEvent';

export default {
    name: 'categories-container',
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
                    suggestType: this.trackEvent.SuggestType.TopCategories,
                    name: item.Value,
                    url: item.Url
                });
            }
            // Instant Engage: a trending category
            if (this.trackEvent && item.IsRecommended && item.FieldQSName) {
                this.trackEvent.track('autocompletecategoryclick', {
                    field: item.FieldQSName,
                    value: decodeURIComponent(item.FieldQSValue || ''),
                    url: item.Url
                });
            }
            // Search on the site with the category selected. (item.Url can point at the Workbench preview.)
            let name = this.htmlEntityDecode(item.Value);
            if (item.FieldQSName) {
                this.$emit('select', {
                    Keyword: name,
                    FacetSelections: { [item.FieldQSName]: [decodeURIComponent(item.FieldQSValue || '')] }
                });
            }
            else if (item.Url) {
                location.assign(item.Url);
            }
        }
    },
    setup() {
        const { trackEvent } = useTrackingEvent();
        return { trackEvent }
    }
}
</script>

<style scoped lang="scss"></style>

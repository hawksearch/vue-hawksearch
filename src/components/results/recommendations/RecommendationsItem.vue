<template>
    <div class="hawk-recommendations__item-name">
        <div class="hawk-recommendations__item" @click="onClick">
            <result-image :imagePath="image"></result-image>

            <div class="hawk-results__item-name">
                <span>{{ title }}</span>
            </div>
        </div>
    </div>
</template>

<script>
    import { mapState, mapGetters } from 'vuex';
    import ResultImage from '../ResultImage.vue';
    import useTrackingEvent from '@/composables/useTrackingEvent';

    export default {
        name: "recommendations-item",
        data: function () {
            return {}
        },
        components: {
            ResultImage
        },
        props: {
            widgetGuid: {
                default: null
            },
            result: {
                default: null
            },
            requestId: {
                default: null
            },
            linkField: {
                default: null
            },
            isItemClickable: {
                default: null
            }
        },
        computed: {
            ...mapState([
                'recommendationsOutput',
            ]),
            ...mapGetters([
                'getResponseField',
                'config',
            ]),
            // itemName / imageUrl are often empty: fall back to the item's fields (customDict)
            title: function () {
                var resultItem = this.config.resultItem || {};
                return this.getField('itemName') ||
                    (resultItem.titleField && this.getCustomDictField(resultItem.titleField)) ||
                    this.getCustomDictField('name');
            },
            image: function () {
                var resultItem = this.config.resultItem || {};
                return this.getField('imageUrl') ||
                    (resultItem.thumbField && this.getCustomDictField(resultItem.thumbField));
            }
        },
        setup() {
            const { trackEvent } = useTrackingEvent();
            return { trackEvent }
        },
        methods: {
            getField: function (fieldName) {
                if (this.result &&
                    this.result[fieldName] &&
                    this.result[fieldName].length) {

                    return this.result[fieldName];
                }
            },
            getCustomDictField: function (fieldName) {
                var config = this.config;

                if (config && config.language) {
                    fieldName += `_${config.language}`;
                }

                if (this.result &&
                    this.result.customDict &&
                    this.result.customDict[fieldName]) {

                    return this.result.customDict[fieldName];
                }
            },
            getLink: function () {
                var linkField = this.linkField || this.config.resultItem.linkField;
                var link = this.getCustomDictField(linkField);

                if (link) {
                    return HawksearchVue.getAbsoluteUrl(link, this.$store);
                }
            },
            getJsonData: function (fieldName) {
                if (!this.getField(fieldName)) return;

                try {
                    return JSON.parse(this.getField(fieldName));
                } catch (error) {
                    console.log('Property parsing to JSON failed');
                }
            },
            onClick: function (e) {

                if(this.isItemClickable){
                    var link = this.getLink();

                    if (this.trackEvent) {
                        this.trackEvent.track('recommendationclick', {
                            widgetGuid: this.widgetGuid || this.config.widgetGuid,
                            uniqueId: this.result.id,
                            requestId: this.requestId,
                            itemIndex: this.result.itemIndex || null
                        });
                    }

                    if (link && this.config.resultItem.itemSelect) {
                        location.assign(link);
                    }
                }
            }
        }
    };
</script>

<style scoped lang="scss">
</style>
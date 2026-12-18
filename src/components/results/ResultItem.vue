<template>
    <div :class="isContent ? 'hawk-results__contentItem' : 'hawk-results__item'" @click="onClick">
        <a :href="link">
            <template v-if="isContent">
                <h4 class="hawk-results__hawk-contentTitle">
                    {{ title }}
                </h4>
                <template v-if="getField('description_short')">
                    <div>{{ getField('description_short') }}</div>
                </template>
            </template>
            <template v-else>
                <result-image :imagePath="image"></result-image>
                <div class="hawk-results__item-name">
                    <span>{{ title }}</span>
                </div>
            </template>
        </a>
    </div>
</template>

<script>
    import { mapState, mapGetters } from 'vuex';
    import * as lodash from 'lodash-es';
    import ResultImage from './ResultImage.vue';
    import AddToCart from './AddToCart.vue';
    import useTrackingEvent from '@/composables/useTrackingEvent';

    export default {
        name: "ResultItem",
        data: function () {
            return {}
        },
        components: {
            ResultImage,
            AddToCart
        },
        props: {
            result: {
                default: null
            },
            linkField: {
                default: null
            },
            templateOverride: {
                default: null
            }
        },
        computed: {
            ...mapState([
                'searchOutput'
            ]),
            ...mapGetters([
                'getResponseField',
                'config',
            ]),
            link: function () {
                const linkField = this.linkField || this.config.resultItem.linkField;
                const link = this.getField(linkField);

                if (link) {
                    return HawksearchVue.getAbsoluteUrl(link, this.$store);
                }
            },
            // resultItem.titleField / thumbField from the config, then the old fixed fields
            title: function () {
                const resultItem = this.config.resultItem || {};
                return (resultItem.titleField && this.getField(resultItem.titleField)) || this.getField('itemname');
            },
            image: function () {
                const resultItem = this.config.resultItem || {};
                return (resultItem.thumbField && this.getField(resultItem.thumbField)) || this.getField('image');
            },
            isContent: function () {
                return String(this.getField('type') || '').toLowerCase() === 'content';
            }
        },
        setup() {
            const { trackEvent } = useTrackingEvent();
            return { trackEvent }
        },
        methods: {
            getField: function (fieldName, options) {
                var storeState = this.$store.state;
                var langIndiffFields = (this.config.resultItem && this.config.resultItem.langIndiffFields && this.config.resultItem.langIndiffFields.length) ? this.config.resultItem.langIndiffFields : [];

                if (storeState.language && !lodash.includes(langIndiffFields, fieldName)) {
                    fieldName += `_${storeState.language}`;
                }

                if (this.result &&
                    this.result.Document &&
                    this.result.Document[fieldName] &&
                    this.result.Document[fieldName].length) {

                    if (options) {
                        if (options.truncateTo) {
                            return this.truncateValue(this.result.Document[fieldName][0], options.truncateTo);
                        }

                        if (options.parseAsArray) {
                            return this.result.Document[fieldName];
                        }
                    }

                    return this.result.Document[fieldName][0];
                }
            },
            truncateValue: function (value, limit) {
                if (value) {
                    var truncated = '';
                    var arrValue = value.split(' ');

                    limit = parseInt(limit) || 100;

                    if (arrValue.length < 2) {
                        truncated = value.substr(0, limit);
                    }
                    else {
                        var appoxValue = '';

                        for (var i = 0; i < arrValue.length && appoxValue.length < limit; i++) {
                            appoxValue += " " + arrValue[i];
                        }

                        truncated = appoxValue;
                    }

                    if (value.length > limit) {
                        truncated += ' ...'
                    }

                    return truncated;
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
                const link = this.link;

                if (this.trackEvent) {
                    this.trackEvent.track('click', {
                        event: e,
                        uniqueId: this.result.DocId,
                        trackingId: this.getResponseField('TrackingId'),
                        url: link
                    });
                }

                // if (link && this.$root.config.resultItem.itemSelect) {
                //     location.assign(link);
                // }
            },
            absoluteUrl: function (url) {
                return HawksearchVue.getAbsoluteUrl(url, this.$store);
            }
        }
    };
</script>

<style scoped lang="scss">
</style>

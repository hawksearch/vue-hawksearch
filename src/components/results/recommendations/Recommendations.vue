<template>
    <div ref="recommendations-wrapper" class="recommendations-wrapper">
        <template v-if="widgetItem.recommendationItems">
            <div class="recommendations-title">
                <h4>{{ widgetItem.widgeTitle }}</h4>
            </div>

            <template v-if="widgetItem.isCarousel">
                <div class="recommendations-wrapper-inner" :style="{ opacity: showComponent, transition: 'opacity 0.3s' }">
                    <div class="filler"></div>

                    <div v-if="widgetItem.carouselData.showNextPrevButtons" class="slider-button-prev" @click="slide('prev')" :style="{ height: itemHeight + 'px' }">
                        <left-chevron-svg icon-class="hawk-pagination__left" />
                    </div>

                    <div class="recommendations-container slider-enabled" :style="{ width: visibleCount * itemWidth + 'px', height: itemHeight + 'px' }" @mousedown="onMouseDown" @mousemove="dragMouse" @mouseup="onMouseUp">
                        <div class="recommendations-container-inner" :style="[{left: slideOffset + 'px'}, isNavigationClicked ? { transition: 'left ' + widgetItem.carouselData.animationSpeed + 'ms'} : {transition : 'none'} ]">
                            <recommendations-item class="recommendations-item"
                                                  v-for="result in widgetItem.recommendationItems"
                                                  :key="result.id"
                                                  :result="result"
                                                  :requestId="requestId"
                                                  :widgetGuid="resolvedWidgetGuid"
                                                  :style="{ width: itemWidth + 'px'}"
                                                  :isItemClickable="isItemClickable">
                                                  </recommendations-item>
                        </div>
                    </div>

                    <div v-if="widgetItem.carouselData.showNextPrevButtons" class="slider-button-next" @click="slide('next')" :style="{ height: itemHeight + 'px' }">
                        <right-chevron-svg icon-class="hawk-pagination__right" />
                    </div>

                    <div class="filler"></div>
                </div>
                <div v-if="widgetItem.carouselData.showDots" class="recommendations-navigation">
                    <div class="filler"></div>
                    <div v-for="index in Math.ceil(widgetItem.recommendationItems.length / visibleCount)" :key="index" class="recommendations-navigation-item" @click="navigateTo(index)">
                    </div>
                    <div class="filler"></div>
                </div>
            </template>
            <template v-else>
                <recommendations-item class="recommendations-item"
                                      v-for="result in widgetItem.recommendationItems"
                                      :key="result.id"
                                      :result="result"
                                      :requestId="requestId"
                                      :widgetGuid="resolvedWidgetGuid"></recommendations-item>
            </template>
        </template>
    </div>
</template>

<script>
    import RecommendationsItem from './RecommendationsItem.vue'
    import PlaceholderItem from '../PlaceholderItem.vue'
    import LeftChevronSvg from '../../svg/LeftChevronSvg.vue'
    import RightChevronSvg from '../../svg/RightChevronSvg.vue'

    export default {
        name: 'recommendations',
        components: {
            RecommendationsItem,
            PlaceholderItem,
            LeftChevronSvg,
            RightChevronSvg
        },
        props: {
            widgetGuid: {
                default: null
            },
            widgetUniqueid: {
                default: null
            }
        },
        mounted() {
            window.addEventListener('resize', this.onResize);

            setTimeout(() => {
                if (this.$refs['recommendations-wrapper'] && this.$refs['recommendations-wrapper'].getBoundingClientRect) {
                    this.measure();

                    this.$store.dispatch('fetchRecommendations', { widgetGuid: this.widgetGuid, widgetUniqueid: this.widgetUniqueid })
                        .then(response => {
                            var widgetItem = response.widgetItems.length ? response.widgetItems[0] : {};

                            if (widgetItem.recommendationItems && widgetItem.recommendationItems.length) {
                                // A prop can't be changed from inside: keep the widget's own GUID separately
                                this.resolvedWidgetGuid = this.widgetGuid || widgetItem.widgetGuid;

                                this.requestId = response.requestId;
                                this.widgetItem = widgetItem;
                                this.layout();
                            }
                        }, error => { })
                }
            }, 2000)
        },
        data() {
            return {
                requestId: null,
                widgetItem: {},
                slideOffset: 0,
                componentWidth: 1000,
                itemWidth: 300,
                itemHeight: 300,
                filler: 100,
                showComponent: 0,
                positions: {
                clientX: 0,
                prevClientX: 0,
                movementX: 0,
                direction: null
                },
                isMouseDown: false,
                isNavigationClicked: true,
                isItemClickable: true,
                resolvedWidgetGuid: this.widgetGuid,
                minItemWidth: 180
            }
        },
        computed: {
            // Items shown at once: the widget's "visible" count, fewer when the space is too narrow for them
            visibleCount: function () {
                var carouselData = this.widgetItem.carouselData || {};
                var nofVisible = parseInt(carouselData.nofVisible) || 1;

                if (carouselData.enableResponsive === false) {
                    return nofVisible;
                }

                var buttons = (!this.fillerWidth && carouselData.showNextPrevButtons) ? 2 * 80 : 0;
                var fits = Math.floor((this.componentWidth - (2 * this.fillerWidth) - buttons) / this.minItemWidth);
                return Math.max(1, Math.min(nofVisible, fits));
            },
            scrollCount: function () {
                var scrollNumber = parseInt((this.widgetItem.carouselData || {}).scrollNumber) || 1;
                return Math.min(scrollNumber, this.visibleCount);
            },
            fillerWidth: function () {
                return this.componentWidth < 768 ? 0 : this.filler;
            }
        },
        beforeUnmount() {
            window.removeEventListener('resize', this.onResize);
        },
        methods: {
            measure: function () {
                var wrapper = this.$refs['recommendations-wrapper'];

                if (wrapper && wrapper.getBoundingClientRect) {
                    this.componentWidth = wrapper.getBoundingClientRect().width;
                }
            },
            layout: function () {
                if (this.widgetItem.carouselData) {
                    // on narrow screens the prev/next buttons (80px each in the stylesheet) take the fillers' place
                    var buttons = (!this.fillerWidth && this.widgetItem.carouselData.showNextPrevButtons) ? 2 * 80 : 0;

                    this.itemWidth = Math.floor((this.componentWidth - (2 * this.fillerWidth) - buttons) / this.visibleCount);
                    this.slideOffset = 0;
                }
            },
            onResize: function () {
                clearTimeout(this.resizeTimer);
                this.resizeTimer = setTimeout(() => {
                    var width = this.componentWidth;
                    this.measure();

                    if (width != this.componentWidth) {
                        this.layout();
                    }
                }, 150);
            },
            onMouseUp: function (event) {
                this.isMouseDown = false;
                this.positions.prevClientX = 0
                this.positions.clientX = 0
                this.isNavigationClicked = true;
                this.positions.direction = null
                setTimeout(() => { this.isItemClickable = true }, 200);
            },
            onMouseDown: function (event){
                this.positions.clientX = event.clientX;
                this.isMouseDown = true
                this.isNavigationClicked = false;
            },
            dragMouse: function (event) {
                if (this.isMouseDown == true) {
                    this.isItemClickable = false

                    if (this.positions.prevClientX == 0){
                        this.positions.movementX = this.positions.clientX - event.clientX
                    }
                    else {
                        this.positions.movementX = this.positions.prevClientX - event.clientX
                    }

                    this.positions.prevClientX = event.clientX

                    if (this.positions.movementX < 0) {
                        this.positions.direction = 'prev'
                    }
                    else {
                        this.positions.direction = "next"
                    }

                    var absDelta = Math.abs(this.positions.movementX)
                    var maxSlideOffset = ((this.widgetItem.recommendationItems.length - this.visibleCount) * this.itemWidth)

                    if (this.positions.direction == "prev" && this.slideOffset < 0) {
                        if(this.slideOffset + absDelta >= 0)
                            this.slideOffset = 0
                        else
                            this.slideOffset += absDelta
                    }
                    else if (this.positions.direction == "next" && Math.abs(this.slideOffset) < maxSlideOffset ) {
                        if(Math.abs(this.slideOffset - absDelta) >= maxSlideOffset)
                            this.slideOffset = - maxSlideOffset
                        else
                            this.slideOffset -= absDelta
                    }
                }
            },
            slide: function (direction) {
                var delta = (this.scrollCount * this.itemWidth);
                this.isNavigationClicked = true;
                var maxSlideOffset = ((this.widgetItem.recommendationItems.length - this.visibleCount) * this.itemWidth)

                if (direction == "prev" && this.slideOffset < 0) {
                    if(this.slideOffset + delta >= 0)
                        this.slideOffset = 0
                    else
                        this.slideOffset += delta
                }
                else if (direction == "next" && Math.abs(this.slideOffset) < maxSlideOffset) {
                    if(Math.abs(this.slideOffset - delta) >= maxSlideOffset)
                        this.slideOffset = - maxSlideOffset
                    else
                        this.slideOffset -= delta
                }
            },
            navigateTo: function (index) {
                this.slideOffset = -((index - 1) * (this.scrollCount * this.itemWidth));
            }
        },
        watch: {
            widgetItem: function (item) {
                var height = 0;

                if (item && item.isCarousel && item.recommendationItems) {
                    setTimeout(() => {
                        var recommendationItems = this.$el.querySelectorAll("[class*=recommendations-item]");

                        if (recommendationItems.length) {
                            recommendationItems.forEach(recommendationItem => {
                                if (recommendationItem.getBoundingClientRect().height > height) {
                                    height = recommendationItem.getBoundingClientRect().height;
                                }
                            })

                            this.itemHeight = height;
                            this.showComponent = 1;
                        }
                    }, 1000)
                }
                else {
                    this.showComponent = 1;
                }
            }
        }
    }
</script>

<style scoped lang="scss">
.recommendations-container:hover {
    cursor: pointer;
}
</style>

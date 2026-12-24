import { createBrowserHistory } from 'history';
import * as lodash from 'lodash-es';
import { recallImage, rememberImage, toRequestType } from '@/core/SmartSearch';

const stateToURLParam = {
    Keyword: 'keyword',
    SortBy: 'sort',
    PageNo: 'pg',
    MaxPerPage: 'mpp',
    CustomUrl: 'lpurl',
    SearchWithin: 'searchWithin',
    IndexName: 'indexName',
    RequestType: 'requestType'
}

const rangeFacets = [];

export function addToRangeFacets(facetName) {
    rangeFacets.push(facetName);
}

export function getParamName(paramName, widget, reverse) {
    var mappingTable = widget.config.paramsMapping;

    for (let [mKey, mValue] of Object.entries(mappingTable)) {
        if (reverse) {
            [mKey, mValue] = [mValue, mKey];
        }

        if (mKey == paramName) {
            paramName = mValue;
        }
    }

    return paramName;
}

export function parseURLparams(widget) {
    var params = new URLSearchParams(urlStringToParamEntries(location.search));
    var paramList = Object.keys(Object.fromEntries(params.entries()));
    var pendingSearch = {};

    let mappedStateToURLParam = lodash.mapValues(stateToURLParam, paramName => { return getParamName(paramName, widget) });

    for (let [key, value] of Object.entries(mappedStateToURLParam)) {
        pendingSearch[key] = params.get(value);
        lodash.pull(paramList, value)
    }

    // Smart Search: the image itself isn't in the address, only its id (see rememberImage)
    const imageParam = getParamName('image', widget);
    pendingSearch.RequestType = toRequestType(pendingSearch.RequestType);
    if (pendingSearch.RequestType === 'ImageSearch') {
        pendingSearch.ImageData = recallImage(params.get(imageParam));
        if (!pendingSearch.ImageData && !pendingSearch.Keyword) {
            // the image is gone (another tab, or the tab was closed): show the normal results instead
            pendingSearch.RequestType = undefined;
        }
    }
    lodash.pull(paramList, imageParam);

    if (paramList.length) {
        pendingSearch.FacetSelections = {};

        paramList.forEach(param => {
            pendingSearch.FacetSelections[decodeURIParam(getParamName(param, widget, true))[0]]
                = decodeURIParam(params.get(param)?.split(',')); // decode
        });
    }

    return lodash.pickBy(pendingSearch);
}

// The first search after the page loads replaces the page's own history entry: pushing it added a second entry
// for the same page, so the first Back press seemed to do nothing.
let firstUrlUpdate = true;

export function updateUrl(widget) {
    return new Promise((resolve, reject) => {
        const history = createBrowserHistory();

        if (widget.config.urlUpdate.enabled) {
            const search = getSearchQueryString(widget);
            if (firstUrlUpdate || search === location.search) {
                history.replace({ search });
            } else {
                history.push({ search });
            }
            firstUrlUpdate = false;
        }

        resolve();
    });
}

function getSearchQueryString(widget) {
    var storeState = HawksearchVue.getWidgetStore(widget).state;
    var pendingSearch = storeState.pendingSearch;

    var paramEntries = [];

    for (let [stateField, urlParam] of Object.entries(stateToURLParam)) {
        paramEntries.push([urlParam, pendingSearch[stateField]])
    }

    // a keyword search needs no requestType in the address, unless the site made another kind the default
    if (pendingSearch.RequestType === 'DefaultSearch' && !storeState.config.requestType) {
        paramEntries = paramEntries.filter(([param]) => param !== 'requestType');
    }

    var searchQuery = {
        ...Object.fromEntries(paramEntries),
        image: pendingSearch.RequestType === 'ImageSearch' && pendingSearch.ImageData
            ? rememberImage(pendingSearch.ImageData)
            : undefined,
        language: storeState.language,
        ...pendingSearch.FacetSelections
    };

    searchQuery = lodash.pickBy(searchQuery);
    searchQuery = lodash.mapKeys(searchQuery, (value, paramName) => getParamName(paramName, widget))

    return convertObjectToQueryString(searchQuery);
}

function convertObjectToQueryString(queryObj) {
    var params = new URLSearchParams();
    var queryArray = [];
    var value;

    for (const key in queryObj) {
        value = queryObj[key];

        if (value) {
            if (rangeFacets.includes(key)) {
                if (lodash.isArray(value)) {
                    value = value.map(i => i.replace(',', '::'));
                }
                else {
                    value = value.replace(',', '::');
                }
            }

            if (lodash.isArray(value)) {
                value = value.map(i => encodeURIComponent(i));
            }
            else {
                value = encodeURIComponent(value);
            }
        }

        params.set(key, value);
    }

    params.forEach((paramValue, paramKey) => queryArray.push(paramKey + '=' + paramValue));

    if (queryArray.length) {
        return '?' + queryArray.join('&');
    }
    else {
        return '';
    }
}

function decodeURIParam(value) {
    if (value && lodash.isString(value) && value.length > 1) {
        value = value.split(',');
        value = value.map(i => decodeURIComponent(i));

        if (value.length == 1) {
            value = value.map(i => i.replace('::', ','));
        }

        return value;
    }
    else {
        return value;
    }
}

function urlStringToParamEntries(searchQuery) {
    if (searchQuery && typeof searchQuery == 'string' && searchQuery.length) {
        if (searchQuery[0] == '?') {
            searchQuery = searchQuery.slice(1);
        }
        return searchQuery.split('&').map(i => [i.split('=')[0], decodeURIComponent(i.split('=')[1]).replace('+', ' ')]);
    }
    else {
        return searchQuery
    }
}

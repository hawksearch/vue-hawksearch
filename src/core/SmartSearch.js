// Smart Search helpers: the search types, keeping an image for Back and reload, and shrinking photos.

/** The search types the Search API accepts in `RequestType`. */
export const REQUEST_TYPES = ['DefaultSearch', 'ConceptSearch', 'UnifiedSearch', 'ImageSearch'];

/** A request type from the address, or undefined when it isn't one the Search API knows. */
export function toRequestType(value) {
    return REQUEST_TYPES.find((type) => type === value);
}

const IMAGE_KEY = 'hawksearch-image:';
const MAX_IMAGES = 5;

function storage() {
    try {
        return typeof window !== 'undefined' ? window.sessionStorage : undefined;
    } catch (e) {
        // storage can be blocked (privacy settings): image searches then work, but not after a reload
        return undefined;
    }
}

/** A short id for an image, the same for the same image (FNV-1a hash of the data URL). */
function imageId(imageData) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < imageData.length; i++) {
        hash ^= imageData.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(36);
}

/**
 * Keeps an image for this browser tab (sessionStorage) and returns its id for the address (`image=<id>`), so Back
 * and reload can run the same image search again. The image itself never goes in the address. Only the last five
 * images are kept.
 */
export function rememberImage(imageData) {
    const id = imageId(imageData);
    const store = storage();
    if (store) {
        try {
            const ids = (store.getItem(IMAGE_KEY + 'ids') || '').split(',').filter((x) => x && x !== id);
            ids.push(id);
            while (ids.length > MAX_IMAGES) {
                store.removeItem(IMAGE_KEY + ids.shift());
            }
            store.setItem(IMAGE_KEY + id, imageData);
            store.setItem(IMAGE_KEY + 'ids', ids.join(','));
        } catch (e) {
            // storage full: the search still runs, only a reload loses the image
        }
    }
    return id;
}

/** The image kept by `rememberImage`, or undefined (another tab, or the tab was closed). */
export function recallImage(id) {
    if (!id) {
        return undefined;
    }
    const store = storage();
    return (store && store.getItem(IMAGE_KEY + id)) || undefined;
}

/**
 * Turns an image file (from a file input, drag and drop or the phone camera) into the `data:image/jpeg;base64,…`
 * string that `ImageData` takes. The image is shrunk to `maxSize` pixels on its longest side first: the Search API
 * refuses images over about 3 MB, and phone photos are bigger than that. The photo is turned the right way up.
 * @param {Blob} file
 * @param {{maxSize?: number, quality?: number}} [options] maxSize default 1024, quality (JPEG, 0 to 1) default 0.85
 * @returns {Promise<string>}
 */
export async function imageToDataUrl(file, options = {}) {
    const maxSize = options.maxSize || 1024;
    const quality = options.quality || 0.85;

    if (file.type && !file.type.startsWith('image/')) {
        throw new Error('Not an image: ' + file.type);
    }

    let source, width, height;
    if (typeof createImageBitmap === 'function') {
        source = await createImageBitmap(file, { imageOrientation: 'from-image' });
        width = source.width;
        height = source.height;
    } else {
        source = await loadImage(file);
        width = source.naturalWidth;
        height = source.naturalHeight;
    }

    const scale = Math.min(1, maxSize / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    // transparent parts of a PNG would turn black in a JPEG
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    if (typeof source.close === 'function') {
        source.close();
    }
    return canvas.toDataURL('image/jpeg', quality);
}

function loadImage(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            resolve(img);
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('This image could not be read'));
        };
        img.src = url;
    });
}

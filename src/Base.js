'use strict';

const RequestHandler = require('./RequestHandler');
const fs = require('fs');

/**
 * @abstract
 */
class Base {
    /**
     * @param {{ requestPerMinutes?: number; burst?: boolean }} [options]
     */
    constructor(options) {
        this.requestHandler = new RequestHandler(options);
        /**
         * The default headers to use for each request
         * @type {{ [header: string]: string }}
         */
        this.defaultHeaders;
    }

    /**
     * @param {string} url - The URL
     * @param {any} options - The options
     * @memberof Base
     * @private
     * @returns {void}
     */
    _status(url, options) {
        return this.requestHandler.queueRequest(this._formatRequest(url, 'get', options), { beforeNextRequest: options.beforeNextRequest || 60 });
    }

    /**
     * @param {string} url - The URL
     * @param {string} method - The method
     * @param {any} options - The options
     * @returns {Function} - The function created to execute the request
     * @memberof Base
     * @private
     */
    _formatRequest(url, method, options) {
        return async() => {
            const headers = {
                ...this.defaultHeaders,
                'User-Agent': options.userAgent,
                ...(options.headers || {})
            };

            let fetchUrl = url;
            if (options.params) {
                const searchParams = new URLSearchParams();
                for (const [key, value] of Object.entries(options.params)) {
                    if (value !== undefined && value !== null) {
                        searchParams.append(key, String(value));
                    }
                }
                const qs = searchParams.toString();
                if (qs) {
                    fetchUrl += `?${qs}`;
                }
            }

            const fetchOptions = {
                method: method.toUpperCase(),
                headers,
            };

            if (['post', 'put', 'patch', 'delete'].includes(method) && options.data !== undefined) {
                fetchOptions.body = JSON.stringify(options.data);
            }

            if (options.timeout) {
                fetchOptions.signal = AbortSignal.timeout(options.timeout);
            }

            const responseType = options.requestOptions && options.requestOptions.responseType;

            const response = await fetch(fetchUrl, fetchOptions);

            if (!response.ok) {
                const error = new Error(`Request failed with status ${response.status}`);
                error.response = {
                    status: response.status,
                    data: await response.json().catch(() => null)
                };
                throw error;
            }

            let data;
            if (responseType === 'arraybuffer') {
                data = Buffer.from(await response.arrayBuffer());
            } else {
                data = await response.json();
            }

            return {
                data,
                status: response.status,
            };
        };
    }

    /**
     * @param {any} baseParams - The base params
     * @param {any} paramsToAdd - The params to add
     * @param {any} options - The options
     * @returns {any} - The baseParams object with the parameters added
     * @memberof Base
     * @private
     */
    _addURLParams(baseParams, paramsToAdd, options) {
        if (!Array.isArray(paramsToAdd)) {
            baseParams = Object.assign(baseParams, paramsToAdd);
        } else {
            for (const param of paramsToAdd) {
                if (typeof options[param] !== 'undefined') {
                    baseParams[param] = options[param];
                }
            }
        }
        return baseParams;
    }

    /**
     * @param {string} path - The path
     * @returns {Promise<Buffer>} The file
     * @private
     * @memberof Base
     */
    _readFileAsync(path) {
        return new Promise((resolve, reject) => {
            fs.readFile(path, (err, data) => {
                if (err) {
                    return reject(err);
                }
                resolve(data);
            });
        });
    }
}

module.exports = Base;

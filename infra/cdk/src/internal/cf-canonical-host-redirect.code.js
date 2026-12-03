var CANONICAL_HOST = '__CANONICAL_HOST__';
var RETIRED_SERVICE_WORKER_PATH = '__RETIRED_SERVICE_WORKER_PATH__';
var RETIRED_SERVICE_WORKER_SOURCE = '__RETIRED_SERVICE_WORKER_SOURCE__';
var WEBAUTHN_RELATED_ORIGINS_PATH = '/.well-known/webauthn';
var WEBAUTHN_RELATED_ORIGINS_DOCUMENT = '__WEBAUTHN_RELATED_ORIGINS_DOCUMENT__';
var WEBAUTHN_RELATED_ORIGINS_CACHE_CONTROL = 'max-age=300';
var METHODS_KEPT_BY_A_301 = ['GET', 'HEAD'];

function isCanonicalHost(request) {
  var hostHeader = request.headers && request.headers.host;
  if (!hostHeader || !hostHeader.value) {
    return true;
  }
  return hostHeader.value.toLowerCase() === CANONICAL_HOST;
}

function serializeQueryString(querystring) {
  var parts = [];
  for (var name in querystring) {
    var parameter = querystring[name];
    var values = parameter.multiValue ? parameter.multiValue : [parameter];
    for (var index = 0; index < values.length; index++) {
      parts.push(name + '=' + values[index].value);
    }
  }
  return parts.length === 0 ? '' : '?' + parts.join('&');
}

function retiredServiceWorkerResponse() {
  return {
    statusCode: 200,
    statusDescription: 'OK',
    headers: {
      'content-type': { value: 'text/javascript; charset=utf-8' },
      'cache-control': { value: 'no-cache' },
    },
    body: RETIRED_SERVICE_WORKER_SOURCE,
  };
}

function webAuthnRelatedOriginsResponse() {
  return {
    statusCode: 200,
    statusDescription: 'OK',
    headers: {
      'content-type': { value: 'application/json' },
      'cache-control': { value: WEBAUTHN_RELATED_ORIGINS_CACHE_CONTROL },
    },
    body: WEBAUTHN_RELATED_ORIGINS_DOCUMENT,
  };
}

function redirectResponse(request) {
  var isMethodKeptBy301 = METHODS_KEPT_BY_A_301.indexOf(request.method) !== -1;
  return {
    statusCode: isMethodKeptBy301 ? 301 : 308,
    statusDescription: isMethodKeptBy301 ? 'Moved Permanently' : 'Permanent Redirect',
    headers: {
      location: {
        value:
          'https://' + CANONICAL_HOST + request.uri + serializeQueryString(request.querystring),
      },
    },
  };
}

function handler(event) {
  var request = event.request;
  if (isCanonicalHost(request)) {
    return null;
  }
  if (RETIRED_SERVICE_WORKER_PATH !== null && request.uri === RETIRED_SERVICE_WORKER_PATH) {
    return retiredServiceWorkerResponse();
  }
  if (WEBAUTHN_RELATED_ORIGINS_DOCUMENT !== null && request.uri === WEBAUTHN_RELATED_ORIGINS_PATH) {
    return webAuthnRelatedOriginsResponse();
  }
  return redirectResponse(request);
}

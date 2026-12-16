import { ɵisHostAllowed as _isHostAllowed } from '@angular/platform-server';

const TRUST_ALL_PROXY_HEADERS = '*';
const VALID_HOST_REGEX = /^(?:[a-zA-Z0-9._-]+|\[[0-9a-fA-F:.]+\])(?::\d+)?$/;
const VALID_PORT_REGEX = /^\d+$/;
const VALID_PROTO_REGEX = /^https?$/i;
const TOKEN_REGEX = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const INVALID_UNQUOTED_VALUE_REGEX = /["\\\s]/;
const CONTROL_CHAR_REGEX = /[\x00-\x08\x0a-\x1f\x7f]/;
function getFirstHeaderValue(value) {
  return value?.toString().split(',', 1)[0]?.trim();
}
function isProxyHeaderAllowed(headerName, trustProxyHeaders) {
  return trustProxyHeaders.has(TRUST_ALL_PROXY_HEADERS) || trustProxyHeaders.has(headerName.toLowerCase());
}
function normalizeTrustProxyHeaders(trustProxyHeaders) {
  if (!trustProxyHeaders) {
    return new Set();
  }
  if (trustProxyHeaders === true) {
    return new Set([TRUST_ALL_PROXY_HEADERS]);
  }
  const normalizedTrustedProxyHeaders = new Set();
  for (const header of trustProxyHeaders) {
    const lowerHeader = header.toLowerCase();
    if (lowerHeader === TRUST_ALL_PROXY_HEADERS) {
      throw new Error(`"${TRUST_ALL_PROXY_HEADERS}" is not allowed as a value for the "trustProxyHeaders" option.`);
    }
    const isValid = lowerHeader === 'forwarded' || lowerHeader.startsWith('x-forwarded-');
    if (!isValid) {
      throw new Error(`"${header}" is not a valid proxy header. Trusted proxy headers must be "forwarded" or start with "x-forwarded-".`);
    }
    normalizedTrustedProxyHeaders.add(lowerHeader);
  }
  return normalizedTrustedProxyHeaders;
}
function parseForwardedHeader(headerValue) {
  const params = Object.create(null);
  const raw = Array.isArray(headerValue) ? headerValue.join(', ') : headerValue;
  if (!raw) {
    return params;
  }
  const len = raw.length;
  let i = 0;
  while (i < len) {
    while (i < len && (raw[i] === ' ' || raw[i] === '\t' || raw[i] === ';')) {
      i++;
    }
    if (i >= len || raw[i] === ',') {
      break;
    }
    const keyStart = i;
    while (i < len && raw[i] !== '=' && raw[i] !== ';' && raw[i] !== ',') {
      i++;
    }
    const key = sliceTrimmedOws(raw, keyStart, i).toLowerCase();
    if (!TOKEN_REGEX.test(key)) {
      throw new Error(`Malformed "Forwarded" header: invalid parameter name "${key}".`);
    }
    if (raw[i] !== '=') {
      if (raw[i] === ',') {
        break;
      }
      i++;
      continue;
    }
    i++;
    while (i < len && (raw[i] === ' ' || raw[i] === '\t')) {
      i++;
    }
    let value;
    if (raw[i] === '"') {
      i++;
      let segmentStart = i;
      let closed = false;
      value = '';
      while (i < len) {
        const ch = raw[i];
        if (ch === '"') {
          value = segmentStart === i && value === '' ? '' : value + raw.slice(segmentStart, i);
          i++;
          closed = true;
          break;
        }
        if (ch === '\\') {
          if (i + 1 >= len) {
            throw new Error(`Malformed "Forwarded" header: unterminated escape sequence in parameter "${key}" value.`);
          }
          value += raw.slice(segmentStart, i) + raw[i + 1];
          i += 2;
          segmentStart = i;
        } else {
          i++;
        }
      }
      if (!closed) {
        throw new Error(`Malformed "Forwarded" header: unclosed quoted string in parameter "${key}" value.`);
      }
      while (i < len && (raw[i] === ' ' || raw[i] === '\t')) {
        i++;
      }
      if (i < len && raw[i] !== ';' && raw[i] !== ',') {
        throw new Error(`Malformed "Forwarded" header: unexpected character "${raw[i]}" after parameter "${key}" value.`);
      }
    } else {
      const valueStart = i;
      while (i < len && raw[i] !== ';' && raw[i] !== ',') {
        i++;
      }
      value = sliceTrimmedOws(raw, valueStart, i);
      if (INVALID_UNQUOTED_VALUE_REGEX.test(value)) {
        throw new Error(`Malformed "Forwarded" header: invalid value for parameter "${key}".`);
      }
    }
    if (CONTROL_CHAR_REGEX.test(value)) {
      throw new Error(`Malformed "Forwarded" header: invalid control character in parameter "${key}" value.`);
    }
    if (key in params) {
      if (key === 'host' || key === 'proto') {
        throw new Error(`Malformed "Forwarded" header: duplicate parameter "${key}".`);
      }
    } else {
      params[key] = value;
    }
    if (raw[i] === ',') {
      break;
    }
    i++;
  }
  return params;
}
function sliceTrimmedOws(input, start, end) {
  while (start < end && (input[start] === ' ' || input[start] === '\t')) {
    start++;
  }
  while (end > start && (input[end - 1] === ' ' || input[end - 1] === '\t')) {
    end--;
  }
  return input.slice(start, end);
}

function ensureError(error) {
  return error instanceof Error ? error : new Error('The application failed to render with a value that is not an Error instance. See its cause for the original value.', {
    cause: error
  });
}

const VALID_PREFIX_REGEX = /^\/([a-z0-9_-]+\/)*[a-z0-9_-]*$/i;
const MAX_UNTRUSTED_PROXY_HEADERS_IN_WARNING = 10;
function createBadRequestResponse(url, error, responseBody) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  console.error(`ERROR: Bad Request ("${url}").\n` + errorMessage + '\n\nFor more information, see https://angular.dev/best-practices/security#preventing-server-side-request-forgery-ssrf');
  return new Response(responseBody ?? errorMessage, {
    status: 400,
    statusText: 'Bad Request',
    headers: {
      'Content-Type': 'text/plain'
    }
  });
}
function validateRequest(request, allowedHosts, disableHostCheck) {
  validateHeaders(request, allowedHosts, disableHostCheck);
  validateUrl(new URL(request.url), allowedHosts, disableHostCheck);
}
function validateUrl(url, allowedHosts, disableHostCheck = false) {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`URL with protocol "${url.protocol}" is not allowed.`);
  }
  if (url.username || url.password) {
    throw new Error('URL must not contain credentials.');
  }
  validateHost(url.hostname, url.hostname, allowedHosts, disableHostCheck, `URL with hostname "${url.hostname}"`);
}
function sanitizeRequestHeaders(request, trustProxyHeaders, warn = true) {
  let headersDeleted = false;
  const untrustedHeaders = warn ? [] : undefined;
  const headers = new Headers();
  for (const [key, value] of request.headers) {
    const lowerKey = key.toLowerCase();
    const isProxyHeader = lowerKey === 'forwarded' || lowerKey.startsWith('x-forwarded-');
    if (isProxyHeader && !isProxyHeaderAllowed(lowerKey, trustProxyHeaders)) {
      headersDeleted = true;
      untrustedHeaders?.push(key);
    } else {
      headers.set(key, value);
    }
  }
  if (headersDeleted && untrustedHeaders) {
    const listedHeaders = untrustedHeaders.slice(0, MAX_UNTRUSTED_PROXY_HEADERS_IN_WARNING);
    const remainingCount = untrustedHeaders.length - listedHeaders.length;
    console.warn(`Received proxy headers that "trustProxyHeaders" was not set up to allow: "${listedHeaders.join('", "')}"` + (remainingCount > 0 ? ` and ${remainingCount} more` : '') + '.\nUntrusted proxy headers are removed from every request, and this warning is not shown again.\n' + `For more information, see https://angular.dev/best-practices/security#configuring-trusted-proxy-headers`);
  }
  return headersDeleted ? new Request(request, {
    headers
  }) : request;
}
function validateHost(rawHost, parsedHostname, allowedHosts, disableHostCheck, errorPrefix) {
  if (!VALID_HOST_REGEX.test(rawHost)) {
    throw new Error(`${errorPrefix} contains characters that are not allowed.`);
  }
  if (!disableHostCheck && !_isHostAllowed(parsedHostname, allowedHosts)) {
    throw new Error(`${errorPrefix} is not allowed.`);
  }
}
function verifyHostAllowed(headerName, headerValue, allowedHosts, disableHostCheck) {
  const url = `http://${headerValue}`;
  if (!URL.canParse(url)) {
    throw new Error(`Header "${headerName}" contains an invalid value and cannot be parsed.`);
  }
  validateHost(headerValue, new URL(url).hostname, allowedHosts, disableHostCheck, `Header "${headerName}" with value "${headerValue}"`);
}
function validateHeaders(request, allowedHosts, disableHostCheck) {
  const headers = request.headers;
  const hostHeader = headers.get('host')?.trim();
  if (hostHeader !== undefined) {
    verifyHostAllowed('host', hostHeader, allowedHosts, disableHostCheck);
  }
  const xForwardedHost = getFirstHeaderValue(headers.get('x-forwarded-host'));
  if (xForwardedHost !== undefined) {
    verifyHostAllowed('x-forwarded-host', xForwardedHost, allowedHosts, disableHostCheck);
  }
  const forwarded = headers.get('forwarded');
  if (forwarded) {
    const forwardedParams = parseForwardedHeader(forwarded);
    if (forwardedParams.host !== undefined) {
      verifyHostAllowed('Forwarded "host"', forwardedParams.host, allowedHosts, disableHostCheck);
    }
    if (forwardedParams.proto !== undefined && !VALID_PROTO_REGEX.test(forwardedParams.proto)) {
      throw new Error('Header "forwarded" proto parameter must be either "http" or "https".');
    }
  }
  const xForwardedPort = getFirstHeaderValue(headers.get('x-forwarded-port'));
  if (xForwardedPort && !VALID_PORT_REGEX.test(xForwardedPort)) {
    throw new Error('Header "x-forwarded-port" must be a numeric value.');
  }
  const xForwardedProto = getFirstHeaderValue(headers.get('x-forwarded-proto'));
  if (xForwardedProto !== undefined && !VALID_PROTO_REGEX.test(xForwardedProto)) {
    throw new Error('Header "x-forwarded-proto" must be either "http" or "https".');
  }
  const xForwardedPrefix = getFirstHeaderValue(headers.get('x-forwarded-prefix'));
  if (xForwardedPrefix && !VALID_PREFIX_REGEX.test(xForwardedPrefix)) {
    throw new Error('Header "x-forwarded-prefix" is invalid. It must start with a "/" and contain ' + 'only alphanumeric characters, hyphens, and underscores, separated by single slashes.');
  }
}

export { VALID_HOST_REGEX, VALID_PORT_REGEX, VALID_PROTO_REGEX, createBadRequestResponse, ensureError, getFirstHeaderValue, isProxyHeaderAllowed, normalizeTrustProxyHeaders, parseForwardedHeader, sanitizeRequestHeaders, validateRequest, validateUrl };
//# sourceMappingURL=_validation-chunk.mjs.map

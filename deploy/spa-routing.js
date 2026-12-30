// CloudFront viewer-request function for the Angular static site.
// File URLs (they contain a dot) are served as stored. `/embed` is rewritten
// to `/embed.html` so crawlers see noindex. Every other path is rewritten to
// `/index.html` so the client router can run.
function handler(event) {
  var request = event.request;
  var uri = request.uri;
  if (uri === '/embed' || uri === '/embed/') {
    request.uri = '/embed.html';
    return request;
  }
  if (uri.includes('.')) {
    return request;
  }
  request.uri = '/index.html';
  return request;
}

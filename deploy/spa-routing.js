// CloudFront viewer-request function for the Angular static site.
// File URLs (they contain a dot) are served as stored. Every other path,
// including /embed, is rewritten to /index.html so the client router can run.
function handler(event) {
  var request = event.request;
  var uri = request.uri;
  if (uri.includes(".")) {
    return request;
  }
  request.uri = "/index.html";
  return request;
}

(function () {
  var VERSION = '33';
  if (location.search.indexOf('v=' + VERSION) < 0) {
    location.replace(location.pathname + '?v=' + VERSION + location.hash);
  }
})();

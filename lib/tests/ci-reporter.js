(function() {
  var results = {
    complete: false,
    total: 0,
    failed: 0,
    failures: []
  };

  window.__jasmineCiResults = results;
  jasmine.getEnv().addReporter({
    specDone: function(specResult) {
      if (specResult.status === 'disabled') {
        return;
      }

      results.total++;
      if (specResult.status === 'failed') {
        results.failed++;
        results.failures.push({
          fullName: specResult.fullName,
          messages: specResult.failedExpectations.map(function(expectation) {
            return expectation.message + (expectation.stack ? '\n' + expectation.stack : '');
          })
        });
      }
    },
    jasmineDone: function() {
      results.complete = true;
    }
  });
}());

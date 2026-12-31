//controller for docs section
angular.module('jsonSqlControllers').controller('DocsCtrl', ['$scope', '$location', 'appContext', '$http', function($scope, $location, appContext, $http) {
	$scope.sampleJSON = {};
	$http.get('twitter_status.json').then(function(response) {
		$scope.sampleJSON = response.data;
	}, function(error) {
		$scope.sampleLoadError = true;
		console.error('Unable to load twitter_status.json', error);
	});
}]);

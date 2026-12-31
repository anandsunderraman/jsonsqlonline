//controller for docs section
angular.module('jsonSqlControllers').controller('DocsCtrl', ['$scope', '$location', 'appContext', function($scope, $location, appContext) {
	$scope.sampleJSON = window.exampleJSON;
}]);

//controller for the navbar
angular.module('jsonSqlControllers').controller('NavCtrl', ['$scope', '$location', 'appContext', function($scope, $location, appContext) {

    $scope.loadDocs = function() {
		$location.path('/docs');
    };

    $scope.loadIndex = function() {
		$location.url('/createDB');
    };

}]);

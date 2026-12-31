//We have used an inline injection annotation to explicitly specify the dependency of the Controller on the $scope
//service provided by Angular
angular.module('jsonSqlControllers').controller('CreateDBCtrl', ['$scope', '$location', 'appContext', '$http', function($scope, $location, appContext, $http) {
  //parses the json object and saves it

  if(appContext.getJsonDB()) {
	$scope.jsonData = JSON.stringify(appContext.getJsonDB().db, null, 8);
  }
  $scope.createDB = function() {
	try {
		var userJSONData = JSON.parse($scope.jsonData);

		//when entered data is an array it should be wrapped into an object to be able to query it easily
		if (_.isArray(userJSONData)) {
			userJSONData = {'dataArray': userJSONData};
		}

		appContext.setJsonDB(userJSONData);
		$location.path('/queryDB');
	} catch (e) {
		console.log(e);
	}
  };

  $scope.loadSample = function() {
	$scope.sampleLoadError = false;
	$http.get('twitter_status.json').then(function(response) {
		$scope.jsonData = JSON.stringify(response.data, null, "\t");
	}, function(error) {
		$scope.sampleLoadError = true;
		console.error('Unable to load twitter_status.json', error);
	});
  };

  //to check if input data is empty
  $scope.emptyInput = function() {
	return angular.isUndefined($scope.jsonData);
  };

}]);

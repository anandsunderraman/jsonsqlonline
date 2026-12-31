//We have used an inline injection annotation to explicitly specify the dependency of the Controller on the $scope
//service provided by Angular
angular.module('jsonSqlControllers').controller('CreateDBCtrl', ['$scope', '$location', 'appContext', function($scope, $location, appContext) {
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
	$scope.jsonData = JSON.stringify(window.exampleJSON, null, "\t");
  };

  //to check if input data is empty
  $scope.emptyInput = function() {
	return angular.isUndefined($scope.jsonData);
  };

}]);

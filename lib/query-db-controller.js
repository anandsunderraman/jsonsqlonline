//controller to handle query functionality
angular.module('jsonSqlControllers').controller('QueryDBCtrl', ['$scope', '$location', 'appContext', '$filter', function($scope, $location, appContext, $filter) {
	var orderBy = $filter('orderBy');
	$scope.isValidTable = true;
	$scope.isValidColumn = true;
	$scope.isValidWhereClause = true;
	$scope.columns = [];
	$scope.columnInput = '';

	var jsonDB = appContext.getJsonDB();

	//if jsonDB is not defined or null redirect user to createDB screen
	if (angular.isUndefined(jsonDB) || jsonDB === null) {
		$location.path('/createDB');
	}

	$scope.jsonDB = jsonDB;

	//contruct the data tree based
	$('.jsonTree').treeview({
		data: jsonUtils.getJsonTree(jsonDB.db),
		collapseIcon: "glyphicon glyphicon-chevron-down",
		expandIcon:   "glyphicon glyphicon-chevron-right"
	});



	var jsonSchema = appContext.getJsonSchema();
	function getTableSuggestions(jsonSchema) {
		var jsonSchema = appContext.getJsonSchema();
		if (_.isUndefined(jsonSchema) || _.isNull(jsonSchema)) {
			console.log('json schema is not defined');
			return;
		}
		$scope.tableSuggestions = jsonUtils.generateSuggestions(jsonSchema,undefined, true);

	}
	getTableSuggestions(jsonSchema);


	function getColumnSuggestions() {
		var columnSuggestions = [];
		var isTableDefined = !_.isUndefined($scope.table) && $scope.table !== "";
		var schema = appContext.getJsonSchema();
		var isSchemaDefined = !_.isUndefined(schema) && !_.isNull(schema);

		if (isTableDefined && isSchemaDefined) {
			var tableSchema = jsonUtils.getSchemaNodeByPath(schema, $scope.table);
			columnSuggestions = jsonUtils.generateSuggestions(tableSchema);
		}
		$scope.columnSuggestions = columnSuggestions;
	}
	$scope.getColumnSuggestions = getColumnSuggestions;

	function queryTable() {
		if($scope.table === undefined || $scope.table === ""){
			$scope.isValidTable = false;
			return;
		}
		var table = jsonUtils.getJsonNode(jsonDB.db,$scope.table);
		if(_.isUndefined(table) || !jsonDB.isTableQueryable(table)) {
			$scope.isValidTable = false;
			return;
		}

		var whereClauseFn, whereClause = $scope.whereClause;

		if (!_.isUndefined(whereClause) && whereClause.trim() !== "") {
			whereClauseFn = jsonDB.getWhereClauseFn(whereClause);
			if (_.isNull(whereClauseFn)) {
				$scope.isValidWhereClause = false;
				return;
			}
		}

		//then query the table
		$scope.queryResult = jsonDB.query($scope.columns, $scope.table, whereClauseFn);
		if (_.isArray($scope.queryResult)) {
			if ($scope.queryResult.length > 0) {
				$scope.columns = Object.keys($scope.queryResult[0]);
			}
		} else if ($scope.queryResult) {
			$scope.columns = Object.keys($scope.queryResult);
		}

	}


	$scope.useWhereExample = function(expression) {
		$scope.whereClause = expression;
		$scope.selectedWhereExample = expression;
		$scope.isValidWhereClause = true;
	};

	$scope.onTableChange = function() {
		// Discard only an unedited example from the previous table.
		if ($scope.selectedWhereExample && $scope.whereClause === $scope.selectedWhereExample) {
			$scope.whereClause = '';
		}
		$scope.selectedWhereExample = undefined;
		$scope.whereExamples = jsonDB.getWhereExamples($scope.table);
		resetScreen();
		$scope.columnInput = '';
		$scope.columns = jsonUtils.getColumnNamesFromSchema($scope.table, appContext.getJsonSchema()) || [];
		getColumnSuggestions();
	};

	$scope.onTableSelect = function(item) {
		if (!_.isUndefined(item)) {
			$scope.table = item;
		}
		$scope.onTableChange();
		queryTable();
	};


	$scope.addColumn = function(event) {
		if (event.keyCode === 188 || event.keyCode === 13) { // comma or Enter
			event.preventDefault();
			if ($scope.columnInput && $scope.columnInput.trim()) {
				$scope.columns.push($scope.columnInput.trim());
				$scope.columnInput = '';
			}
		}
	};

	$scope.onColumnSelect = function(item) {
        if (!item) return;

        // Add to columns array if not already there
        if ($scope.columns.indexOf(item) === -1) {
            $scope.columns.push(item);
			queryTable();
        }

        // Clear the input field for next selection
        $scope.columnInput = '';
    };

	$scope.removeColumn = function(index) {
		$scope.columns.splice(index, 1);
		queryTable();
	};

	$scope.clearAllColumns = function() {
		$scope.columns = [];
		$scope.columnInput = '';
		$scope.queryResult = undefined;
	};

	//event handler for query
	$scope.queryDB = function() {
		resetScreen();
		queryTable();
	};

	$scope.order = function(predicate, reverse) {
      $scope.queryResult = orderBy($scope.queryResult, predicate, reverse);
    };

	$scope.checkValidTable = function() {
		return $scope.isValidTable;
	};

	$scope.checkValidColumns = function() {
		return $scope.isValidColumn;
	};

	$scope.checkValidWhereClause = function() {
		return $scope.isValidWhereClause;
	};

	$scope.populateFrom = function() {
		var selectedNodes = $('.jsonTree').treeview('getSelected');
		if (!_.isUndefined(selectedNodes) && selectedNodes.length > 0) {
			$scope.onTableSelect(selectedNodes[0].jsonPath);
		}
	};

	$scope.populateSelect = function() {
		var selectedNodes = $('.jsonTree').treeview('getSelected');
		if (!_.isUndefined(selectedNodes)) {
			var columnName = selectedNodes[0].jsonPath;
			if ($scope.columns.indexOf(columnName) === -1) {
				$scope.columns.push(columnName);
			}
		}
	};

	function resetScreen() {
		$scope.isValidTable = true;
		$scope.isValidColumn = true;
		$scope.isValidWhereClause = true;
		$scope.queryResult = undefined;
		$scope.columnNames = [];
	};

	var downloadFile = function(fileName, data, type) {
			var hiddenElement = document.createElement('a');
		hiddenElement.href = 'data:' + type + ';charset=utf-8,' + encodeURIComponent(data);
		hiddenElement.target = '_blank';
		hiddenElement.download = fileName;
		hiddenElement.click();
	};

	$scope.csvFile = function(){
		var csv='';
		var header = [];
		$scope.columns.forEach(function(a){
			 header.push(a);
		});
		csv = header.join(',')+'\n';

		var rows = [];

		$scope.queryResult.forEach(function(i){
			$scope.columns.forEach(function(j){
				if(_.isObject(i[j])){
					rows.push(JSON.stringify(i[j]));
				}else
				{
				rows.push(i[j]);
			}

			});
			csv = csv+rows.join(',')+'\n';
			rows = [];

		});
		$scope.csv	= csv;
		downloadFile('csvFile.csv', csv, 'text/csv');
		return $scope.csv;
  };

	$scope.jsonFile = function(){
    downloadFile('jsonFile.json',
      JSON.stringify($scope.queryResult.map(m => _.omit(m, ['$$hashKey'])), null, '\t'),
      'application/json'
    );
		return $scope.queryResult;
	};

	//on page load do a select * to demonstrate the ability of the app
	var db = $scope.jsonDB.db;
	for (const [key, value] of Object.entries(db)) {
		if (value != null && Array.isArray(value)) {
			$scope.table = key;
			break;
		}
	}
	if ($scope.table == null) {
		for (const [key, value] of Object.entries(db)) {
			if (value != null && typeof value === 'object') {
				$scope.table = key;
				break;
			}
		}
	}

	$scope.onTableChange();
	if ($scope.table !== undefined) {
		$scope.queryResult = jsonDB.query($scope.columns, $scope.table, undefined);
	}

}]);

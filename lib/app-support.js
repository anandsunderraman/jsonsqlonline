var jsonSqlControllers = angular.module('jsonSqlControllers', ['jsonFormatter','ui.bootstrap']);

//service to share data between the controllers
jsonSqlControllers.factory('appContext', function() {
	return {
		jsonDB: null,
		jsonSchema: null,
		setJsonDB: function(jsonObj) {
			this.jsonDB = new jsonsql(jsonObj);
			this.jsonSchema = jsonUtils.generateJsonSchema(jsonObj);
		},
		getJsonDB: function() {
			return this.jsonDB;
		},
		getJsonSchema: function() {
			return this.jsonSchema;
		}
	};
});

//creating a json directive to check validity of JSON string
jsonSqlControllers.directive('jsonvalidate', function() {
	return {
		require: 'ngModel',
		link: function(scope, elm, attrs, ctrl) {
			ctrl.$validators.json = function(modelValue, viewValue) {
				if (ctrl.$isEmpty(modelValue)) {
		          // consider empty models to be valid
		          return true;
		        }

		        try {
			var jsonObject = JSON.parse(viewValue);
			return true;
		        } catch (e) {
			return false;
		        }
			}
		}
	}
});

//creating a showTab directive for bootstrap tabs
jsonSqlControllers.directive('showTab', function() {
	return {
		link: function (scope, element, attrs) {
            element.click(function(e) {
                e.preventDefault();
                $(element).tab('show');
            });
        }
	}
});

//creating gototoab directive for internal tab links
jsonSqlControllers.directive('gotoTab', function() {
	return {
		link: function (scope, element, attrs) {
            element.click(function(e) {
                e.preventDefault();
                var tabDestination = attrs.gotoTab;

                if(!angular.isUndefined(tabDestination)) {
	var tabElement = 'a[href="#' + tabDestination + '"]';
	$(tabElement).tab('show');
                } else {
	console.log('goto-tab attributes not set');
                }

            });
        }
	}
});

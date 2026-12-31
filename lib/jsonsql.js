function jsonsql(jsonObject) {
	this.db = jsonObject;
	this.jsonPathSeparator = '->';
	//the table being queried currently
	this.currentTable = null;
};

/**
 * Perform a sql like query on a JSON object
 * @param  {String | Array} columns columns to be queried on
 * user can pass '*' which means select all properties
 * user can pass a single string denoting the property in an object
 * user can pass a list of strings, denoting multiple properties in an object
 * column names can be json paths to accomodate scenarios where user wants to query nested objects
 * @param  {String} tablePath   json path that must be queried
 * @return {Array}
 */
jsonsql.prototype.query = function(columns, tablePath, whereClauseFn) {
	this.currentTable = null;
	var table = jsonUtils.getJsonNode(this.db, tablePath), queryResult;
	
	//check if the table exists in the json object
	if (!this.isTableQueryable(table)) {
		console.log('tablepath cannot be queried');
		return;
	}
	//setting the current table
	this.currentTable = table;
	if (_.isString(columns)) {
		if (columns === '*') {
			columns = this.getColumnNames(columns, table);
		} else {
			columns = _.map(columns.split(','), function(columnName) {
				return columnName.trim();
			});
		}
	} else if (!_.isArray(columns)) {
		columns = [];
	}

	columns = _.map(columns, function(columnName) {
		return _.isString(columnName) ? columnName.split(this.jsonPathSeparator).join('.') : columnName;
	}, this);
	
	//always return the result as an array
	queryResult = [];
	var resultRow;
	if (_.isArray(table)) {
		_.each(table, function(tableRow) {
			resultRow = this.pickProperties(tableRow, columns, whereClauseFn);
			if (!_.isEmpty(resultRow)) {
				queryResult.push(resultRow);
			}
			//queryResult.push(this.pickProperties(tableRow, columns, whereClauseFn));
		}, this);
	} else {
		resultRow = this.pickProperties(table, columns, whereClauseFn);
		if (!_.isEmpty(resultRow)) {
			queryResult.push(resultRow);
		}
	}

	return queryResult;
};

/**
 * checks if a table can be queried
 * a table can be queried only if
 * a. it is not undefined
 * b. it is not a function
 * c. it is an array or an object
 * @param  table 
 * @return {Boolean}
 */
jsonsql.prototype.isTableQueryable = function(table) {
	return (!_.isUndefined(table) && !_.isFunction(table) && (_.isArray(table) || _.isObject(table)));
};

// Sample the first usable row without evaluating any expressions.
jsonsql.prototype.getWhereExamples = function(tablePath) {
	var table = tablePath && jsonUtils.getJsonNode(this.db, tablePath);
	if (!this.isTableQueryable(table)) return [];

	var rows = Array.isArray(table) ? table : [table];
	var examples = [];

	// Keys and values are data, including quotes and JavaScript line separators.
	function literal(value) {
		return JSON.stringify(value).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
	}

	function collect(row, parent) {
		if (!row || typeof row !== 'object' || Array.isArray(row)) return;

		Object.keys(row).some(function(key) {
			if (key === '$$hashKey' || key.length > 40) return false;
			var field = parent + (/^[A-Za-z_$][\w$]*$/.test(key) ? '.' + key : '[' + literal(key) + ']');
			var value = row[key];
			var condition;
			if (typeof value === 'number' && isFinite(value)) {
				condition = field + ' >= ' + value;
			} else if (typeof value === 'boolean' || value === null ||
					(typeof value === 'string' && value.length <= 32)) {
				condition = field + ' === ' + literal(value);
			} else if (parent === 'this' && typeof value === 'object') {
				collect(value, field);
			}

			if (condition) {
				var guard = parent === 'this' ? '' : parent + ' != null && ';
				examples.push(guard + condition);
			}
			return examples.length >= 3;
		});
	}

	for (var i = 0; i < Math.min(rows.length, 10) && !examples.length; i++) {
		collect(rows[i], 'this');
	}
	return examples;
};

/**
 * gets the list of columns to query on
 * @param  {String | Array} columnNames
 * @param  {Object | Array} table
 * @return {Array} columnNames
 */
jsonsql.prototype.getColumnNames = function(columnsList, table) {
	var columns = [], tableObj; 
	if (_.isArray(table)) {
		tableObj = table[0];
	} else {
		tableObj = table;
	}

	if(_.isString(columnsList)) {
		if(columnsList === '*') {
			return _.keys(tableObj);
		} else if (columnsList.indexOf(",") !== -1) {
			//accomodate the case where user gives column names as strings delimited by commas
			//trim the column Names
			columns = _.chain(columnsList.split(",")).map(function(columnName) {
				return columnName.trim();
			}).value(); 
		} else {
			columns.push(columnsList.trim());
		}
	} else if(_.isArray(columnsList)) {
		columns = columnsList;
	}

	columns = _.map(columns, function(columnName) {
		return _.isString(columnName) ? columnName.split(this.jsonPathSeparator).join('.') : columnName;
	}, this);

	//check if columns are valid
	var isValidColumn = this.isValidColumn(columns, tableObj);

	if (isValidColumn) {
		return columns;
	} else {
		return [];
	}
};

/**
 * validate column names
 * a column name is valid if
 * a. if the column is a propertyName and the propertyName exists in the object
 * b. if the column is a jsonPath and the jsonPath is not undefined and does not point in turn to an array or an object
 * @param  {Array} columns 
 * @param  {Object} tableObj
 * @return {Boolean}
 */
jsonsql.prototype.isValidColumn = function(columns, tableObj) {
	var isValidColumn = true, columnName, valueObj;
	
	for (var i = 0; i < columns.length; i++) {
		columnName = columns[i];
		//check for undefined, null,empty
		if(_.isUndefined(columnName) || _.isNull(columnName) || _.isEmpty(columnName)) {
			isValidColumn = false;
			break;
		}
		//if a column name is a json path, make sure
		//a. the path is correct
		//b. the path does not lead to array or an object or a function
		if (jsonUtils.isJsonPath(columnName)) {
			valueObj = jsonUtils.getJsonNode(tableObj, columnName);
			if(_.isUndefined(valueObj) || _.isFunction(valueObj)) {
				isValidColumn = false;
				break;
			}
		} else if (!_.has(tableObj, columnName)){
			//if a column name is a string, see if the property exists on the object
			isValidColumn = false;
			break;
		}	
	}

	if(!isValidColumn) {
		//log error for columnName
		console.log('Column name: ' + columnName + ' is not valid');
	}
	return isValidColumn;
};

/**
 * Checks if a string is a valid javascript statement
 * @param  {String} jsString
 * @return {Boolean}
 */
jsonsql.prototype.isValidJS = function(jsString) {
	if (!jsString || jsString.trim() === "") return true;

	var isValidJS = true;
	try {
		esprima.parse(jsString);
	} catch(e) {
		isValidJS = false;
	}
	return isValidJS;
};

/**
 * Constructs a where clause function from jsString
 * @param  {String} jsString
 * @return {Function}
 */
jsonsql.prototype.getWhereClauseFn = function(jsString) {
	var whereClauseFn = null;
	if (this.isValidJS(jsString)) {
		if (!jsString || jsString.trim() === "") {
			whereClauseFn = function () { return true; }
		} else {
			whereClauseFn = new Function('return ' + jsString + ';');
		}
	}
	return whereClauseFn;
};

/**
 * picks a list of properties from an object
 * @param  {Object} obj
 * @param  {Array} properties
 * @param  {Array} aliases aliases for columns optional
 * @return {Object}
 */
jsonsql.prototype.pickProperties = function(obj, properties, whereClauseFn, aliases) {
	var result = {}, tmpValue;

	//if obj  does not satisfy where clause return empty obj
	if(!_.isUndefined(whereClauseFn) && !whereClauseFn.apply(obj)) {
		return result;
	}
	_.each(properties, function(key, index) {
		if(jsonUtils.isJsonPath(key)) {
			tmpValue = jsonUtils.getJsonNode(obj, key);
			// Return nested result keys with the query engine's configured separator.
			key = key.split('.').join(this.jsonPathSeparator);
			if (!_.isUndefined(tmpValue)) {
				result[key] = tmpValue;
			} else {
				result[key] = '';
			}
		} else if(obj.hasOwnProperty(key)) {
			result[key] = obj[key];
		}
	}, this);
	return result;
};

/**
 * JSON Utilities and helpers
 */
var jsonUtils = function() {

	/**
     * Check if a particular json path is valid and returns value if valid else return nothing
     * @param {Object} obj
     * @param {String} path
     * @return {Array|Object|null}
     */
    this.getJsonNode = function(obj, path, condition) {
    	//evaluate condition on object
    	if (!_.isUndefined(condition) && !condition(obj)) {
    		return;
    	}
        var args = path.split('.');
        for (var i = 0; i < args.length; i++) {
            if (_.isNull(obj) || _.isUndefined(obj) || !obj.hasOwnProperty(args[i])) {
                return;
            }
            obj = obj[args[i]];
        }
        return obj;
    };

    /**
     * tells if a string is a json path
     * @param  {String}  jsonPath
     * @return {Boolean}
     */
    this.isJsonPath = function(jsonPath) {
    	return jsonPath.indexOf(".") !== -1;
    };

    /**
    * Create a json tree as per https://github.com/jonmiles/bootstrap-treeview
    * @param  {Object}
    * @return {Array} 
    */
    this.getJsonTree = function(jsonObj, parentPath) {
		var jsonTree = [];

		_.each(jsonObj, function(value, key) {

			var jsonPathBase = parentPath ? parentPath + '.' + key : key;

			var treeNode = {
				'text': key,
				'jsonPath': jsonPathBase,
				'nodes' : [],
				'state': {
					'expanded': false
				}
			};
			//handling the scenario where value is an array
			if(_.isArray(value)) {

				treeNode.text = treeNode.text + " {Array}";
				//iterating through an array
				_.each(value, function(arrayValues, arrayIndex) {
					var jsonPath = jsonPathBase + '.' + arrayIndex;
					//scenario where value in array is just primitive data
					if(!_.isObject(arrayValues)) {
						treeNode.nodes.push({
							'text': arrayIndex, 
							'jsonPath': jsonPath,
							'nodes': new Array({
								'text': arrayValues,
								'selectable': false
							}),
							'state': {
								'expanded': false
							}
						});	
					} else {
						//scenario where value in array is object or array, invoke recursion
						treeNode.nodes.push({
							'text': arrayIndex,
							'jsonPath': jsonPath, 
							'nodes': this.getJsonTree(arrayValues, jsonPath),
							'state': {
								'expanded': false
							}
						});	
					}
					
				});

			} else if (_.keys(value).length > 0) {
				//handling the scenario where value is an object
				treeNode.text = treeNode.text + " {Object}";
				treeNode.nodes = this.getJsonTree(value, jsonPathBase);
				treeNode.state = {
						'expanded': false
				};
			} else {
				treeNode.nodes.push({
					'text': value,
					'selectable': false,
					'state': {
						'expanded': false
					}
				});
			}
			jsonTree.push(treeNode);	
		});
        return jsonTree;
    };

	/**
	 * Merge multiple JSON Schemas into a single schema
	 * Exposed as jsonUtils.mergeSchemas
	 */
	function mergeSchemas(schemas) {
		if (!schemas || schemas.length === 0) return { type: 'null' };
		// If all schemas are the same, return one
		var first = JSON.stringify(schemas[0]);
		if (schemas.every(function(s) { return JSON.stringify(s) === first; })) {
			return schemas[0];
		}
		// If all are objects, merge their properties
		if (schemas.every(function(s) { return s && s.type === 'object'; })) {
			var merged = { type: 'object', properties: {} };
			for (var i = 0; i < schemas.length; i++) {
				var schema = schemas[i];
				if (schema.properties) {
					for (var key in schema.properties) {
						if (schema.properties.hasOwnProperty(key)) {
							if (!merged.properties[key]) {
								merged.properties[key] = schema.properties[key];
							} else {
								merged.properties[key] = mergeSchemas([merged.properties[key], schema.properties[key]]);
							}
						}
					}
				}
			}
			return merged;
		}
		// If all are arrays, merge their items
		if (schemas.every(function(s) { return s && s.type === 'array'; })) {
			return {
				type: 'array',
				items: mergeSchemas(schemas.map(function(s) { return s.items || { type: 'null' }; }))
			};
		}
		// If all are the same primitive type, return that type
		var types = Array.from(new Set(schemas.map(function(s) { return s && s.type; })));
		if (types.length === 1) {
			return { type: types[0] };
		}
		// Otherwise, return the most general type (string > number > integer > boolean > null)
		if (types.indexOf('string') !== -1) return { type: 'string' };
		if (types.indexOf('number') !== -1) return { type: 'number' };
		if (types.indexOf('integer') !== -1) return { type: 'integer' };
		if (types.indexOf('boolean') !== -1) return { type: 'boolean' };
		return { type: 'null' };
	}

	/**
	 * Generate a JSON Schema for a given object
	 * Exposed as jsonUtils.generateJsonSchema
	 */
	function generateJsonSchemaFn(obj) {
		if (obj === null) {
			return { type: 'null' };
		}
		if (Array.isArray(obj)) {
			if (obj.length === 0) {
				return { type: 'array' };
			}
			var itemSchemas = obj.map(generateJsonSchemaFn);
			return {
				type: 'array',
				items: mergeSchemas(itemSchemas)
			};
		}
		if (typeof obj === 'object') {
			var properties = {};
			for (var k in obj) {
				if (obj.hasOwnProperty(k)) {
					properties[k] = generateJsonSchemaFn(obj[k]);
				}
			}
			return {
				type: 'object',
				properties: properties
			};
		}
		if (typeof obj === 'string') {
			return { type: 'string' };
		}
		if (typeof obj === 'number') {
			return { type: (Number.isInteger ? (Number.isInteger(obj) ? 'integer' : 'number') : (obj % 1 === 0 ? 'integer' : 'number')) };
		}
		if (typeof obj === 'boolean') {
			return { type: 'boolean' };
		}
		return { type: typeof obj };
	}

	// expose on jsonUtils
	this.getSchemaNodeByPath = function(schemaRoot, path) {
		if (!schemaRoot || !path) return;
		var parts = path.split('.');
		var node = schemaRoot;
		for (var i = 0; i < parts.length; i++) {
			var part = parts[i];
			if (node.properties && node.properties.hasOwnProperty(part)) {
				node = node.properties[part];
				continue;
			}
			if (node.type === 'array' && node.items) {
				if (/^\d+$/.test(part)) {
					node = node.items;
					continue;
				}
				if (node.items.properties && node.items.properties.hasOwnProperty(part)) {
					node = node.items.properties[part];
					continue;
				}
				node = node.items;
				i--;
				continue;
			}
			if (node.hasOwnProperty && node.hasOwnProperty(part)) {
				node = node[part];
				continue;
			}
			return;
		}
		return node;
	};

	// given a table schema, generate column suggestions
	/**
    * Create an array of suggestions based on the schema
    * @param  {Object} nodeSchema
	* @param  {String} nodeRootKey
	* @param  {Boolean} excludeLeaf - exclude leaf nodes (nodes that are not objects or arrays) . Should be set to true to be used to generate suggestions for table names
    * @return {Array} 
    */
	this.generateSuggestions = function(nodeSchema, nodeRootKey, excludeLeaf) {
		var suggestions = [];
		if (_.isUndefined(nodeSchema)) {
			return suggestions;
		}

		//if excludeLeaf is true, we are generating suggestions for table names
		//and we need to exclude leaf nodes
		if (excludeLeaf && (nodeSchema.type !== 'object' && nodeSchema.type !== 'array')) {
			return suggestions;
		}
		
		if (nodeSchema.type === 'array' && !_.isUndefined(nodeSchema.items) && !_.isUndefined(nodeSchema.items.properties)) {
			suggestions = Object.keys(nodeSchema.items.properties)
				.map(function(key) {
					var prop = nodeSchema.items.properties[key];
					if (excludeLeaf && prop.type !== 'object' && prop.type !== 'array') {
						return;
					}
					return nodeRootKey ? nodeRootKey + '.' + key : key;
				})
				.filter(function(v) { return typeof v !== 'undefined'; });
			// also add nested object properties
			for (var key in nodeSchema.items.properties) {
				if (nodeSchema.items.properties.hasOwnProperty(key)) {
					var prop = nodeSchema.items.properties[key];
					suggestions = suggestions.concat(this.generateSuggestions(prop, nodeRootKey ? nodeRootKey + '.' + key : key, excludeLeaf));
				}
			}
		} else if (nodeSchema.type === 'object' && !_.isUndefined(nodeSchema.properties)) {
			suggestions = Object.keys(nodeSchema.properties)
				.map(function(key) {
					var prop = nodeSchema.properties[key];
					if (excludeLeaf && prop.type !== 'object' && prop.type !== 'array') {
						return;
					}
					return nodeRootKey ? nodeRootKey + '.' + key : key;
				})
				.filter(function(v) { return typeof v !== 'undefined'; });
			// also add nested object properties
			for (var key in nodeSchema.properties) {
				if (nodeSchema.properties.hasOwnProperty(key)) {
					var prop = nodeSchema.properties[key];
					suggestions = suggestions.concat(this.generateSuggestions(prop, nodeRootKey ? nodeRootKey + '.' + key : key, excludeLeaf));
				}
			}
		}
		
		return suggestions;
	};

	/**
	 * Given a table name, and its json schema, return first level column names for that table
	 * @param  {String} tableName
	 * @param  {Object} jsonSchema
	 * @return {Array}
	 */
	this.getColumnNamesFromSchema = function(tableName, jsonSchema) {
		var tableSchema = this.getSchemaNodeByPath(jsonSchema, tableName);
		if (tableSchema === undefined || tableSchema === null) {
			return [];
		}

		if (tableSchema.type === 'array' && tableSchema.items && tableSchema.items.properties) {
			return Object.keys(tableSchema.items.properties);
		} else if (tableSchema.type === 'object' && tableSchema.properties) {
			return Object.keys(tableSchema.properties);
		}
	}

	this.mergeSchemas = mergeSchemas;
	this.generateJsonSchema = generateJsonSchemaFn;

    return this;
}();
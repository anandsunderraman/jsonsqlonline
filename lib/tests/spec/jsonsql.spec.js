describe("jsonSqlLib", function() {
  var exampleJSON = { "country": [
                    { "name" : "India", 
                      "capital" : "New Delhi",
                      "cities": {
                        "metros": ["New Delhi", "Chennai", "Mumbai", "Kolkatta"]
                      },
                      "dignitaries" : {
                        "president" : "Pranab Mukherjee",
                        "primeMinister" : "Narendra Modi"
                      } 
                    },
                    { "name" : "USA", 
                      "capital" : "Washington DC",
                      "cities": {
                        "metros": ["New York", "San Francisco"]
                      },
                      "dignitaries" : {
                        "president" : "Barack Obama"
                      }
                    }
                  ]
            };

  var jsonDB;

  beforeEach(function() {
    jsonDB = new jsonsql(exampleJSON);
  });

  it('generates runnable WHERE examples from the selected table', function() {
    var db = new jsonsql({ shop: { items: [
      { name: 'Tea', price: 5, available: false, extra: 7 },
      { name: 'Milk', price: 3, available: true }
    ] } });
    var examples = db.getWhereExamples('shop.items');
    expect(examples).toEqual(['this.name === "Tea"', 'this.price >= 5', 'this.available === false']);
    examples.forEach(function(expression) {
      var condition = db.getWhereClauseFn(expression);
      expect(db.query('name', 'shop.items', condition)).toEqual([{ name: 'Tea' }]);
    });
  });

  it('quotes WHERE keys and values and guards missing nested objects', function() {
    var db = new jsonsql({ rows: [
      { id: 1, profile: { 'a.b "tag"': 'one"\\two\n\u2028' } },
      { id: 2, profile: null },
      { id: 3 }
    ] });
    var expression = db.getWhereExamples('rows')[1];
    var condition = db.getWhereClauseFn(expression);
    expect(db.query('id', 'rows', condition)).toEqual([{ id: 1 }]);
  });

  it('handles single objects, empty rows and unavailable tables', function() {
    var db = new jsonsql({ item: { $$hashKey: 'ignore', count: 0 }, rows: [{}, { ok: true }], empty: [] });
    expect(db.getWhereExamples('item')).toEqual(['this.count >= 0']);
    expect(db.getWhereExamples('rows')).toEqual(['this.ok === true']);
    expect(db.getWhereExamples('empty')).toEqual([]);
    expect(db.getWhereExamples('item.count')).toEqual([]);
    expect(db.getWhereExamples('missing')).toEqual([]);
    expect(db.getWhereExamples()).toEqual([]);
  });

  it('should load and query the twitter status example', function(done) {
    fetch('../../twitter_status.json')
      .then(function(response) {
        return response.json();
      })
      .then(function(status) {
        var twitterDB = new jsonsql(status);
        var statuses = twitterDB.query('text, user.screen_name', 'statuses');
        expect(status.statuses.length).toBe(25);
        expect(statuses.length).toBe(status.statuses.length);
        expect(statuses[0].text).toBe(status.statuses[0].text);
        expect(statuses[0]['user->screen_name']).toBe(status.statuses[0].user.screen_name);
        done();
      })
      .catch(function(error) {
        fail(error);
        done();
      });
  });

  it("should be able to query when table is an array", () => {
      let queryResult = jsonDB.query('name', 'country');
      expect(queryResult).toEqual([{'name':'India'},{'name':'USA'}]);
  });

  it("should be able to query comma-delimited columns", () => {
      let queryResult = jsonDB.query('name, capital', 'country');
      expect(queryResult).toEqual([
        {'name':'India', 'capital':'New Delhi'},
        {'name':'USA', 'capital':'Washington DC'}
      ]);
  });

  it("should query array columns that are missing from the first row", () => {
      var mixedRowsDB = new jsonsql({
        records: [
          { name: 'first' },
          { name: 'second', status: 'active' }
        ]
      });

      expect(mixedRowsDB.query(['name', 'status'], 'records')).toEqual([
        { name: 'first' },
        { name: 'second', status: 'active' }
      ]);
  });

  it("should be able to query when column name is a json path", () => {
      let queryResult = jsonDB.query('cities.metros', 'country');
      expect(queryResult).toEqual([{'cities->metros':["New Delhi", "Chennai", "Mumbai", "Kolkatta"]},{'cities->metros':["New York", "San Francisco"]}]);
  });

  it("query on columns", () => {
    let columns = jsonDB.getColumnNames('*', exampleJSON.country);
    expect(columns).toEqual(['name', 'capital', 'cities','dignitaries']);
  });

  it('query column names as strings delimited by commas', () => {
    let columns = jsonDB.getColumnNames('name, capital', exampleJSON.country);
    expect(columns).toEqual(['name', 'capital']);
  });

  it('query 1 column', () => {
    let columns = jsonDB.getColumnNames('name', exampleJSON.country);
    expect(columns).toEqual(['name']);
  });

  it('query invalid column', () => {
    let columns = jsonDB.getColumnNames('yo', exampleJSON.country);
    expect(columns).toEqual([]);
  })
  
});

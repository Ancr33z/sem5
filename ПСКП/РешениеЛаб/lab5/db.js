// db.js
var util = require('util');
var ee = require('events');

var db_data = [
    { id: 1, name: "Name1", bday: "03-10-2025" },
    { id: 2, name: "Name2", bday: "02-10-2025" },
    { id: 3, name: "Name3", bday: "01-10-2025" }
];

function DB() {
    
    this.select = () => {
        return db_data;
    };

    this.insert = (r) => {
        let new_id = db_data.length > 0 ? Math.max(...db_data.map(item => item.id)) + 1 : 1;
        let new_row = {id: new_id, name: r.name, bday: r.bday}; 
        db_data.push(new_row);
        return new_row; 
    };

    this.update = (r) => {
        let index = db_data.findIndex(item => item.id == r.id);
        if (index !== -1) {
            db_data[index] = {id: r.id, name: r.name, bday: r.bday};
            return db_data[index];
        }
        return null;
    };

    this.delete = (id) => {
        let index = db_data.findIndex(item => item.id == id);
        if (index !== -1) {
            let deleted_item = db_data.splice(index, 1);
            return deleted_item[0];
        }
        return null;
    };
    
    this.commit = () => {
        console.log('DB.commit() - фиксация состояния БД (имитация)');
        this.emit('COMMIT');
    };
}

util.inherits(DB, ee.EventEmitter);

exports.DB = DB;
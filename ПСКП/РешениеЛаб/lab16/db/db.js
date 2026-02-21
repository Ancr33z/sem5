const sql = require('mssql');
const pool = new sql.ConnectionPool({

    user: 'bna',
    password: '2552',
    server: 'localhost',
    database: 'BNA',
    port: 65000,
    options: {
        encrypt: false,
        trustServerCertificate: true,
    }
});

let connectionPool;
class Db {
    constructor() {
        connectionPool = pool.connect()
            .then(() => {
                console.log('БД открыта');
                return pool;
            })
            .catch(err => {
                console.log('Ошибка при открытии БД:', err);
                throw err;
            });
    }

    query(sql) {
        return connectionPool
            .then(pool => pool.query(sql))
            .then(response => response.recordset);
    }

    getAll(tableName) {
        return connectionPool
            .then(pool => pool.query(`SELECT * FROM ${tableName}`))
            .then(response => response.recordset);
    }

    getOne(tableName, fields) {
        return connectionPool.then(pool => {
            const request = pool.request();
            let command = `SELECT TOP(1) * FROM ${tableName} WHERE`;
            Object.keys(fields).forEach(field => {
                let fieldType = Number.isInteger(fields[field]) ? sql.Int : sql.NVarChar;

                request.input(field, fieldType, fields[field]);

                command += ` ${field} = @${field} AND`;
            });
            command = command.slice(0, -3);
            return request.query(command);
        }).then(response => response.recordset);
    }

    insertOne(tableName, fields) {
        return connectionPool.then(pool => {
            const request = pool.request();
            const fieldNames = Object.keys(fields);
            let command = `INSERT INTO ${tableName} (${fieldNames.join(', ')}) VALUES (`;
            
            fieldNames.forEach(field => {
                let fieldType = Number.isInteger(fields[field]) ? sql.Int : sql.NVarChar;
                request.input(field, fieldType, fields[field]);
                command += `@${field},`;
            });
            command = command.slice(0, -1) + ')';
            
            return request.query(command);
        });
    }

    updateOne(tableName, fields) {
        return connectionPool.then(pool => {
            const request = pool.request();
            const idField = tableName;
            const { [idField]: idValue, ...updateFields } = fields;
            
            let command = `UPDATE ${tableName} SET `;
            Object.keys(updateFields).forEach(field => {
                let fieldType = Number.isInteger(updateFields[field]) ? sql.Int : sql.NVarChar;
                request.input(field, fieldType, updateFields[field]);
                command += `${field} = @${field},`;
            });
            command = command.slice(0, -1);
            
            let idFieldType = Number.isInteger(idValue) ? sql.Int : sql.NVarChar;
            request.input(idField, idFieldType, idValue);
            command += ` WHERE ${idField} = @${idField}`;
            
            return request.query(command);
        });
    }

    deleteOne(tableName, id) {
        return connectionPool.then(pool => {
            const request = pool.request();
            const idField = tableName;
            let idFieldType = Number.isInteger(id) ? sql.Int : sql.NVarChar;
            request.input(idField, idFieldType, id);
            
            let command = `DELETE FROM ${tableName} WHERE ${idField} = @${idField}`;
            return request.query(command);
        });
    }
}

module.exports = Db;
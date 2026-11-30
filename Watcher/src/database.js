const mysql = require('mysql2');
const config = require('../config.js');
const pool = mysql.createPool(config.sql).promise();
var figlet = require("figlet");
const { red, greenBright, cyan, yellow } = require("chalk");

/**
 * Run a SQL query against the pool.
 * @param {string} sql
 * @param {Array} params
 */
const query = async function (sql, params = []) {
    const conn = await pool.getConnection();
    try {
        const [rows] = await conn.query(sql, params);
        return rows;
    } catch (err) {
        if (err.code === 'ER_PARSE_ERROR' && err.errno === 1064) {
            throw new Error('SQL injection detected or SQL syntax error');
        }
        throw err;
    } finally {
        // Always return the connection to the pool, even on error.
        conn.release();
    }
};

(async () => {
    try {
        await query('SELECT 1');
        console.log((greenBright('Connected to the database successfully')));
    } catch (error) {
        console.error((red('Failed to connect to the database:', error)));
    }

    setInterval(async () => {
        try {
            await query('SELECT 1');
        } catch (error) {
            console.error((red('Database connection lost:', error)));
        }
    }, 5000);
})();

module.exports = { query };

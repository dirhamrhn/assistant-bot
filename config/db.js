const mysql = require("mysql2");

const connection = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "", // biasanya kosong di Laragon
  database: "assistant_db"
});

connection.connect((err) => {
  if (err) {
    console.error("Database gagal connect ❌", err);
  } else {
    console.log("Database terkoneksi ✅");
  }
});

module.exports = connection;
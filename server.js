const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const bodyParser = require("body-parser");
const session = require("express-session");

const app = express();
const db = new sqlite3.Database("banco.db");

app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static("public"));

app.use(session({
    secret: "ms_hortifruti",
    resave: false,
    saveUninitialized: true
}));

// LOGIN FIXO
const USER = "admin";
const PASS = "1234";

/* =========================
   TABELAS
========================= */
db.serialize(() => {
db.run(`drop table if exists vendas`);
db.run(`CREATE TABLE IF NOT EXISTS produtos (
    id INTEGER PRIMARY KEY,
    nome TEXT,
    qtd INTEGER,
    validade TEXT
)`);

db.run(`CREATE TABLE IF NOT EXISTS vendas (
    id INTEGER PRIMARY KEY,
    produto TEXT,
    qtd INTEGER,
    data TEXT
)`);

db.run(`CREATE TABLE IF NOT EXISTS perdas (
    id INTEGER PRIMARY KEY,
    produto TEXT,
    motivo TEXT,
    qtd INTEGER
)`);

});

/* =========================
   LOGIN
========================= */
app.post("/login", (req, res) => {
const { usuario, senha } = req.body;

if (usuario === USER && senha === PASS) {
req.session.logado = true;
return res.redirect("/dashboard");
}

res.send("Login inválido");
});

/* =========================
   DASHBOARD
========================= */
app.get("/dashboard", (req, res) => {
if (!req.session.logado) return res.redirect("/");
res.sendFile(__dirname + "/public/dashboard.html");
});

/* =========================
   PRODUTOS
========================= */

// CREATE
app.post("/produtos", (req, res) => {
const { nome, qtd, validade } = req.body;

if (!nome || !qtd) return res.redirect("/dashboard");

db.run(
"INSERT INTO produtos (nome, qtd, validade) VALUES (?, ?, ?)",
[nome, qtd, validade]
);

res.redirect("/dashboard");
});

// UPDATE (ESTOQUE MANUAL)
app.put("/produtos/:id", (req, res) => {
const { id } = req.params;
const { qtd, validade } = req.body;

db.run(
"UPDATE produtos SET qtd = ?, validade = ? WHERE id = ?",
[qtd, validade, id],
(err) => {
if (err) return res.status(500).json({ error: err.message });
res.json({ ok: true });
}
);
});

// DELETE
app.delete("/produtos/:id", (req, res) => {
const { id } = req.params;

db.run("DELETE FROM produtos WHERE id = ?", [id], (err) => {
if (err) return res.status(500).json({ error: err.message });
res.json({ ok: true });
});
});

/* =========================
   VENDAS (COM BAIXA SEGURA)
========================= */
app.post("/vendas", (req, res) => {

const { produtovenda, qtdvenda } = req.body;
const data = new Date().toLocaleDateString();

const qtd = parseInt(qtdvenda);

// validação básica
if (!produtovenda || isNaN(qtd) || qtd <= 0) {
return res.redirect("/dashboard");
}

// verificar estoque antes
db.get(
"SELECT qtd FROM produtos WHERE nome = ?",
[produtovenda],
(err, row) => {

if (!row) return res.redirect("/dashboard");

if (row.qtd < qtd) {
return res.send("Estoque insuficiente");
}

// registra venda
db.run(
"INSERT INTO vendas (produto, qtd, data) VALUES (?, ?, ?)",
[produtovenda, qtd, data]
);

// baixa estoque
db.run(
"UPDATE produtos SET qtd = qtd - ? WHERE nome = ?",
[qtd, produtovenda]
);

res.redirect("/dashboard");

}
);

});

/* =========================
   PERDAS
========================= */
app.post("/perdas", (req, res) => {

const { produto, motivo, qtd } = req.body;

const quantidade = parseInt(qtd);

if (!produto || isNaN(quantidade)) {
return res.redirect("/dashboard");
}

// registra perda
db.run(
"INSERT INTO perdas (produto, motivo, qtd) VALUES (?, ?, ?)",
[produto, motivo, quantidade]
);

// baixa estoque
db.run(
"UPDATE produtos SET qtd = qtd - ? WHERE nome = ?",
[quantidade, produto]
);

res.redirect("/dashboard");

});

/* =========================
   API DADOS
========================= */
app.get("/dados", (req, res) => {

db.all("SELECT * FROM produtos", (err, produtos) => {
db.all("SELECT * FROM vendas", (err, vendas) => {
db.all("SELECT * FROM perdas", (err, perdas) => {

res.json({
produtos: produtos || [],
vendas: vendas || [],
perdas: perdas || []
});

});
});
});

});

/* =========================
   START SERVER
========================= */
app.listen(3000, () => {
console.log("Servidor rodando em http://localhost:3000");
});
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

let db; // instância do banco

// Inicializa o banco e cria as tabelas
const initDatabase = (dbPath) => {
    db = new sqlite3.Database(dbPath);

    db.serialize(() => {
        // Tabela de usuários
        db.run(`
            CREATE TABLE IF NOT EXISTS usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT DEFAULT 'user'
            )
        `);

        // Tabela de ordens de serviço
        db.run(`
            CREATE TABLE IF NOT EXISTS ordens_servico (
                id TEXT PRIMARY KEY,
                usuario_id INTEGER NOT NULL,
                cliente TEXT,
                tipo_cliente TEXT,
                data_saida_iso TEXT,
                data_parcela1_iso TEXT,
                data_parcela2_iso TEXT,
                sinal REAL,
                parcela_1 REAL,
                parcela_2 REAL,
                equipamento TEXT,
                os_numero TEXT,
                quantidade INTEGER,
                custo REAL,
                total REAL,
                pago_sinal INTEGER,
                pago_p1 INTEGER,
                pago_p2 INTEGER,
                devendo REAL,
                FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
            )
        `);

        // Cria usuário admin padrão se não existir
        const adminUsername = 'admin';
        const adminPassword = 'admin123';

        db.get('SELECT * FROM usuarios WHERE username = ?', [adminUsername], (err, row) => {
            if (err) return console.error("Erro ao verificar usuário admin:", err);

            if (!row) {
                bcrypt.hash(adminPassword, 10, (err, hash) => {
                    if (err) return console.error("Erro ao criptografar senha admin:", err);

                    db.run(
                        'INSERT INTO usuarios (username, password_hash, role) VALUES (?, ?, ?)',
                        [adminUsername, hash, 'admin'],
                        (err) => {
                            if (err) console.error("Erro ao criar admin:", err);
                            else console.log('Usuário "admin" padrão criado com sucesso.');
                        }
                    );
                });
            }
        });
    });
};

// Retorna a instância do banco
const getDb = () => db;

module.exports = { initDatabase, getDb };

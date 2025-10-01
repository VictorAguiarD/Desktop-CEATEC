const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const bcrypt = require('bcryptjs');
const { initDatabase, getDb } = require('./database.js');

// Variáveis para guardar as instâncias das janelas
let loginWindow;
let mainWindow;

/**
 * Cria a janela de login inicial.
 */
function createLoginWindow() {
    loginWindow = new BrowserWindow({
        width: 480,
        height: 620,
        webPreferences: {
            // Essencial para a comunicação entre frontend (HTML) e backend (este arquivo)
            nodeIntegration: true,
            contextIsolation: false,
        }
    });

    loginWindow.loadFile('login.html');
}

/**
 * Cria a janela principal da aplicação após o login ser bem-sucedido.
 * @param {object} user - O objeto do usuário que fez login (contém id, username).
 */
function createMainWindow(user) {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
        }
    });

    mainWindow.loadFile('index.html');

    // Ouve o evento 'did-finish-load', que é disparado quando a página index.html
    // terminou de carregar. Então, envia os dados do usuário para ela.
    mainWindow.webContents.on('did-finish-load', () => {
        mainWindow.webContents.send('user-data', user);
    });

    // Limpa a referência da janela quando ela é fechada
    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

// ===================================================================
// PONTO DE PARTIDA DA APLICAÇÃO
// ===================================================================

// Este método será chamado quando o Electron terminar a inicialização
// e estiver pronto para criar as janelas do navegador.
app.whenReady().then(() => {
    // Define um caminho seguro para salvar o banco de dados na pasta de dados do usuário
    const dbPath = path.join(app.getPath('userData'), 'ceatec.db');
    console.log('Caminho do banco de dados:', dbPath);

    // Inicializa o banco de dados (cria o arquivo e as tabelas, se não existirem)
    initDatabase(dbPath);

    // Abre a tela de login como a primeira janela
    createLoginWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createLoginWindow();
        }
    });
});

// Encerra o aplicativo quando todas as janelas são fechadas (exceto no macOS)
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// ===================================================================
// COMUNICAÇÃO COM AS JANELAS (FRONTEND)
// ===================================================================

// Ouve a tentativa de login vinda do login.html
ipcMain.on('login-attempt', (event, { username, password }) => {
    const db = getDb();
    db.get('SELECT * FROM usuarios WHERE username = ?', [username], (err, user) => {
        if (err || !user) {
            return event.reply('login-response', { success: false, message: 'Usuário ou senha inválidos.' });
        }

        // Compara a senha fornecida com a senha criptografada no banco
        bcrypt.compare(password, user.password_hash, (err, isMatch) => {
            if (isMatch) {
                console.log(`Login bem-sucedido para: ${user.username}`);
                // Se a senha estiver correta, cria a janela principal
                createMainWindow({ id: user.id, username: user.username, role: user.role });
                // E fecha a janela de login
                loginWindow.close();
            } else {
                // Se a senha estiver errada, envia uma resposta de falha
                event.reply('login-response', { success: false, message: 'Usuário ou senha inválidos.' });
            }
        });
    });
});

// Ouve o pedido da tela principal (index.html) para carregar os dados iniciais
ipcMain.on('get-initial-data', (event, userId) => {
    const db = getDb();
    db.all('SELECT * FROM ordens_servico WHERE usuario_id = ? ORDER BY id DESC', [userId], (err, rows) => {
        if (err) {
            console.error('Erro ao buscar Ordens de Serviço:', err);
            return;
        }
        // Envia os dados de volta para a tela principal
        event.reply('initial-data-response', rows);
    });
});

// Ouve o pedido da tela principal para salvar um registro (novo ou editado)
ipcMain.on('save-record', (event, record) => {
    const db = getDb();
    const { id, usuario_id, cliente, tipo_cliente, data_saida_iso, os_numero, equipamento, quantidade, custo, total, sinal, parcela_1, parcela_2, data_parcela1_iso, data_parcela2_iso, pago_sinal, devendo } = record;

    const sql = `
        INSERT OR REPLACE INTO ordens_servico 
        (id, usuario_id, cliente, tipo_cliente, data_saida_iso, os_numero, equipamento, quantidade, custo, total, sinal, parcela_1, parcela_2, data_parcela1_iso, data_parcela2_iso, pago_sinal, devendo) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    db.run(sql, [id, usuario_id, cliente, tipo_cliente, data_saida_iso, os_numero, equipamento, quantidade, custo, total, sinal, parcela_1, parcela_2, data_parcela1_iso, data_parcela2_iso, pago_sinal, devendo], function(err) {
        if (err) {
            console.error("Erro ao salvar no banco de dados:", err.message);
            event.reply('save-record-response', { success: false, message: err.message });
        } else {
            console.log(`OS "${os_numero}" salva com sucesso no banco.`);
            event.reply('save-record-response', { success: true });
        }
    });
});

// Ouve o pedido de logout vindo da tela principal
ipcMain.on('logout', () => {
    if (mainWindow) {
        mainWindow.close(); // Fecha a janela principal
    }
    createLoginWindow(); // Abre uma nova janela de login
});

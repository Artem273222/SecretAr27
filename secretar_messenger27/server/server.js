const express = require('express');
const nodemailer = require('nodemailer');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// База данных
const db = new sqlite3.Database('./users.db');
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE,
        password TEXT,
        verified INTEGER DEFAULT 0,
        verification_code TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS password_resets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT,
        reset_code TEXT,
        expires_at DATETIME,
        used INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
});

// ⚡ Настройки email (используйте переменные окружения)
const myEmail = process.env.EMAIL_USER || 'your-email@gmail.com';
const myAppPassword = process.env.EMAIL_PASS || 'your-app-password';

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: myEmail,
        pass: myAppPassword
    }
});

function generateVerificationCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

// API routes
app.post('/register', async (req, res) => {
    const { email, password } = req.body;
    const verificationCode = generateVerificationCode();

    console.log(`📨 Попытка регистрации: ${email}`);

    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        db.run(
            'INSERT INTO users (email, password, verification_code) VALUES (?, ?, ?)',
            [email, hashedPassword, verificationCode],
            function(err) {
                if (err) {
                    return res.status(500).json({ error: 'Email уже существует' });
                }

                const mailOptions = {
                    from: `"SecretAr" <${myEmail}>`,
                    to: email,
                    subject: 'Код подтверждения для SecretAr',
                    html: `
                        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                            <h2 style="color: #007bff;">Добро пожаловать в SecretAr!</h2>
                            <p>Для завершения регистрации используйте следующий код подтверждения:</p>
                            <div style="background: #f8f9fa; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 8px; margin: 25px 0; border-radius: 8px;">
                                ${verificationCode}
                            </div>
                            <p>Введите этот код на странице регистрации чтобы активировать ваш аккаунт.</p>
                        </div>
                    `
                };

                transporter.sendMail(mailOptions, (error, info) => {
                    if (error) {
                        console.log('❌ Ошибка отправки email:', error);
                        return res.status(500).json({ 
                            error: 'Не удалось отправить код подтверждения' 
                        });
                    }
                    
                    console.log('✅ Письмо отправлено:', info.messageId);
                    res.json({ 
                        success: true, 
                        message: 'Код подтверждения отправлен на ваш email!' 
                    });
                });
            }
        );
    } catch (error) {
        console.log('❌ Ошибка при регистрации:', error);
        res.status(500).json({ error: 'Ошибка при регистрации' });
    }
});

// Добавьте остальные endpoints из вашего кода:
// - /verify
// - /login  
// - /forgot-password
// - /reset-password
// - /resend-code

// Главная страница
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Запуск сервера
app.listen(PORT, () => {
    console.log(`🚀 Сервер запущен: http://localhost:${PORT}`);
});
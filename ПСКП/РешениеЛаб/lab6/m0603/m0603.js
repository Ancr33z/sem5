const nodemailer = require('nodemailer');

const FIXED_RECIPIENT = 'nikita.borisov20011@gmail.com'; 
const SMTP_USER = 'lifan4753@gmail.com'; 
const SMTP_PASS = 'gvpv fytx ikrr mqau'; 

const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',  
    port: 465, 
    secure: true,            
    auth: {
        user: SMTP_USER,     
        pass: SMTP_PASS      
    }
});

function send(text) {
    console.log(`[m0603] Попытка отправить письмо на ${FIXED_RECIPIENT}...`);

    const mailOptions = {
        from: SMTP_USER, 
        to: FIXED_RECIPIENT,
        subject: 'Лабораторная работа 06 - Тест m0603',
        html: `<h3>Тестовое сообщение из модуля m0603:</h3><p>${text}</p>`,
    };

    transporter.sendMail(mailOptions, function(err, info) {
        if (err) {
            console.error('[m0603] ОШИБКА отправки почты:', err);
        } else {
            console.log(`[m0603] Письмо успешно отправлено. ID: ${info.messageId}`);
            console.log(`[m0603] Ответ сервера: ${info.response}`);
        }
    });
}

module.exports = {
    send: send
};